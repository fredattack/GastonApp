import { describe, expect, it } from "vitest";
import {
    applyDraft,
    computeTotals,
    dailyQuantity,
    DEFAULT_SETTINGS,
    dueReminder,
    foodKey,
    foodTone,
    formatDay,
    formatGrams,
    formatRation,
    formatTime,
    gramsToText,
    groupLines,
    mealForSlot,
    parseGrams,
    pressKey,
    slotsOf,
    sortLines,
    stepGrams,
} from "@gastonapp/shared/utils/sheet";
import type { MealSlot, SheetLine } from "@gastonapp/shared/types/sheet";
import { makeLine, paperLines } from "./fixtures";

const one = (grams: number, food: string, slots: MealSlot[] = ["morning"], pet = 1): SheetLine =>
    makeLine({ pets: [pet], label: `Animal ${pet}`, slots, grams, food });

describe("totaux de la feuille", () => {
    it("retrouve les totaux de la feuille papier : croquettes 1180 g, pâtée 600 g", () => {
        expect(computeTotals(paperLines())).toEqual({
            by_food: [
                { key: "croquettes", food_type: "Croquettes", unit: "g", quantity: 1180 },
                { key: "patee", food_type: "Pâtée", unit: "g", quantity: 600 },
            ],
            all: 1780,
        });
    });

    it("compte une ligne de groupe pour le groupe entier", () => {
        const chats = paperLines()[5];
        expect(chats.pet_ids).toHaveLength(8);
        expect(computeTotals([chats]).by_food[0].quantity).toBe(50);
    });

    it("laisse les lignes suspendues hors des totaux", () => {
        const lines = paperLines();
        lines[2].is_active = false;
        expect(computeTotals(lines).by_food.find((total) => total.key === "croquettes")?.quantity).toBe(380);
    });

    it("additionne les décimales sans erreur d'arrondi", () => {
        const lines = [
            one(0.1, "Croquettes", ["morning", "noon", "evening"], 1),
            one(7.5, "Croquettes", ["morning", "evening"], 2),
        ];
        expect(computeTotals(lines).by_food[0].quantity).toBe(15.3);
    });

    it("additionne les repas d'une ligne même quand ils n'ont pas la même quantité", () => {
        const line = one(220, "Pâtée", ["morning", "evening"]);
        line.meals[1].quantity = 250;
        expect(dailyQuantity(line)).toBe(470);
        expect(computeTotals([line]).all).toBe(470);
    });

    it("additionne des nombres même si l'API renvoie des chaînes", () => {
        const line = one(50, "Croquettes", ["morning", "evening"]);
        line.meals.forEach((meal) => {
            (meal as unknown as { quantity: string }).quantity = "50.0";
        });
        expect(computeTotals([line]).all).toBe(100);
    });

    it("réunit sous un même total deux écritures du même aliment", () => {
        const totals = computeTotals([one(100, "Pâtée", ["morning"], 1), one(50, "patee", ["morning"], 2)]);
        expect(totals.by_food).toHaveLength(1);
        expect(totals.by_food[0]).toMatchObject({ key: "patee", quantity: 150 });
    });

    it("convertit les kilos en grammes", () => {
        const line = { ...one(1.5, "Foin"), unit: "kg" };
        expect(computeTotals([line])).toEqual({
            by_food: [{ key: "foin", food_type: "Foin", unit: "g", quantity: 1500 }],
            all: 1500,
        });
    });

    it("garde à part une unité qui n'est pas un poids, hors du total en grammes", () => {
        const sachets = { ...one(2, "Pâtée", ["morning"], 2), unit: "sachet" };
        const totals = computeTotals([one(100, "Pâtée"), sachets]);
        expect(totals.by_food.map((total) => [total.key, total.unit, total.quantity])).toEqual([
            ["patee", "g", 100],
            ["patee|sachet", "sachet", 2],
        ]);
        expect(totals.all).toBe(100);
    });

    it("range les aliments du plus gros total au plus petit", () => {
        const totals = computeTotals([one(10, "Thon", ["morning"], 1), one(300, "Foin", ["morning"], 2)]);
        expect(totals.by_food.map((total) => total.key)).toEqual(["foin", "thon"]);
    });
});

