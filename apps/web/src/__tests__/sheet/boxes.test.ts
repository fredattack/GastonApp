import { describe, expect, it } from "vitest";
import type { SheetLine } from "../../types/sheet";
import { describeContainers, firstSelection, needsFor, planOpening, formatSize, toggleSlot } from "../../utils/boxes";

const line = (over: Partial<SheetLine>): SheetLine => ({
    id: over.food_key ?? "x",
    label: "Marley",
    pet_ids: [1],
    food_type: "Pâtée",
    food_key: "patee",
    unit: "g",
    note: null,
    position: 0,
    is_active: true,
    meals_per_day: 2,
    quantity_per_meal: null,
    quantity_per_pet: null,
    daily_quantity: 0,
    meals: [],
    ...over,
});

const meal = (slot: "morning" | "noon" | "evening", quantity: number) => ({
    slot,
    label: slot,
    quantity,
    schedule_ids: [1],
    total: 1,
    done: 0,
    check: null,
});

describe("planOpening : les exemples de l'analyse", () => {
    it("1. exemple de Fred, mou en boîtes de 800 g : 2 boîtes, restera 50 g", () => {
        const plan = planOpening(2150, 600, [800]);
        expect(plan.missing).toBe(1550);
        expect(plan.containers).toEqual([{ size: 800, count: 2 }]);
        expect(plan.leftover).toBe(50);
        expect(describeContainers(plan, "boîte")).toBe("2\u00a0boîtes de 800\u00a0g");
    });

    it("2. exemple de Fred, dur en boudins de 1 kg : 2 boudins, restera 850 g", () => {
        const plan = planOpening(1450, 300, [1000]);
        expect(plan.count).toBe(2);
        expect(plan.leftover).toBe(850);
        expect(describeContainers(plan, "boudin")).toBe("2\u00a0boudins de 1\u00a0kg");
    });

    it("3. sans conditionnement : seulement les grammes qui manquent", () => {
        const plan = planOpening(1450, 300, []);
        expect(plan.missing).toBe(1150);
        expect(plan.containers).toEqual([]);
    });

    it("4. deux tailles, 1 150 g : 2 boîtes de 600 g plutôt que 800 + 600", () => {
        const plan = planOpening(1150, 0, [600, 800]);
        expect(plan.containers).toEqual([{ size: 600, count: 2 }]);
        expect(plan.leftover).toBe(50);
    });

    it("5. deux tailles, 1 550 g : 2 boîtes de 800 g", () => {
        const plan = planOpening(1550, 0, [800, 600]);
        expect(plan.containers).toEqual([{ size: 800, count: 2 }]);
        expect(plan.leftover).toBe(50);
    });

    it("6. le reste suffit : rien à ouvrir", () => {
        const plan = planOpening(500, 600, [800]);
        expect(plan.count).toBe(0);
        expect(plan.leftover).toBe(100);
    });

    it("7. dur et mou au même repas : 1 boudin et 1 boîte", () => {
        expect(planOpening(400, 0, [1000])).toMatchObject({ count: 1, leftover: 600 });
        expect(planOpening(600, 0, [800])).toMatchObject({ count: 1, leftover: 200 });
    });
});

describe("planOpening : les bords", () => {
    it("à égalité de surplus, le moins de contenants", () => {
        expect(planOpening(1200, 0, [400, 600]).containers).toEqual([{ size: 600, count: 2 }]);
    });

    it("combinaison mixte décrite taille par taille", () => {
        const plan = planOpening(1400, 0, [600, 800]);
        expect(plan.containers).toEqual([
            { size: 800, count: 1 },
            { size: 600, count: 1 },
        ]);
        expect(describeContainers(plan, "boîte")).toBe(
            "1\u00a0boîte de 800\u00a0g et 1\u00a0boîte de 600\u00a0g",
        );
    });

    it("un besoin au centième ouvre assez", () => {
        expect(planOpening(800.01, 0, [800])).toMatchObject({ count: 2, leftover: 799.99 });
    });

    it("un très grand besoin ne bloque pas l'écran", () => {
        expect(planOpening(5_000_000, 0, [600, 800]).count).toBe(6250);
    });

    it("tailles écrites en kilos", () => {
        expect(formatSize(1000)).toBe("1\u00a0kg");
        expect(formatSize(1500)).toBe("1,5\u00a0kg");
        expect(formatSize(800)).toBe("800\u00a0g");
    });
});

