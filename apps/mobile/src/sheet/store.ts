import type { Food } from "@gastonapp/shared/types/sheet";
import { rememberFoodKinds, STARTER_FOODS } from "@gastonapp/shared/utils/sheet";
import { createSheetStore } from "@gastonapp/shared/utils/sheetStore";
import { localStore } from "@/device/localStore";

const FOODS_KEY = "gaston.feuille.aliments";

export const sheetStore = createSheetStore(localStore);

let foods: Food[] = STARTER_FOODS;
const listeners = new Set<() => void>();

export const subscribeFoods = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const currentFoods = (): Food[] => foods;

const showFoods = (next: Food[]): void => {
    foods = next.length > 0 ? next : STARTER_FOODS;
    rememberFoodKinds(foods);
    listeners.forEach((listener) => listener());
};

/** Les aliments du foyer donnent leur couleur aux lignes, aussi sans réseau. */
export const recallFoods = (): void => {
    try {
        showFoods(JSON.parse(localStore().getItem(FOODS_KEY) ?? "[]") as Food[]);
    } catch {
        // mémoire illisible : la couleur se déduit du nom de l'aliment
    }
};

export const keepFoods = (next: Food[]): void => {
    showFoods(next);
    try {
        localStore().setItem(FOODS_KEY, JSON.stringify(next));
    } catch {
        // mémoire pleine : les couleurs restent justes tant que l'application est ouverte
    }
};

/** À la déconnexion ou au changement de foyer : rien de la feuille ne reste sur le téléphone. */
export const forgetSheet = (): void => {
    sheetStore.clear();
    showFoods([]);
    try {
        localStore().removeItem(FOODS_KEY);
    } catch {
        // rien à faire
    }
};
