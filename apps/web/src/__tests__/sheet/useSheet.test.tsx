import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { MenuPayload, Sheet } from "@gastonapp/shared/types/sheet";
import { computeTotals } from "@gastonapp/shared/utils/sheet";
import { IDS, makeLine, makeSheet, paperLines } from "./fixtures";

const api = vi.hoisted(() => ({
    getSheet: vi.fn(),
    saveMenu: vi.fn(),
    check: vi.fn(),
    uncheck: vi.fn(),
    changes: vi.fn(),
    getSettings: vi.fn(),
    updateSettings: vi.fn(),
    createPet: vi.fn(),
    savePetOrder: vi.fn(),
    deleteMenus: vi.fn(),
}));

vi.mock("../../services/SheetService", () => ({
    sheetService: api,
    isNetworkError: (error: { response?: unknown }) => error?.response === undefined,
    apiErrorMessage: (
        error: { response?: { data?: { errors?: Record<string, string[]> } } },
        fallback: string,
    ) => Object.values(error?.response?.data?.errors ?? {})[0]?.[0] ?? fallback,
}));

// eslint-disable-next-line import/first
import { useSheet } from "../../hooks/useSheet";
// eslint-disable-next-line import/first
import { loadCachedSheet, loadQueue, saveCachedSheet } from "../../utils/sheetStore";
// eslint-disable-next-line import/first
import { readFeedingScreen } from "../../utils/feedingScreen";

const networkDown = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });
const refused = (message: string) =>
    Object.assign(new Error("422"), { response: { status: 422, data: { errors: { x: [message] } } } });

const mount = (date?: string) =>
    renderHook(() => useSheet({ userName: "Alex", date, autoRefresh: false }));

const ready = async (date?: string) => {
    const hook = mount(date);
    await waitFor(() => expect(hook.result.current.status).toBe("ready"));
    return hook;
};

const same = (a: number[] = [], b: number[] = []): boolean =>
    [...a].sort().join() === [...b].sort().join();

/** Un serveur de menus tenu en mémoire : ce qui est enregistré se relit ensuite. */
const serve = (initial: Sheet = makeSheet()) => {
    const state = { sheet: initial };
    api.getSheet.mockImplementation(async () => state.sheet);
    api.saveMenu.mockImplementation(async (payload: MenuPayload) => {
        const lines = state.sheet.lines.map((line) => {
            if (!same(line.schedule_ids, payload.replaces)) return line;
            const quantity = payload.group_quantity;
            const meals =
                quantity === undefined
                    ? line.meals
                    : line.meals.map((meal) => ({ ...meal, quantity }));
            return {
                ...line,
                meals,
                quantity_per_meal: quantity ?? line.quantity_per_meal,
                note: payload.notes === undefined ? line.note : payload.notes,
                is_active: payload.is_active ?? line.is_active,
            };
        });
        state.sheet = { ...state.sheet, lines, totals: computeTotals(lines) };
    });
    return state;
};

const total = (sheet: Sheet | null, key: string): number | undefined =>
    sheet?.totals.by_food.find((item) => item.key === key)?.quantity;

const PABLO_MENUS = { pet_ids: [4], meal_slots: ["morning", "evening"], replaces: [7, 8], version: 2 };

describe("état de la feuille", () => {
    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
    });

    it("charge la feuille et ses totaux", async () => {
        serve();
        const { result } = mount();

        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("ready"));
        expect(total(result.current.sheet, "croquettes")).toBe(1180);
        expect(total(result.current.sheet, "patee")).toBe(600);
        expect(result.current.sheet?.totals.all).toBe(1780);
        expect(result.current.offline).toBe(false);
    });

    it("garde la feuille du jour sur l'appareil pour la relire sans réseau", async () => {
        serve();
        await ready();

        expect(loadCachedSheet()?.sheet.lines).toHaveLength(7);
    });

    it("le menu d'un seul animal est demandé pour lui et ne remplace pas la feuille gardée sur l'appareil", async () => {
        serve();
        const hook = renderHook(() => useSheet({ userName: "Alex", petId: 3, autoRefresh: false }));
        await waitFor(() => expect(hook.result.current.status).toBe("ready"));

        expect(api.getSheet).toHaveBeenCalledWith(undefined, 3);
        expect(loadCachedSheet()).toBeNull();
    });

    it("sans réseau, le menu d'un seul animal ne se rabat pas sur la feuille entière gardée sur l'appareil", async () => {
        saveCachedSheet(makeSheet());
        api.getSheet.mockRejectedValue(networkDown());
        const hook = renderHook(() => useSheet({ userName: "Alex", petId: 3, autoRefresh: false }));

        await waitFor(() => expect(hook.result.current.status).toBe("error"));
        expect(hook.result.current.sheet).toBeNull();
    });

    it("la feuille d'un autre jour est demandée pour ce jour et ne remplace pas celle gardée sur l'appareil", async () => {
        serve();
        await ready("2026-11-27");

        expect(api.getSheet).toHaveBeenCalledWith("2026-11-27");
        expect(loadCachedSheet()).toBeNull();
    });

    it("une panne de réseau sans feuille connue est une erreur, jamais une liste vide", async () => {
        api.getSheet.mockRejectedValue(networkDown());
        const { result } = mount();

        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(result.current.sheet).toBeNull();
        expect(result.current.offline).toBe(true);
    });

    it("une erreur du serveur est distinguée d'une panne de réseau", async () => {
        api.getSheet.mockRejectedValue(Object.assign(new Error("500"), { response: { status: 500 } }));
        const { result } = mount();

        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(result.current.offline).toBe(false);
    });

    it("sans réseau, montre la dernière feuille connue avec sa date", async () => {
        saveCachedSheet(makeSheet());
        api.getSheet.mockRejectedValue(networkDown());
        const { result } = mount();

        await waitFor(() => expect(result.current.status).toBe("ready"));
        expect(result.current.offline).toBe(true);
        expect(result.current.shownSince).not.toBeNull();
        expect(result.current.sheet?.lines).toHaveLength(7);
    });

    it("une feuille vide est un état à part, sans erreur", async () => {
        serve(makeSheet([]));
        const { result } = await ready();

        expect(result.current.sheet?.lines).toEqual([]);
        expect(result.current.sheet?.totals).toEqual({ by_food: [], all: 0 });
    });
});

