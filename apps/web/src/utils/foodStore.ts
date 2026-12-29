import type { Food } from "@gastonapp/shared/types/sheet";
import { rememberFoodKinds, STARTER_FOODS } from "@gastonapp/shared/utils/sheet";

const FOODS_KEY = "gaston.feuille.aliments";

const whenStorageWorks = <T>(work: () => T): T | null => {
    try {
        return work();
    } catch {
        return null;
    }
};

const stored = (): Food[] | null => {
    const list = whenStorageWorks(
        () => JSON.parse(localStorage.getItem(FOODS_KEY) ?? "null") as Food[] | null,
    );
    return Array.isArray(list) && list.length > 0 ? list : null;
};

let foods: Food[] = stored() ?? STARTER_FOODS;
rememberFoodKinds(foods);

const listeners = new Set<() => void>();

export const subscribeFoods = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const currentFoods = (): Food[] => foods;

const show = (next: Food[]): void => {
    foods = next;
    rememberFoodKinds(next);
    listeners.forEach((listener) => listener());
};

export const commitFoods = (next: Food[]): void => {
    whenStorageWorks(() => localStorage.setItem(FOODS_KEY, JSON.stringify(next)));
    show(next);
};

export const forgetFoods = (): void => {
    whenStorageWorks(() => localStorage.removeItem(FOODS_KEY));
    show(STARTER_FOODS);
};
