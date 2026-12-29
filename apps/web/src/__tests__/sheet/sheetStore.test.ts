import { beforeEach, describe, expect, it } from "vitest";
import type { MenuDraft } from "@gastonapp/shared/types/sheet";
import {
    applyAction,
    applyPending,
    clearSheetStore,
    enqueue,
    loadCachedSheet,
    loadQueue,
    menuPayload,
    PendingAction,
    pendingKeys,
    saveCachedSheet,
    saveQueue,
} from "../../utils/sheetStore";
import { readFeedingScreen, rememberFeedingScreen } from "../../utils/feedingScreen";
import { IDS, makeSheet, paperLines } from "./fixtures";

type Update = Extract<PendingAction, { kind: "update" }>;

const check = (lineId: string = IDS.marley, scheduleIds: number[] = [5]): PendingAction => ({
    kind: "check",
    line_id: lineId,
    slot: "morning",
    schedule_ids: scheduleIds,
    date: "2026-11-28",
    checked_at: "2026-11-28T07:40:00+01:00",
    by: "Alex",
});

const uncheck = (): PendingAction => ({
    kind: "uncheck",
    line_id: IDS.marley,
    slot: "morning",
    schedule_ids: [5],
    date: "2026-11-28",
});

const update = (draft: Partial<MenuDraft>): Update => ({
    kind: "update",
    line_id: IDS.pablo,
    pet_ids: [4],
    replaces: [7, 8],
    draft,
});

const croquettes = (sheet: { totals: { by_food: { key: string; quantity: number }[] } }) =>
    sheet.totals.by_food.find((total) => total.key === "croquettes")?.quantity;

describe("file d'attente sans réseau", () => {
    it("ne garde jamais deux fois la même coche", () => {
        const queue = enqueue(enqueue([], check()), check());
        expect(queue).toHaveLength(1);
    });

    it("garde les coches de deux repas différents", () => {
        const evening = { ...check(), slot: "evening", schedule_ids: [6] } as PendingAction;
        expect(enqueue(enqueue([], check()), evening)).toHaveLength(2);
    });

    it("annule une coche en attente quand on la décoche", () => {
        const queue = enqueue(enqueue([], check()), uncheck());
        expect(queue).toEqual([]);
    });

    it("fusionne deux modifications de la même ligne", () => {
        let queue = enqueue([], update({ quantity_per_meal: 380 }));
        queue = enqueue(queue, update({ quantity_per_meal: 365, note: "Séparer" }));
        expect(queue).toEqual([update({ quantity_per_meal: 365, note: "Séparer" })]);
    });

    it("ne fusionne jamais avec une modification déjà partie vers le serveur", () => {
        const sent = update({ quantity_per_meal: 365 });
        const next = update({ note: "Séparer" });
        expect(enqueue([sent], next, sent)).toEqual([sent, next]);
    });

    it("n'efface jamais une coche déjà partie vers le serveur quand on la décoche", () => {
        const sent = check();
        expect(enqueue([sent], uncheck(), sent)).toEqual([sent, uncheck()]);
    });

    it("garde la file d'un lancement à l'autre", () => {
        saveQueue([check(), update({ quantity_per_meal: 380 })]);
        expect(loadQueue()).toEqual([check(), update({ quantity_per_meal: 380 })]);
    });
});