describe("modifier un menu depuis la feuille", () => {
    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
    });

    it("change une quantité : les totaux suivent tout de suite et le menu part vers le serveur", async () => {
        serve();
        const { result } = await ready();

        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 380 }));

        expect(total(result.current.sheet, "croquettes")).toBe(1140);
        expect(result.current.notice?.message).toBe("Pablo : 2 × 380 g.");
        await waitFor(() =>
            expect(api.saveMenu).toHaveBeenCalledWith({ ...PABLO_MENUS, group_quantity: 380 }),
        );
        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(total(result.current.sheet, "croquettes")).toBe(1140);
    });

    it("l'annulation remet l'ancienne quantité", async () => {
        serve();
        const { result } = await ready();
        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 380 }));
        await waitFor(() => expect(result.current.pendingCount).toBe(0));

        act(() => result.current.notice?.undo?.());

        expect(total(result.current.sheet, "croquettes")).toBe(1180);
        await waitFor(() =>
            expect(api.saveMenu).toHaveBeenLastCalledWith({ ...PABLO_MENUS, group_quantity: 400 }),
        );
    });

    it("relit la feuille après un changement de menu, car les lignes peuvent se regrouper autrement", async () => {
        serve();
        const { result } = await ready();
        expect(api.getSheet).toHaveBeenCalledTimes(1);

        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 380 }));

        await waitFor(() => expect(api.getSheet).toHaveBeenCalledTimes(2));
    });

    it("ne dit rien et n'envoie rien si la valeur ne change pas", async () => {
        serve();
        const { result } = await ready();

        act(() =>
            result.current.updateLine(IDS.pablo, {
                quantity_per_meal: 400,
                meal_slots: ["morning", "evening"],
            }),
        );

        expect(api.saveMenu).not.toHaveBeenCalled();
        expect(result.current.notice).toBeNull();
    });

    it("ajouter un repas envoie le menu complet, pour que le nouveau repas ait son aliment et sa quantité", async () => {
        serve();
        const { result } = await ready();

        act(() =>
            result.current.updateLine(IDS.pablo, {
                quantity_per_meal: 400,
                meal_slots: ["morning", "noon", "evening"],
            }),
        );

        expect(result.current.sheet?.lines[2].daily_quantity).toBe(1200);
        expect(result.current.notice?.message).toBe("Pablo : 3 × 400 g.");
        await waitFor(() =>
            expect(api.saveMenu).toHaveBeenCalledWith({
                pet_ids: [4],
                meal_slots: ["morning", "noon", "evening"],
                replaces: [7, 8],
                version: 2,
                food_type: "Croquettes",
                group_quantity: 400,
                notes: null,
                is_active: true,
            }),
        );
    });

    it("fixer la quantité d'une ligne aux repas inégaux l'envoie même si elle vaut déjà celle du premier repas, sans proposer d'annuler", async () => {
        const lines = paperLines();
        lines[2].meals[1].quantity = 450;
        lines[2].quantity_per_meal = null;
        serve(makeSheet(lines));
        const { result } = await ready();

        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 400 }));

        await waitFor(() =>
            expect(api.saveMenu).toHaveBeenCalledWith({ ...PABLO_MENUS, group_quantity: 400 }),
        );
        expect(result.current.notice?.undo).toBeUndefined();
    });

    it("un refus du serveur retire le changement de l'écran et l'explique", async () => {
        serve();
        api.saveMenu.mockRejectedValue(refused("La quantité est trop grande."));
        const { result } = await ready();

        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 99999 }));

        await waitFor(() => expect(result.current.notice?.tone).toBe("error"));
        expect(result.current.notice?.message).toBe("La quantité est trop grande.");
        expect(total(result.current.sheet, "croquettes")).toBe(1180);
        expect(result.current.pendingCount).toBe(0);
    });

    it("deux changements rapprochés sur la même ligne arrivent tous les deux au serveur", async () => {
        serve();
        const record = api.saveMenu.getMockImplementation()!;
        let release: () => void = () => undefined;
        api.saveMenu.mockImplementationOnce(
            (payload: MenuPayload) =>
                new Promise<void>((resolve) => {
                    release = () => resolve(record(payload));
                }),
        );
        const { result } = await ready();

        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 365 }));
        act(() => result.current.updateLine(IDS.pablo, { note: "Séparer Pablo" }));
        await act(async () => release());

        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(api.saveMenu).toHaveBeenNthCalledWith(1, { ...PABLO_MENUS, group_quantity: 365 });
        expect(api.saveMenu).toHaveBeenNthCalledWith(2, { ...PABLO_MENUS, notes: "Séparer Pablo" });
        expect(result.current.sheet?.lines[2].note).toBe("Séparer Pablo");
        expect(result.current.sheet?.lines[2].quantity_per_meal).toBe(365);
    });

    it("un geste fait pendant la relecture qui suit un changement de menu part sans attendre", async () => {
        const server = serve();
        const { result } = await ready();
        let release: () => void = () => undefined;
        api.getSheet.mockImplementationOnce(
            () =>
                new Promise<Sheet>((resolve) => {
                    release = () => resolve(server.sheet);
                }),
        );

        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 380 }));
        await waitFor(() => expect(api.getSheet).toHaveBeenCalledTimes(2));
        act(() => result.current.notice?.undo?.());
        await act(async () => release());

        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(api.saveMenu).toHaveBeenLastCalledWith({ ...PABLO_MENUS, group_quantity: 400 });
        expect(server.sheet.lines[2].quantity_per_meal).toBe(400);
        expect(total(result.current.sheet, "croquettes")).toBe(1180);
    });

    it("suspendre une ligne la sort des totaux tout de suite, sans la retirer, et peut s'annuler", async () => {
        serve();
        const { result } = await ready();

        act(() =>
            result.current.updateLine(
                IDS.lewis,
                { is_active: false },
                (after) => `${after.label} est suspendu, hors des totaux.`,
            ),
        );

        expect(result.current.sheet?.lines).toHaveLength(7);
        expect(result.current.sheet?.lines[3].is_active).toBe(false);
        expect(total(result.current.sheet, "patee")).toBe(440);
        expect(result.current.notice?.message).toBe("Lewis est suspendu, hors des totaux.");
        await waitFor(() =>
            expect(api.saveMenu).toHaveBeenCalledWith({
                pet_ids: [5],
                meal_slots: ["morning"],
                replaces: [9],
                version: 2,
                is_active: false,
            }),
        );
        await waitFor(() => expect(result.current.pendingCount).toBe(0));

        act(() => result.current.notice?.undo?.());

        expect(total(result.current.sheet, "patee")).toBe(600);
        await waitFor(() =>
            expect(api.saveMenu).toHaveBeenLastCalledWith({
                pet_ids: [5],
                meal_slots: ["morning"],
                replaces: [9],
                version: 2,
                is_active: true,
            }),
        );
    });

    it("un changement fait sans réseau reste à l'écran, marqué en attente", async () => {
        serve();
        api.saveMenu.mockRejectedValue(networkDown());
        const { result } = await ready();

        act(() => result.current.updateLine(IDS.pablo, { quantity_per_meal: 380 }));

        await waitFor(() => expect(result.current.offline).toBe(true));
        expect(total(result.current.sheet, "croquettes")).toBe(1140);
        expect(result.current.pending.has(`line:${IDS.pablo}`)).toBe(true);
        expect(result.current.pendingCount).toBe(1);
    });

    it("un geste fait sans réseau survit à la fermeture de l'application et repart avec les repas de la ligne", async () => {
        const server = serve();
        const record = api.saveMenu.getMockImplementation()!;
        api.saveMenu.mockRejectedValue(networkDown());
        const first = await ready();
        act(() => first.result.current.updateLine(IDS.pablo, { quantity_per_meal: 380 }));
        await waitFor(() => expect(first.result.current.offline).toBe(true));
        first.unmount();

        api.saveMenu.mockReset();
        api.saveMenu.mockImplementation(record);
        const second = await ready();

        expect(api.saveMenu).toHaveBeenCalledTimes(1);
        expect(api.saveMenu).toHaveBeenCalledWith({ ...PABLO_MENUS, group_quantity: 380 });
        expect(second.result.current.pendingCount).toBe(0);
        expect(total(second.result.current.sheet, "croquettes")).toBe(1140);
        expect(server.sheet.lines[2].quantity_per_meal).toBe(380);
    });
});