describe("needsFor", () => {
    const lines = [
        line({ food_key: "patee", food_type: "Pâtée", meals: [meal("morning", 1150), meal("evening", 1000)], daily_quantity: 2150 }),
        line({ id: "b", food_key: "patee", food_type: "Pâtée", meals: [meal("morning", 0.5)], unit: "kg", daily_quantity: 0.5 }),
        line({ id: "c", food_key: "croquettes", food_type: "Croquettes", meals: [meal("morning", 300)], daily_quantity: 300 }),
        line({ id: "d", food_key: "friandises", food_type: "Friandises", unit: "sachet", meals: [meal("morning", 2)], daily_quantity: 2 }),
        line({ id: "e", food_key: "croquettes", food_type: "Croquettes", is_active: false, meals: [meal("morning", 999)], daily_quantity: 999 }),
    ];

    it("le repas affiché, kilos ramenés en grammes, lignes suspendues à part", () => {
        expect(needsFor(lines, "morning")).toEqual([
            { key: "patee", food_key: "patee", food_type: "Pâtée", unit: "g", quantity: 1650 },
            { key: "croquettes", food_key: "croquettes", food_type: "Croquettes", unit: "g", quantity: 300 },
            { key: "friandises|sachet", food_key: "friandises", food_type: "Friandises", unit: "sachet", quantity: 2 },
        ]);
    });

    it("la journée : le total du jour", () => {
        expect(needsFor(lines, "day").find((need) => need.key === "patee")?.quantity).toBe(2650);
    });

    it("un repas sans cet aliment ne le montre pas", () => {
        expect(needsFor(lines, "evening").map((need) => need.key)).toEqual(["patee"]);
    });
});

describe("needsFor sur plusieurs repas (D-84)", () => {
    const lines = [
        line({ id: "a", food_key: "patee", meals: [meal("morning", 700)], daily_quantity: 700 }),
        line({ id: "b", food_key: "patee", meals: [meal("noon", 300), meal("evening", 500)], daily_quantity: 800 }),
        line({ id: "c", food_key: "croquettes", food_type: "Croquettes", meals: [meal("morning", 400), meal("evening", 900)], daily_quantity: 1300 }),
        line({ id: "d", food_key: "croquettes", food_type: "Croquettes", is_active: false, meals: [meal("evening", 999)], daily_quantity: 999 }),
    ];
    const need = (slots: ("morning" | "noon" | "evening")[], key: string) =>
        needsFor(lines, slots).find((each) => each.key === key)?.quantity;

    it.each([
        [["morning"], 700, 400],
        [["noon"], 300, undefined],
        [["evening"], 500, 900],
        [["morning", "evening"], 1200, 1300],
        [["morning", "noon", "evening"], 1500, 1300],
    ] as const)("%j : pâtée %s g, croquettes %s g", (slots, patee, croquettes) => {
        expect(need([...slots], "patee")).toBe(patee);
        expect(need([...slots], "croquettes")).toBe(croquettes);
    });

    it("les trois repas donnent le total du jour", () => {
        expect(needsFor(lines, ["morning", "noon", "evening"])).toEqual(needsFor(lines, "day"));
    });
});

describe("choix des repas", () => {
    const slots = ["morning", "noon", "evening"] as const;

    it("à l'ouverture, le repas affiché seul", () => {
        expect(firstSelection("noon")).toEqual(["noon"]);
    });

    it("chaque repas s'allume et s'éteint seul, dans l'ordre du jour", () => {
        expect(toggleSlot(["evening"], "morning", [...slots])).toEqual(["morning", "evening"]);
        expect(toggleSlot(["morning", "evening"], "noon", [...slots])).toEqual(["morning", "noon", "evening"]);
        expect(toggleSlot(["morning", "noon", "evening"], "noon", [...slots])).toEqual(["morning", "evening"]);
    });

    it("le dernier repas allumé ne s'éteint pas", () => {
        expect(toggleSlot(["noon"], "noon", [...slots])).toEqual(["noon"]);
    });
});
