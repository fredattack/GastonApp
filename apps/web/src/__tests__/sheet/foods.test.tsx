import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Food } from "@gastonapp/shared/types/sheet";
import {
    computeTotals,
    dailyQuantity,
    foodLabel,
    foodTone,
    groupFromPerPet,
    guessFoodKind,
    perPetFromGroup,
    STARTER_FOODS,
} from "@gastonapp/shared/utils/sheet";
import { useFoods } from "../../hooks/useFoods";
import { commitFoods, currentFoods, forgetFoods } from "../../utils/foodStore";
import { clearSheetStore } from "../../utils/sheetStore";
import { makeLine } from "./fixtures";

const api = vi.hoisted(() => ({ getFoods: vi.fn(), addFood: vi.fn() }));

vi.mock("../../services/SheetService", () => ({ sheetService: api }));

const royal: Food = {
    id: 7,
    name: "Royal Canin Medium Adult",
    brand: "Royal Canin",
    type: "croquettes",
    key: "royal-canin-medium-adult",
};

beforeEach(() => {
    localStorage.clear();
    forgetFoods();
    api.getFoods.mockReset();
    api.addFood.mockReset();
});

describe("les aliments du foyer sur l'appareil", () => {
    it("propose croquettes et pâtée avant toute réponse du serveur", () => {
        api.getFoods.mockReturnValue(new Promise(() => undefined));

        const { result } = renderHook(() => useFoods());

        expect(result.current.foods.map((food) => food.name)).toEqual(["Croquettes", "Pâtée"]);
    });

    it("lit le catalogue du foyer et le garde pour la prochaine ouverture", async () => {
        api.getFoods.mockResolvedValue([...STARTER_FOODS, royal]);

        const { result } = renderHook(() => useFoods());

        await waitFor(() => expect(result.current.foods).toHaveLength(3));
        expect(JSON.parse(localStorage.getItem("gaston.feuille.aliments") ?? "[]")).toHaveLength(3);
    });

    it("garde les aliments connus quand le catalogue ne répond pas", async () => {
        commitFoods([...STARTER_FOODS, royal]);
        api.getFoods.mockRejectedValue(new Error("Network Error"));

        const { result } = renderHook(() => useFoods());

        await waitFor(() => expect(api.getFoods).toHaveBeenCalled());
        expect(result.current.foods.map((food) => food.key)).toContain("royal-canin-medium-adult");
    });

    it("un aliment ajouté est proposé tout de suite, partout", async () => {
        api.getFoods.mockResolvedValue(STARTER_FOODS);
        api.addFood.mockResolvedValue(royal);
        const here = renderHook(() => useFoods());
        const elsewhere = renderHook(() => useFoods());
        await waitFor(() => expect(api.getFoods).toHaveBeenCalledTimes(2));
        api.getFoods.mockResolvedValue([...STARTER_FOODS, royal]);

        await act(async () => {
            await here.result.current.add("Royal Canin Medium Adult", "Royal Canin", "croquettes");
        });

        expect(api.addFood).toHaveBeenCalledWith("Royal Canin Medium Adult", "Royal Canin", "croquettes", null);
        expect(elsewhere.result.current.foods.map((food) => food.name)).toContain("Royal Canin Medium Adult");
    });

    it("ajouter deux fois le même aliment ne le montre qu'une fois", async () => {
        api.getFoods.mockResolvedValue(STARTER_FOODS);
        api.addFood.mockResolvedValue(royal);
        const { result } = renderHook(() => useFoods());
        await waitFor(() => expect(api.getFoods).toHaveBeenCalled());
        api.getFoods.mockReturnValue(new Promise(() => undefined));

        await act(async () => {
            await result.current.add("Royal Canin Medium Adult", null, "croquettes");
            await result.current.add("royal canin medium adult", null, "croquettes");
        });

        expect(result.current.foods.filter((food) => food.key === royal.key)).toHaveLength(1);
    });

    it("se déconnecter oublie les aliments du foyer", () => {
        commitFoods([...STARTER_FOODS, royal]);

        clearSheetStore();

        expect(currentFoods()).toEqual(STARTER_FOODS);
        expect(localStorage.getItem("gaston.feuille.aliments")).toBeNull();
    });
});

describe("la couleur et le nom d'un aliment", () => {
    it("suit le type donné par le catalogue plutôt que le nom", () => {
        expect(foodTone("royal-canin-medium-adult")).toBe("autre");

        commitFoods([...STARTER_FOODS, royal, { ...royal, id: 8, key: "thon", name: "Thon", type: "autre" }]);

        expect(foodTone("royal-canin-medium-adult")).toBe("dur");
        expect(foodTone("thon")).toBe("autre");
        expect(foodTone("patee")).toBe("mou");
        expect(foodTone("royal-canin-medium-adult|kg")).toBe("dur");
    });

    it("devine le type d'un aliment inconnu du catalogue à son nom", () => {
        expect(guessFoodKind("croquettes-senior")).toBe("croquettes");
        expect(guessFoodKind("mou")).toBe("patee");
        expect(guessFoodKind("carottes")).toBe("autre");
        expect(foodTone("dur")).toBe("dur");
    });

    it("écrit la marque à côté du nom, sauf si le nom la dit déjà", () => {
        expect(foodLabel(royal)).toBe("Royal Canin Medium Adult");
        expect(foodLabel({ name: "Medium Adult", brand: "Royal Canin" })).toBe("Medium Adult · Royal Canin");
        expect(foodLabel({ name: "Thon", brand: null })).toBe("Thon");
    });
});

describe("par animal ou pour le groupe", () => {
    it("passe de l'un à l'autre au centième", () => {
        expect(groupFromPerPet(50, 8)).toBe(400);
        expect(perPetFromGroup(400, 8)).toBe(50);
        expect(perPetFromGroup(50, 8)).toBe(6.25);
        expect(groupFromPerPet(12.35, 3)).toBe(37.05);
        expect(perPetFromGroup(100, 3)).toBe(33.33);
        expect(groupFromPerPet(33.33, 3)).toBe(99.99);
    });

    it("une quantité par animal, multipliée puis partagée, revient à elle-même", () => {
        for (const perPet of [0.01, 0.07, 6.25, 12.35, 33.33, 49.99, 1234.56]) {
            for (const pets of [2, 3, 7, 8, 13, 60]) {
                expect(perPetFromGroup(groupFromPerPet(perPet, pets), pets)).toBe(perPet);
            }
        }
    });
});

describe("les totaux de la feuille", () => {
    it("additionnent les quantités au centième, sans arrondir au dixième", () => {
        const lines = [
            makeLine({ pets: [7, 8, 9], label: "3 chats", slots: ["morning"], grams: 99.99, food: "Croquettes" }),
            makeLine({ pets: [4], label: "Pablo", slots: ["morning", "evening"], grams: 0.13, food: "croquettes" }),
        ];

        const totals = computeTotals(lines);

        expect(dailyQuantity(lines[1])).toBe(0.26);
        expect(totals.by_food).toEqual([{ key: "croquettes", food_type: "Croquettes", unit: "g", quantity: 100.25 }]);
        expect(totals.all).toBe(100.25);
    });
});