describe("aliments", () => {
    it("donne la même clé avec ou sans accent, majuscule ou espace", () => {
        expect(foodKey("Pâtée")).toBe("patee");
        expect(foodKey("  CROQUETTES ")).toBe("croquettes");
        expect(foodKey("Viande crue")).toBe("viande-crue");
    });

    it("donne une clé de repli à un aliment sans nom", () => {
        expect(foodKey("   ")).toBe("non-specifie");
    });

    it("range les aliments en trois familles de couleur : sec, humide, autre", () => {
        expect(foodTone("croquettes")).toBe("dur");
        expect(foodTone("foin")).toBe("dur");
        expect(foodTone("patee")).toBe("mou");
        expect(foodTone("thon")).toBe("mou");
        expect(foodTone("carottes")).toBe("autre");
    });
});

describe("écriture des rations", () => {
    it("écrit « 2 × 220 g » et « 160 g »", () => {
        const lines = paperLines();
        expect(formatRation(lines[1])).toBe("2 × 220 g");
        expect(formatRation(lines[3])).toBe("160 g");
    });

    it("écrit la quantité du repas montré quand les repas diffèrent", () => {
        const line = one(220, "Pâtée", ["morning", "evening"]);
        line.meals[1].quantity = 250;
        line.quantity_per_meal = null;
        expect(formatRation(line, "evening")).toBe("250 g");
        expect(formatRation(line)).toBe("220 g");
    });

    it("utilise la virgule et ne sépare pas les milliers", () => {
        expect(formatGrams(7.5)).toBe("7,5 g");
        expect(formatGrams(1180)).toBe("1180 g");
    });

    it("garde deux décimales quand on le demande, pour la part de chaque animal", () => {
        expect(formatGrams(6.25, 2)).toBe("6,25 g");
    });

    it("donne l'heure de la maison, été comme hiver", () => {
        expect(formatTime("2026-11-28T06:40:00Z")).toBe("7 h 40");
        expect(formatTime("2026-07-10T22:30:00Z")).toBe("0 h 30");
    });

    it("dit aujourd'hui, hier, puis le jour en toutes lettres", () => {
        const now = new Date("2026-11-28T10:00:00+01:00");
        expect(formatDay("2026-11-28T07:00:00+01:00", now)).toBe("aujourd'hui");
        expect(formatDay("2026-11-27T23:30:00+01:00", now)).toBe("hier");
        expect(formatDay("2026-11-24T18:00:00+01:00", now)).toBe("mardi 24 novembre");
    });
});

describe("repas d'une ligne", () => {
    it("trouve le repas d'un moment de la journée", () => {
        const marley = paperLines()[1];
        expect(mealForSlot(marley, "evening")?.schedule_ids).toEqual([6]);
        expect(mealForSlot(marley, "noon")).toBeNull();
    });

    it("un menu une fois par jour est au matin et n'a pas de repas le soir", () => {
        const lewis = paperLines()[3];
        expect(mealForSlot(lewis, "morning")?.quantity).toBe(160);
        expect(mealForSlot(lewis, "evening")).toBeNull();
    });

    it("liste les repas présents sur la feuille, dans l'ordre de la journée", () => {
        expect(slotsOf(paperLines())).toEqual(["morning", "evening"]);
        expect(slotsOf([...paperLines(), one(30, "Thon", ["noon"], 20)])).toEqual(["morning", "noon", "evening"]);
    });

    it("ne compte pas les repas des lignes suspendues", () => {
        const noon = { ...one(30, "Thon", ["noon"], 20), is_active: false };
        expect(slotsOf([...paperLines(), noon])).toEqual(["morning", "evening"]);
    });
});

