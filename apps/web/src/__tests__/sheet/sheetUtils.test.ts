import { describe, expect, it } from "vitest";
import {
    computeTotals,
    DEFAULT_SETTINGS,
    dueReminder,
    formatDay,
    formatGrams,
    formatRation,
    formatTime,
    gramsToText,
    groupLines,
    mealForSlot,
    mealsFor,
    parseGrams,
    pressKey,
    slotsOf,
    sortLines,
    stepGrams,
} from "../../utils/sheet";
import { makeLine, paperLines } from "./fixtures";

describe("totaux de la feuille", () => {
    it("retrouve les totaux de la feuille papier : mou 600 g, dur 1180 g", () => {
        expect(computeTotals(paperLines())).toEqual({ dur: 1180, mou: 600, all: 1780 });
    });

    it("compte une ligne de groupe pour le groupe entier", () => {
        expect(computeTotals([makeLine(1, "8 chats", 1, 50, "dur")]).dur).toBe(50);
    });

    it("laisse les lignes suspendues hors des totaux", () => {
        const lines = paperLines();
        lines[2].is_active = false;
        expect(computeTotals(lines).dur).toBe(380);
    });

    it("additionne les décimales sans erreur d'arrondi", () => {
        const lines = [makeLine(1, "A", 3, 0.1, "dur"), makeLine(2, "B", 2, 7.5, "dur")];
        expect(computeTotals(lines).dur).toBe(15.3);
    });

    it("additionne des nombres même si l'API renvoie des chaînes", () => {
        const line = makeLine(1, "A", 2, 50, "dur");
        (line as unknown as { quantity_per_meal: string }).quantity_per_meal = "50.0";
        expect(computeTotals([line]).dur).toBe(100);
    });
});

describe("écriture des rations", () => {
    it("écrit « 2 × 220 g » et « 160 g »", () => {
        expect(formatRation(makeLine(1, "Marley", 2, 220, "mou"))).toBe("2 × 220 g");
        expect(formatRation(makeLine(1, "Lewis", 1, 160, "mou"))).toBe("160 g");
    });

    it("utilise la virgule et ne sépare pas les milliers", () => {
        expect(formatGrams(7.5)).toBe("7,5 g");
        expect(formatGrams(1180)).toBe("1180 g");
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
    it("range 2 repas en matin et soir, 3 en matin, midi, soir, 1 dans la journée", () => {
        expect(mealsFor(2).map((meal) => meal.slot)).toEqual(["matin", "soir"]);
        expect(mealsFor(3).map((meal) => meal.slot)).toEqual(["matin", "midi", "soir"]);
        expect(mealsFor(1).map((meal) => meal.slot)).toEqual(["jour"]);
    });

    it("garde les coches existantes quand le nombre de repas change", () => {
        const before = mealsFor(2);
        before[0].check = { by: "Camille", at: "2026-11-28T07:40:00+01:00" };
        expect(mealsFor(3, before)[0].check?.by).toBe("Camille");
    });

    it("montre la coche du jour d'une ligne « une fois par jour » quel que soit le moment", () => {
        const lewis = makeLine(4, "Lewis", 1, 160, "mou");
        expect(mealForSlot(lewis, "soir")?.slot).toBe("jour");
        const marley = makeLine(2, "Marley", 2, 220, "mou");
        expect(mealForSlot(marley, "soir")?.meal).toBe(2);
        expect(mealForSlot(marley, "midi")).toBeNull();
    });

    it("liste les moments présents sur la feuille, dans l'ordre", () => {
        expect(slotsOf(paperLines())).toEqual(["matin", "soir", "jour"]);
    });
});

describe("rangement selon les réglages", () => {
    it("par défaut : une seule liste, dans l'ordre choisi", () => {
        const groups = groupLines(paperLines(), DEFAULT_SETTINGS);
        expect(groups).toHaveLength(1);
        expect(groups[0].lines.map((line) => line.label)).toEqual([
            "Pepper & Salt", "Marley", "Pablo", "Lewis", "Athos", "8 chats", "2 chats",
        ]);
    });

    it("par aliment : croquettes puis pâtée, avec leur sous-total", () => {
        const groups = groupLines(paperLines(), { ...DEFAULT_SETTINGS, group_by: "type" });
        expect(groups.map((group) => [group.title, group.totals.all])).toEqual([
            ["Croquettes", 1180],
            ["Pâtée", 600],
        ]);
    });

    it("par repas : matin, soir, puis dans la journée, avec la quantité d'un repas", () => {
        const groups = groupLines(paperLines(), { ...DEFAULT_SETTINGS, group_by: "meal" });
        expect(groups.map((group) => group.title)).toEqual(["Matin", "Soir", "Dans la journée"]);
        expect(groups[0].totals).toEqual({ dur: 465, mou: 220, all: 685 });
        expect(groups[2].lines.map((line) => line.label)).toEqual(["Lewis", "Athos", "8 chats"]);
    });

    it("trie de A à Z en comprenant les nombres, ou par quantité", () => {
        expect(sortLines(paperLines(), "alpha").map((line) => line.label)[0]).toBe("2 chats");
        expect(sortLines(paperLines(), "quantity")[0].label).toBe("Pablo");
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
    });
});

describe("rappel d'un repas non coché", () => {
    const at = (time: string) => new Date(`2026-11-28T${time}:00+01:00`);

    it("ne rappelle rien avant l'heure du repas", () => {
        expect(dueReminder(paperLines(), at("08:00"))).toBeNull();
    });

    it("rappelle le repas du matin une fois l'heure passée, en comptant les lignes", () => {
        const reminder = dueReminder(paperLines(), at("09:45"));
        expect(reminder?.slot).toBe("matin");
        expect(reminder?.message).toBe("Le repas du matin n'est pas coché pour 4 lignes.");
    });

    it("ne rappelle plus rien quand tout le repas est coché", () => {
        const lines = paperLines();
        lines.forEach((line) =>
            line.meals.forEach((meal) => {
                if (meal.slot === "matin") meal.check = { by: "Alex", at: "2026-11-28T07:40:00+01:00" };
            }),
        );
        expect(dueReminder(lines, at("10:00"))).toBeNull();
    });

    it("le soir, rappelle le repas du soir plutôt que celui du matin", () => {
        expect(dueReminder(paperLines(), at("20:00"))?.slot).toBe("soir");
    });

    it("ignore les lignes suspendues", () => {
        const lines = paperLines().map((line) => ({ ...line, is_active: false }));
        expect(dueReminder(lines, at("20:00"))).toBeNull();
    });
});
