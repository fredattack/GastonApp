import type { FoodKind, FoodPackages } from "@gastonapp/shared/types/sheet";
import { useSyncExternalStore } from "react";
import { sheetService } from "@/api/client";
import { currentFoods, keepFoods, subscribeFoods } from "./store";

export const addFood = async (name: string, brand: string | null, type: FoodKind, packages: FoodPackages | null) => {
    const food = await sheetService.addFood(name, brand, type, packages);
    keepFoods([...currentFoods().filter((item) => item.key !== food.key), food]);
    return food;
};

export const setFoodPackages = async (id: number, packages: FoodPackages | null) => {
    const food = await sheetService.setFoodPackages(id, packages);
    keepFoods(currentFoods().map((item) => (item.id === food.id ? food : item)));
};

export const useFoods = () => useSyncExternalStore(subscribeFoods, currentFoods);