describe("saisie appliquée à une ligne", () => {
    const pablo = () => paperLines()[2];

    it("change la quantité de chaque repas et le total du jour", () => {
        const next = applyDraft(pablo(), { quantity_per_meal: 380 });
        expect(next.meals.map((meal) => meal.quantity)).toEqual([380, 380]);
        expect(next.quantity_per_meal).toBe(380);
        expect(next.daily_quantity).toBe(760);
    });

    it("retire un repas", () => {
        const next = applyDraft(pablo(), { meal_slots: ["morning"] });
        expect(next.meals.map((meal) => meal.slot)).toEqual(["morning"]);
        expect(next.meals_per_day).toBe(1);
        expect(next.daily_quantity).toBe(400);
    });

    it("ajoute un repas à la même quantité, dans l'ordre de la journée, sans coche", () => {
        const next = applyDraft(pablo(), { meal_slots: ["evening", "noon", "morning"] });
        expect(next.meals.map((meal) => [meal.slot, meal.label, meal.quantity, meal.check])).toEqual([
            ["morning", "Matin", 400, null],
            ["noon", "Midi", 400, null],
            ["evening", "Soir", 400, null],
        ]);
        expect(next.meals[1].schedule_ids).toEqual([]);
        expect(next.daily_quantity).toBe(1200);
    });

    it("garde les coches des repas qui restent", () => {
        const line = pablo();
        line.meals[0].check = { by: "Camille", at: "2026-11-28T07:40:00+01:00" };
        line.meals[0].done = 1;
        const next = applyDraft(line, { quantity_per_meal: 380, meal_slots: ["morning", "noon"] });
        expect(next.meals[0].check?.by).toBe("Camille");
        expect(next.meals[0].done).toBe(1);
    });

    it("change l'aliment et sa clé", () => {
        const next = applyDraft(pablo(), { food_type: "Pâtée" });
        expect([next.food_type, next.food_key]).toEqual(["Pâtée", "patee"]);
    });

    it("pose une note, l'efface si elle est vide, la garde si on n'en parle pas", () => {
        const noted = applyDraft(pablo(), { note: "Dans le garage" });
        expect(noted.note).toBe("Dans le garage");
        expect(applyDraft(noted, { quantity_per_meal: 380 }).note).toBe("Dans le garage");
        expect(applyDraft(noted, { note: null }).note).toBeNull();
    });

    it("suspend et reprend la ligne", () => {
        const suspended = applyDraft(pablo(), { is_active: false });
        expect(suspended.is_active).toBe(false);
        expect(applyDraft(suspended, { is_active: true }).is_active).toBe(true);
    });

    it("garde les quantités différentes des repas quand on ne touche pas à la quantité", () => {
        const line = pablo();
        line.meals[1].quantity = 450;
        line.quantity_per_meal = null;
        const next = applyDraft(line, { note: "Séparer" });
        expect(next.meals.map((meal) => meal.quantity)).toEqual([400, 450]);
        expect(next.quantity_per_meal).toBeNull();
    });

    it("ne modifie pas la ligne d'origine", () => {
        const line = pablo();
        applyDraft(line, { quantity_per_meal: 380, food_type: "Pâtée" });
        expect(line.meals[0].quantity).toBe(400);
        expect(line.food_type).toBe("Croquettes");
    });
});

describe("rangement selon les réglages", () => {
    it("par défaut : une seule liste, dans l'ordre choisi", () => {
        const groups = groupLines(paperLines(), DEFAULT_SETTINGS);
        expect(groups).toHaveLength(1);
        expect(groups[0].lines.map((line) => line.label)).toEqual([
            "Pepper & Salt", "Marley", "Pablo", "Lewis", "Athos", "8 chats", "Mina & Suki",
        ]);
    });

    it("par aliment : croquettes puis pâtée, avec leur sous-total", () => {
        const groups = groupLines(paperLines(), { ...DEFAULT_SETTINGS, group_by: "type" });
        expect(groups.map((group) => [group.key, group.title, group.totals.all])).toEqual([
            ["croquettes", "Croquettes", 1180],
            ["patee", "Pâtée", 600],
        ]);
        expect(groups[1].lines.map((line) => line.label)).toEqual(["Marley", "Lewis"]);
    });

    it("par repas : matin puis soir, avec la quantité d'un repas", () => {
        const groups = groupLines(paperLines(), { ...DEFAULT_SETTINGS, group_by: "meal" });
        expect(groups.map((group) => [group.key, group.title, group.slot])).toEqual([
            ["morning", "Matin", "morning"],
            ["evening", "Soir", "evening"],
        ]);
        expect(groups[0].lines).toHaveLength(7);
        expect(groups[0].totals.by_food.map((total) => [total.key, total.quantity])).toEqual([
            ["croquettes", 715],
            ["patee", 380],
        ]);
        expect(groups[0].totals.all).toBe(1095);
    });

    it("par repas : un menu du matin seul n'est pas rangé au soir", () => {
        const groups = groupLines(paperLines(), { ...DEFAULT_SETTINGS, group_by: "meal" });
        expect(groups[1].lines.map((line) => line.label)).toEqual([
            "Pepper & Salt", "Marley", "Pablo", "Mina & Suki",
        ]);
        expect(groups[1].totals.all).toBe(685);
    });

    it("trie de A à Z en comprenant les nombres", () => {
        expect(sortLines(paperLines(), "alpha").map((line) => line.label)).toEqual([
            "8 chats", "Athos", "Lewis", "Marley", "Mina & Suki", "Pablo", "Pepper & Salt",
        ]);
    });

    it("trie par quantité du jour, la plus grosse d'abord", () => {
        expect(sortLines(paperLines(), "quantity").map((line) => line.label).slice(0, 2)).toEqual(["Pablo", "Marley"]);
    });

    it("dans « mon ordre », suit la position puis l'identifiant de la ligne", () => {
        const lines = paperLines().reverse();
        lines[0].position = 3;
        expect(sortLines(lines, "manual").map((line) => line.label).slice(0, 4)).toEqual([
            "Pepper & Salt", "Mina & Suki", "Marley", "Pablo",
        ]);
    });

    it("ne range jamais une ligne suspendue dans les groupes", () => {
        const lines = paperLines();
        lines[0].is_active = false;
        expect(groupLines(lines, DEFAULT_SETTINGS)[0].lines).toHaveLength(6);
    });
});