describe("cocher les repas", () => {
    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
    });

    it("cocher un repas envoie les menus de la ligne pour ce repas, au nom de la personne", async () => {
        serve();
        api.check.mockResolvedValue(undefined);
        const { result } = await ready();

        act(() => result.current.toggleCheck(IDS.pepperSalt, "evening"));

        expect(result.current.sheet?.lines[0].meals[1]).toMatchObject({ done: 2, check: { by: "Alex" } });
        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(api.check).toHaveBeenCalledWith({
            schedule_ids: [2, 4],
            date: "2026-11-28",
            fed_at: expect.any(String),
        });
        expect(result.current.sheet?.lines[0].meals[1].check?.by).toBe("Alex");
    });

    it("décocher un repas l'annule sur le serveur", async () => {
        const lines = paperLines();
        lines[1].meals[0].check = { by: "Camille", at: "2026-11-28T07:40:00+01:00" };
        lines[1].meals[0].done = 1;
        serve(makeSheet(lines));
        api.uncheck.mockResolvedValue(undefined);
        const { result } = await ready();

        act(() => result.current.toggleCheck(IDS.marley, "morning"));

        expect(result.current.sheet?.lines[1].meals[0].check).toBeNull();
        await waitFor(() =>
            expect(api.uncheck).toHaveBeenCalledWith({ schedule_ids: [5], date: "2026-11-28" }),
        );
    });

    it("ne coche rien pour un repas que la ligne n'a pas", async () => {
        serve();
        const { result } = await ready();

        act(() => result.current.toggleCheck(IDS.lewis, "evening"));

        expect(api.check).not.toHaveBeenCalled();
        expect(result.current.pendingCount).toBe(0);
    });

    it("sans réseau, une coche reste visible « en attente » puis part une seule fois au retour du réseau", async () => {
        serve();
        api.check.mockRejectedValue(networkDown());
        const { result } = await ready();

        act(() => result.current.toggleCheck(IDS.marley, "morning"));
        act(() => result.current.toggleCheck(IDS.marley, "morning"));
        act(() => result.current.toggleCheck(IDS.marley, "morning"));

        await waitFor(() => expect(result.current.offline).toBe(true));
        expect(result.current.sheet?.lines[1].meals[0].check?.by).toBe("Alex");
        expect(result.current.pending.has(`check:${IDS.marley}:morning`)).toBe(true);
        expect(loadQueue()).toHaveLength(1);

        api.check.mockReset();
        api.check.mockResolvedValue(undefined);
        await act(async () => {
            await result.current.reload();
        });

        expect(api.check).toHaveBeenCalledTimes(1);
        expect(result.current.pendingCount).toBe(0);
        expect(result.current.offline).toBe(false);
        expect(loadQueue()).toEqual([]);
    });

    it("pendant un redémarrage du serveur, une coche attend au lieu d'être perdue", async () => {
        serve();
        api.check.mockRejectedValueOnce(Object.assign(new Error("503"), { response: { status: 503 } })).mockResolvedValue(undefined);
        const { result } = await ready();
        act(() => result.current.toggleCheck(IDS.marley, "morning"));
        await waitFor(() => expect(result.current.offline).toBe(true));
        expect(loadQueue()).toHaveLength(1);

        await act(() => result.current.reload());
        expect(api.check).toHaveBeenCalledTimes(2);
        expect(loadQueue()).toHaveLength(0);
    });

    it("garde la première personne qui a coché quand deux personnes cochent le même repas", async () => {
        const server = serve();
        let release: () => void = () => undefined;
        api.check.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    release = resolve;
                }),
        );
        const { result } = await ready();

        act(() => result.current.toggleCheck(IDS.marley, "morning"));
        expect(result.current.sheet?.lines[1].meals[0].check?.by).toBe("Alex");

        const lines = paperLines();
        lines[1].meals[0].check = { by: "Camille", at: "2026-11-28T07:39:00+01:00" };
        lines[1].meals[0].done = 1;
        server.sheet = makeSheet(lines);
        await act(async () => {
            await result.current.reload();
        });
        expect(result.current.sheet?.lines[1].meals[0].check?.by).toBe("Camille");

        await act(async () => release());

        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(result.current.sheet?.lines[1].meals[0].check).toEqual({
            by: "Camille",
            at: "2026-11-28T07:39:00+01:00",
        });
    });

    it("« tout est donné » envoie en une fois les menus du repas encore à cocher", async () => {
        const lines = paperLines();
        lines[1].meals[1].check = { by: "Camille", at: "2026-11-28T18:40:00+01:00" };
        lines[1].meals[1].done = 1;
        serve(makeSheet(lines));
        api.check.mockResolvedValue(undefined);
        const { result } = await ready();

        await act(async () => {
            await result.current.checkSlot("evening");
        });

        expect(api.check).toHaveBeenCalledTimes(1);
        expect(api.check).toHaveBeenCalledWith({ schedule_ids: [2, 4, 8, 20, 22], date: "2026-11-28" });
        expect(result.current.notice?.message).toBe("Tout le repas est marqué comme donné.");
    });

    it("annuler « tout est donné » décoche seulement ce qui venait d'être coché", async () => {
        const lines = paperLines();
        lines[1].meals[1].check = { by: "Camille", at: "2026-11-28T18:40:00+01:00" };
        serve(makeSheet(lines));
        api.check.mockResolvedValue(undefined);
        api.uncheck.mockResolvedValue(undefined);
        const { result } = await ready();
        await act(async () => {
            await result.current.checkSlot("evening");
        });

        act(() => result.current.notice?.undo?.());

        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(api.uncheck.mock.calls.map(([payload]) => payload.schedule_ids)).toEqual([
            [2, 4],
            [8],
            [20, 22],
        ]);
    });

    it("« tout est donné » attend qu'une annulation déjà partie soit arrivée, pour qu'elle ne défasse pas la coche", async () => {
        const lines = paperLines();
        lines[1].meals[0].check = { by: "Camille", at: "2026-11-28T07:40:00+01:00" };
        lines[1].meals[0].done = 1;
        serve(makeSheet(lines));
        api.check.mockResolvedValue(undefined);
        let release: () => void = () => undefined;
        api.uncheck.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    release = resolve;
                }),
        );
        const { result } = await ready();

        act(() => result.current.toggleCheck(IDS.marley, "morning"));
        let done: Promise<void> = Promise.resolve();
        act(() => {
            done = result.current.checkSlot("morning");
        });
        await Promise.resolve();
        expect(api.check).not.toHaveBeenCalled();

        await act(async () => {
            release();
            await done;
        });

        expect(api.uncheck.mock.invocationCallOrder[0]).toBeLessThan(api.check.mock.invocationCallOrder[0]);
        expect(api.check.mock.calls[0][0].schedule_ids).toContain(5);
        expect(api.check.mock.calls[0][0].schedule_ids).toHaveLength(16);
    });

    it("« tout est donné » n'envoie rien quand tout est déjà coché", async () => {
        const lines = [makeLine({ pets: [5], label: "Lewis", slots: ["morning"], grams: 160, food: "Pâtée", firstSchedule: 9 })];
        lines[0].meals[0].check = { by: "Camille", at: "2026-11-28T07:40:00+01:00" };
        serve(makeSheet(lines));
        const { result } = await ready();

        await act(async () => {
            await result.current.checkSlot("morning");
        });

        expect(api.check).not.toHaveBeenCalled();
    });

    it("« tout est donné » sans réseau est refusé clairement et ne coche rien", async () => {
        serve();
        api.check.mockRejectedValue(networkDown());
        const { result } = await ready();

        await act(async () => {
            await result.current.checkSlot("morning");
        });

        expect(result.current.notice?.tone).toBe("error");
        expect(result.current.offline).toBe(true);
        expect(result.current.sheet?.lines.every((line) => line.meals[0].check === null)).toBe(true);
    });
});