describe("feuille montrée avec les gestes en attente", () => {
    it("montre tout de suite les gestes en attente et recalcule les totaux", () => {
        const sheet = applyPending(makeSheet(), [update({ quantity_per_meal: 380 }), check()]);
        expect(croquettes(sheet)).toBe(1140);
        expect(sheet.totals.all).toBe(1740);
        expect(sheet.lines[1].meals[0].check).toEqual({ by: "Alex", at: "2026-11-28T07:40:00+01:00" });
        expect(sheet.lines[2].daily_quantity).toBe(760);
    });

    it("une coche en attente marque tous les animaux de la ligne comme servis", () => {
        const sheet = applyAction(makeSheet(), check(IDS.chats, [11, 12, 13, 14, 15, 16, 17, 18]));
        expect(sheet.lines[5].meals[0]).toMatchObject({ done: 8, total: 8 });
    });

    it("garde la première personne qui a coché quand le serveur connaît déjà une coche", () => {
        const lines = paperLines();
        lines[1].meals[0].check = { by: "Camille", at: "2026-11-28T07:30:00+01:00" };
        expect(applyAction(makeSheet(lines), check()).lines[1].meals[0].check?.by).toBe("Camille");
    });

    it("une annulation en attente retire la coche", () => {
        const lines = paperLines();
        lines[1].meals[0].check = { by: "Camille", at: "2026-11-28T07:30:00+01:00" };
        lines[1].meals[0].done = 1;
        expect(applyAction(makeSheet(lines), uncheck()).lines[1].meals[0]).toMatchObject({ check: null, done: 0 });
    });

    it("n'applique pas une coche d'un autre jour à la feuille affichée", () => {
        const other = { ...check(), date: "2026-11-27" } as PendingAction;
        expect(applyPending(makeSheet(), [other]).lines[1].meals[0].check).toBeNull();
    });

    it("une suspension en attente sort la ligne des totaux sans la retirer de la feuille", () => {
        const sheet = applyAction(makeSheet(), update({ is_active: false }));
        expect(sheet.lines).toHaveLength(7);
        expect(sheet.lines[2].is_active).toBe(false);
        expect(croquettes(sheet)).toBe(380);
    });

    it("rend la feuille telle quelle quand rien n'attend", () => {
        const sheet = makeSheet();
        expect(applyPending(sheet, [])).toBe(sheet);
    });

    it("signale ce qui attend encore d'être envoyé", () => {
        const keys = pendingKeys([check(), update({ quantity_per_meal: 380 })]);
        expect([...keys].sort()).toEqual([`check:${IDS.marley}:morning`, `line:${IDS.pablo}`]);
    });
});

describe("ce qui part vers l'API des menus", () => {
    const pablo = paperLines()[2];

    it("une quantité seule : les animaux, les repas de la ligne, les menus remplacés et la quantité du groupe", () => {
        expect(menuPayload(update({ quantity_per_meal: 380 }), pablo)).toEqual({
            pet_ids: [4],
            meal_slots: ["morning", "evening"],
            replaces: [7, 8],
            group_quantity: 380,
        });
    });

    it("n'envoie que ce qui a été saisi", () => {
        const payload = menuPayload(update({ note: "Séparer" }), pablo);
        expect(payload).toEqual({
            pet_ids: [4],
            meal_slots: ["morning", "evening"],
            replaces: [7, 8],
            notes: "Séparer",
        });
    });

    it("envoie une note effacée comme vide, pas comme absente", () => {
        expect(menuPayload(update({ note: null }), pablo)).toHaveProperty("notes", null);
    });

    it("une suspension envoie is_active", () => {
        expect(menuPayload(update({ is_active: false }), pablo).is_active).toBe(false);
    });

    it("une saisie complète l'emporte sur la ligne : animaux, repas, aliment", () => {
        const payload = menuPayload(
            update({
                pet_ids: [4, 6],
                meal_slots: ["morning"],
                food_type: "Pâtée",
                quantity_per_meal: 300,
                note: null,
            }),
            pablo,
        );
        expect(payload).toEqual({
            pet_ids: [4, 6],
            meal_slots: ["morning"],
            replaces: [7, 8],
            food_type: "Pâtée",
            group_quantity: 300,
            notes: null,
        });
    });

    it("sans ligne connue ni repas saisis, n'invente aucun repas", () => {
        expect(menuPayload(update({ quantity_per_meal: 380 })).meal_slots).toEqual([]);
    });
});

describe("mémoire de l'appareil", () => {
    beforeEach(() => localStorage.clear());

    it("rend la dernière feuille connue avec l'heure de son enregistrement", () => {
        saveCachedSheet(makeSheet());
        const cached = loadCachedSheet();
        expect(cached?.sheet.lines).toHaveLength(7);
        expect(Number.isNaN(Date.parse(cached?.savedAt ?? ""))).toBe(false);
    });

    it("ne rend rien si la mémoire est illisible", () => {
        localStorage.setItem("gaston.feuille.menus.derniere", "{pas du json");
        expect(loadCachedSheet()).toBeNull();
    });

    it("à la déconnexion, oublie la feuille, la file et l'écran choisi", () => {
        saveCachedSheet(makeSheet());
        saveQueue([check()]);
        rememberFeedingScreen("dashboard");

        clearSheetStore();

        expect(loadCachedSheet()).toBeNull();
        expect(loadQueue()).toEqual([]);
        expect(readFeedingScreen()).toBeNull();
    });
});