describe("pavé numérique", () => {
    it("remplace la valeur au premier chiffre tapé, puis complète", () => {
        let text = pressKey("400", "3", true);
        text = pressKey(text, "8", false);
        text = pressKey(text, "0", false);
        expect(text).toBe("380");
    });

    it("accepte une seule virgule et une seule décimale", () => {
        let text = pressKey("7", ",", false);
        text = pressKey(text, ",", false);
        text = pressKey(text, "5", false);
        text = pressKey(text, "9", false);
        expect(text).toBe("7,5");
    });

    it("s'arrête à cinq chiffres", () => {
        expect(pressKey("12345", "6", false)).toBe("12345");
    });

    it("efface chiffre par chiffre", () => {
        expect(pressKey("380", "back", false)).toBe("38");
        expect(pressKey("400", "back", true)).toBe("");
    });

    it("applique les pas sans passer sous zéro", () => {
        expect(stepGrams("400", -10)).toBe("390");
        expect(stepGrams("5", -10)).toBe("0");
        expect(stepGrams("7,5", 5)).toBe("12,5");
    });

    it("lit et écrit les grammes avec une virgule", () => {
        expect(parseGrams("7,5")).toBe(7.5);
        expect(parseGrams("")).toBeNull();
        expect(gramsToText(220)).toBe("220");
        expect(gramsToText(7.5)).toBe("7,5");
        expect(parseGrams("6,25")).toBe(6.25);
        expect(parseGrams("6,254")).toBe(6.25);
        expect(gramsToText(6.25)).toBe("6,25");
        expect(stepGrams("6,25", 5)).toBe("11,25");
    });
});

describe("rappel d'un repas non coché", () => {
    const at = (time: string) => new Date(`2026-11-28T${time}:00+01:00`);

    it("ne rappelle rien avant l'heure du repas", () => {
        expect(dueReminder(paperLines(), at("08:00"))).toBeNull();
    });

    it("rappelle le repas du matin une fois l'heure passée, en comptant les lignes", () => {
        const reminder = dueReminder(paperLines(), at("09:45"));
        expect(reminder?.slot).toBe("morning");
        expect(reminder?.missing).toBe(7);
        expect(reminder?.message).toBe("Le repas du matin n'est pas coché pour 7 lignes.");
    });

    it("écrit « 1 ligne » au singulier", () => {
        const lines = paperLines();
        lines.slice(1).forEach((line) => {
            line.meals[0].check = { by: "Alex", at: "2026-11-28T07:40:00+01:00" };
        });
        expect(dueReminder(lines, at("10:00"))?.message).toBe("Le repas du matin n'est pas coché pour 1 ligne.");
    });

    it("ne rappelle plus rien quand tout le repas est coché", () => {
        const lines = paperLines();
        lines.forEach((line) =>
            line.meals.forEach((meal) => {
                if (meal.slot === "morning") meal.check = { by: "Alex", at: "2026-11-28T07:40:00+01:00" };
            }),
        );
        expect(dueReminder(lines, at("10:00"))).toBeNull();
    });

    it("le soir, rappelle le repas du soir plutôt que celui du matin", () => {
        const reminder = dueReminder(paperLines(), at("20:00"));
        expect(reminder?.slot).toBe("evening");
        expect(reminder?.message).toBe("Le repas du soir n'est pas coché pour 4 lignes.");
    });

    it("rappelle le repas de midi après 13 h 30", () => {
        const lines = [...paperLines(), one(30, "Thon", ["noon"], 20)];
        expect(dueReminder(lines, at("14:00"))?.message).toBe("Le repas de midi n'est pas coché pour 1 ligne.");
    });

    it("ignore les lignes suspendues", () => {
        const lines = paperLines().map((line) => ({ ...line, is_active: false }));
        expect(dueReminder(lines, at("20:00"))).toBeNull();
    });
});