describe("ajouter un menu", () => {
    const draft = {
        pet_ids: [6],
        meal_slots: ["evening" as const],
        food_type: "Pâtée",
        quantity_per_meal: 120,
        note: "Après la promenade",
    };

    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
    });

    it("enregistre le menu pour les animaux choisis puis relit la feuille", async () => {
        const server = serve();
        api.saveMenu.mockImplementation(async () => {
            server.sheet = makeSheet([
                ...paperLines(),
                makeLine({ pets: [6], label: "Athos", slots: ["evening"], grams: 120, food: "Pâtée", firstSchedule: 30 }),
            ]);
        });
        const { result } = await ready();

        let created = false;
        await act(async () => {
            created = await result.current.createLine(draft);
        });

        expect(created).toBe(true);
        expect(api.createPet).not.toHaveBeenCalled();
        expect(api.saveMenu).toHaveBeenCalledWith({
            version: 2,
            pet_ids: [6],
            meal_slots: ["evening"],
            food_type: "Pâtée",
            group_quantity: 120,
            notes: "Après la promenade",
        });
        expect(result.current.sheet?.lines).toHaveLength(8);
        expect(total(result.current.sheet, "patee")).toBe(720);
        expect(result.current.notice?.message).toBe("Le menu est ajouté à la feuille.");
    });

    it("crée d'abord le nouvel animal, puis son menu", async () => {
        serve();
        api.saveMenu.mockResolvedValue(undefined);
        api.createPet.mockResolvedValue(17);
        const { result } = await ready();

        await act(async () => {
            await result.current.createLine(
                { ...draft, pet_ids: [] },
                { name: "Zorro", species: "dog" },
            );
        });

        expect(api.createPet).toHaveBeenCalledWith("Zorro", "dog");
        expect(api.saveMenu).toHaveBeenCalledWith(expect.objectContaining({ pet_ids: [17] }));
        expect(api.createPet.mock.invocationCallOrder[0]).toBeLessThan(
            api.saveMenu.mock.invocationCallOrder[0],
        );
    });

    it("ajoute le nouvel animal aux animaux déjà choisis", async () => {
        serve();
        api.saveMenu.mockResolvedValue(undefined);
        api.createPet.mockResolvedValue(17);
        const { result } = await ready();

        await act(async () => {
            await result.current.createLine(draft, { name: "Zorro", species: "dog" });
        });

        expect(api.saveMenu).toHaveBeenCalledWith(expect.objectContaining({ pet_ids: [6, 17] }));
    });

    it("sans réseau, l'ajout est refusé clairement, sans rien inventer à l'écran", async () => {
        serve();
        api.saveMenu.mockRejectedValue(networkDown());
        const { result } = await ready();

        let created = true;
        await act(async () => {
            created = await result.current.createLine(draft);
        });

        expect(created).toBe(false);
        expect(result.current.sheet?.lines).toHaveLength(7);
        expect(result.current.notice?.tone).toBe("error");
        expect(result.current.notice?.message).toContain("Pas de réseau");
        expect(result.current.pendingCount).toBe(0);
    });

    it("un refus du serveur est expliqué avec ses mots", async () => {
        serve();
        api.saveMenu.mockRejectedValue(refused("Cet animal n'est pas de votre foyer."));
        const { result } = await ready();

        let created = true;
        await act(async () => {
            created = await result.current.createLine(draft);
        });

        expect(created).toBe(false);
        expect(result.current.notice?.message).toBe("Cet animal n'est pas de votre foyer.");
    });
});

