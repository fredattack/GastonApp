import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { Food, FoodKind, FoodPackages } from "@gastonapp/shared/types/sheet";
import { sheetService } from "../services/SheetService";
import { commitFoods, currentFoods, subscribeFoods } from "../utils/foodStore";

const keepKnownFoods = (): void => undefined;

const reload = (): Promise<void> =>
    sheetService.getFoods().then(commitFoods).catch(keepKnownFoods);

export const useFoods = () => {
    const foods = useSyncExternalStore(subscribeFoods, currentFoods);

    useEffect(() => {
        reload();
    }, []);

    const add = useCallback(
        async (
            name: string,
            brand: string | null,
            type: FoodKind,
            packages: FoodPackages | null = null,
        ): Promise<Food> => {
            const food = await sheetService.addFood(name, brand, type, packages);
            const others = currentFoods().filter((item) => item.key !== food.key);
            commitFoods([...others, food]);
            reload();
            return food;
        },
        [],
    );

    const setPackages = useCallback(
        async (id: number, packages: FoodPackages | null): Promise<Food> => {
            const food = await sheetService.setFoodPackages(id, packages);
            commitFoods(currentFoods().map((item) => (item.id === food.id ? food : item)));
            return food;
        },
        [],
    );

    return { foods, add, reload, setPackages };
};
