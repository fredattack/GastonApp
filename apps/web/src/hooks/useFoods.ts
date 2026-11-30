import { useCallback, useEffect, useSyncExternalStore } from "react";
import { sheetService } from "../services/SheetService";
import type { Food, FoodKind } from "../types/sheet";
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
        async (name: string, brand: string | null, type: FoodKind): Promise<Food> => {
            const food = await sheetService.addFood(name, brand, type);
            const others = currentFoods().filter((item) => item.key !== food.key);
            commitFoods([...others, food]);
            reload();
            return food;
        },
        [],
    );

    return { foods, add, reload };
};