describe("ordre des lignes et réglages de la personne", () => {
    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
    });

    it("descendre une ligne l'échange tout de suite avec la suivante et enregistre l'ordre des animaux", async () => {
        serve();
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...makeSheet().settings, ...patch }));
        const { result } = await ready();

        act(() => result.current.moveLine(IDS.marley, 1));

        const positions = Object.fromEntries(
            (result.current.sheet?.lines ?? []).map((line) => [line.label, line.position]),
        );
        expect(positions.Pablo).toBe(2);
        expect(positions.Marley).toBe(3);
        await waitFor(() =>
            expect(api.savePetOrder).toHaveBeenCalledWith(
                [1, 2, 4, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
            ),
        );
        expect(api.updateSettings).not.toHaveBeenCalled();
    });

    it("monter une ligne enregistre l'ordre inverse", async () => {
        serve();
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...makeSheet().settings, ...patch }));
        const { result } = await ready();

        act(() => result.current.moveLine(IDS.minaSuki, -1));

        await waitFor(() =>
            expect(api.savePetOrder).toHaveBeenCalledWith(
                [1, 2, 3, 4, 5, 6, 15, 16, 7, 8, 9, 10, 11, 12, 13, 14],
            ),
        );
    });

    it("la première ligne ne monte pas, la dernière ne descend pas", async () => {
        serve();
        const { result } = await ready();

        act(() => result.current.moveLine(IDS.pepperSalt, -1));
        act(() => result.current.moveLine(IDS.minaSuki, 1));

        expect(api.savePetOrder).not.toHaveBeenCalled();
    });

    it("après l'enregistrement de l'ordre, la feuille est relue", async () => {
        serve();
        api.savePetOrder.mockImplementation(async (ids: number[]) => ids);
        const { result } = await ready();

        act(() => result.current.moveLine(IDS.marley, 1));

        await waitFor(() => expect(api.getSheet).toHaveBeenCalledTimes(2));
    });

    it("ranger les animaux réordonne les lignes tout de suite et l'enregistre pour le foyer", async () => {
        serve();
        api.savePetOrder.mockImplementation(async (ids: number[]) => ids);
        const { result } = await ready();
        const before = result.current.sheet!.pets.map((pet) => pet.id);
        const wanted = [before[before.length - 1], ...before.slice(0, -1)];

        let saved: Promise<void> = Promise.resolve();
        act(() => {
            saved = result.current.orderPets(wanted);
        });

        const first = [...(result.current.sheet?.lines ?? [])].sort((a, b) => a.position - b.position)[0];
        expect(first.pet_ids).toContain(wanted[0]);
        expect(result.current.sheet?.pets[0].id).toBe(wanted[0]);
        await act(async () => {
            await saved;
        });
        expect(api.savePetOrder).toHaveBeenCalledWith(wanted);
        expect(result.current.notice?.message).toBe("L'ordre des animaux est enregistré pour tout le foyer.");
    });

    it("une relecture partie avant un réglage, et revenue après, ne remet pas l'ancien réglage", async () => {
        const state = serve();
        let saveSetting: () => void = () => undefined;
        api.updateSettings.mockImplementation(
            (patch: object) =>
                new Promise((resolve) => {
                    saveSetting = () => resolve({ ...state.sheet.settings, ...patch });
                }),
        );
        const { result } = await ready();
        expect(result.current.sheet?.settings.show_suspended).toBe(false);

        let backFromServer: () => void = () => undefined;
        api.getSheet.mockImplementationOnce(
            () =>
                new Promise<Sheet>((resolve) => {
                    backFromServer = () => resolve(state.sheet);
                }),
        );
        act(() => {
            result.current.updateLine(IDS.lewis, { is_active: false });
        });
        await waitFor(() => expect(api.getSheet).toHaveBeenCalledTimes(2));

        act(() => {
            result.current.updateSettings({ show_suspended: true });
        });
        await act(async () => backFromServer());
        expect(result.current.sheet?.settings.show_suspended).toBe(true);

        await act(async () => saveSetting());
        expect(result.current.sheet?.settings.show_suspended).toBe(true);
    });

    it("un réglage changé pendant l'envoi d'un menu tient quand le serveur confirme le menu", async () => {
        const state = serve();
        api.updateSettings.mockImplementation(async (patch: object) => {
            state.sheet = { ...state.sheet, settings: { ...state.sheet.settings, ...patch } };
            return state.sheet.settings;
        });
        const { result } = await ready();
        let menuSaved: () => void = () => undefined;
        const save = api.saveMenu.getMockImplementation()!;
        api.saveMenu.mockImplementationOnce(
            (payload: MenuPayload) =>
                new Promise<void>((resolve) => {
                    menuSaved = () => resolve(save(payload));
                }),
        );

        act(() => {
            result.current.updateLine(IDS.lewis, { is_active: false });
        });
        await waitFor(() => expect(api.saveMenu).toHaveBeenCalled());
        await act(async () => {
            await result.current.updateSettings({ show_suspended: true });
        });

        let reread: () => void = () => undefined;
        api.getSheet.mockImplementationOnce(
            () =>
                new Promise<Sheet>((resolve) => {
                    reread = () => resolve(state.sheet);
                }),
        );
        await act(async () => menuSaved());
        await waitFor(() => expect(api.getSheet).toHaveBeenCalledTimes(2));
        expect(result.current.sheet?.settings.show_suspended).toBe(true);
        expect(result.current.sheet?.lines.find((line) => line.id === IDS.lewis)?.is_active).toBe(false);

        await act(async () => reread());
        expect(result.current.sheet?.settings.show_suspended).toBe(true);
        expect(result.current.sheet?.lines.find((line) => line.id === IDS.lewis)?.is_active).toBe(false);
    });

    it("ranger les animaux avec un autre tri choisi repasse la personne sur son ordre à la main", async () => {
        const sheet = makeSheet();
        serve({ ...sheet, settings: { ...sheet.settings, sort: "alpha" } });
        api.savePetOrder.mockImplementation(async (ids: number[]) => ids);
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...sheet.settings, ...patch }));
        const { result } = await ready();

        await act(async () => {
            await result.current.orderPets(sheet.pets.map((pet) => pet.id).reverse());
        });

        expect(api.updateSettings).toHaveBeenCalledWith({ sort: "manual" });
    });

    it("supprimer un menu envoie tous ses menus, relit la feuille et dit combien de repas cochés partent", async () => {
        const state = serve();
        const marley = state.sheet.lines.find((line) => line.id === IDS.marley)!;
        api.deleteMenus.mockImplementation(async () => {
            state.sheet = { ...state.sheet, lines: state.sheet.lines.filter((line) => line.id !== IDS.marley) };
            return { deleted: 2, meals_erased: 5 };
        });
        const { result } = await ready();

        let done = false;
        await act(async () => {
            done = await result.current.deleteLine(IDS.marley);
        });

        expect(done).toBe(true);
        const sent = api.deleteMenus.mock.calls[0][0] as number[];
        expect([...sent].sort()).toEqual(
            [...new Set([...(marley.schedule_ids ?? []), ...marley.meals.flatMap((meal) => meal.schedule_ids)])].sort(),
        );
        expect(result.current.sheet?.lines.some((line) => line.id === IDS.marley)).toBe(false);
        expect(result.current.notice?.message).toBe("Le menu de Marley est supprimé, avec 5 repas cochés.");
    });

    it("sans réseau, un menu n'est pas supprimé et la feuille ne change pas", async () => {
        serve();
        api.deleteMenus.mockRejectedValue(networkDown());
        const { result } = await ready();

        let done = true;
        await act(async () => {
            done = await result.current.deleteLine(IDS.marley);
        });

        expect(done).toBe(false);
        expect(result.current.sheet?.lines.some((line) => line.id === IDS.marley)).toBe(true);
        expect(result.current.offline).toBe(true);
    });

    it("enregistre les réglages d'affichage de la personne", async () => {
        serve();
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...makeSheet().settings, ...patch }));
        const { result } = await ready();

        await act(async () => {
            await result.current.updateSettings({ group_by: "type", text_size: "xlarge" });
        });

        expect(api.updateSettings).toHaveBeenCalledWith({ group_by: "type", text_size: "xlarge" });
        expect(result.current.sheet?.settings.group_by).toBe("type");
        expect(loadCachedSheet()?.sheet.settings.text_size).toBe("xlarge");
    });

    it("choisir l'écran par animal l'enregistre sur le compte et le retient sur l'appareil", async () => {
        serve();
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...makeSheet().settings, ...patch }));
        const { result } = await ready();

        await act(async () => {
            await result.current.updateSettings({ screen: "dashboard" });
        });

        expect(api.updateSettings).toHaveBeenCalledWith({ screen: "dashboard" });
        expect(result.current.sheet?.settings.screen).toBe("dashboard");
        expect(readFeedingScreen()).toBe("dashboard");
    });

    it("un réglage d'affichage ne touche pas à l'écran retenu sur l'appareil", async () => {
        serve();
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...makeSheet().settings, ...patch }));
        const { result } = await ready();

        await act(async () => {
            await result.current.updateSettings({ show_totals: false });
        });

        expect(readFeedingScreen()).toBeNull();
    });

    it("ne plus réunir les animaux au même menu fait relire la feuille", async () => {
        serve();
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...makeSheet().settings, ...patch }));
        const { result } = await ready();

        await act(async () => {
            await result.current.updateSettings({ merge_same_menu: false });
        });

        await waitFor(() => expect(api.getSheet).toHaveBeenCalledTimes(2));
    });

    it("un réglage refusé par le serveur est expliqué", async () => {
        serve();
        api.updateSettings.mockRejectedValue(refused("Ce réglage n'existe pas."));
        const { result } = await ready();

        await act(async () => {
            await result.current.updateSettings({ group_by: "type" });
        });

        expect(result.current.notice).toMatchObject({ tone: "error", message: "Ce réglage n'existe pas." });
    });
});

describe("changement de jour", () => {
    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
        vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-28T20:00:00+01:00") });
    });
    afterEach(() => vi.useRealTimers());

    const fed = (): Sheet => {
        const sheet = makeSheet();
        return {
            ...sheet,
            lines: sheet.lines.map((line) => ({
                ...line,
                meals: line.meals.map((meal) => ({ ...meal, done: meal.total, check: { by: "Camille", at: "2026-11-28T07:40:00+01:00" } })),
            })),
        };
    };
    const checks = (sheet: Sheet | null) => sheet?.lines.flatMap((line) => line.meals).filter((meal) => meal.check).length;

    it("ouverte sans réseau le lendemain, la feuille gardée ne montre pas les coches d'hier et coche pour aujourd'hui", async () => {
        saveCachedSheet(fed());
        vi.setSystemTime(new Date("2026-11-29T07:00:00+01:00"));
        api.getSheet.mockRejectedValue(networkDown());
        api.check.mockRejectedValue(networkDown());
        const { result } = await ready();

        expect(checks(result.current.sheet)).toBe(0);
        expect(result.current.sheet?.date).toBe("2026-11-29");
        expect(result.current.sheet?.current_slot).toBe("morning");
        expect(result.current.shownSince).toContain("2026-11-28");

        act(() => result.current.toggleCheck(IDS.marley, "morning"));
        expect(loadQueue()).toEqual([expect.objectContaining({ kind: "check", date: "2026-11-29" })]);
    });

    it("le même jour, la feuille gardée montre ce qui est déjà donné", async () => {
        saveCachedSheet(fed());
        api.getSheet.mockRejectedValue(networkDown());
        const { result } = await ready();

        expect(checks(result.current.sheet)).toBeGreaterThan(0);
    });

    it("restée ouverte toute la nuit, la feuille repart à zéro et la coche faite hier sans réseau garde sa date", async () => {
        serve();
        api.check.mockRejectedValue(networkDown());
        const { result } = await ready();
        act(() => result.current.toggleCheck(IDS.marley, "evening"));
        await waitFor(() => expect(result.current.offline).toBe(true));
        const yesterday = result.current.sheet?.date;

        vi.setSystemTime(new Date("2026-11-29T07:00:00+01:00"));
        await act(() => result.current.reload());

        expect(checks(result.current.sheet)).toBe(0);
        expect(loadQueue()).toEqual([expect.objectContaining({ kind: "check", slot: "evening", date: yesterday })]);
    });
});
