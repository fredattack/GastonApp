import type { Food } from "@gastonapp/shared/types/sheet";
import { rememberFoodKinds } from "@gastonapp/shared/utils/sheet";
import { createSheetStore } from "@gastonapp/shared/utils/sheetStore";
import { localStore } from "@/device/localStore";

const FOODS_KEY = "gaston.feuille.aliments";

export const sheetStore = createSheetStore(localStore);

/** Les aliments du foyer donnent leur couleur aux lignes, aussi sans réseau. */
export const recallFoods = (): void => {
    try {
        rememberFoodKinds(JSON.parse(localStore().getItem(FOODS_KEY) ?? "[]") as Food[]);
    } catch {
        // mémoire illisible : la couleur se déduit du nom de l'aliment
    }
};

export const keepFoods = (foods: Food[]): void => {
    rememberFoodKinds(foods);
    try {
        localStore().setItem(FOODS_KEY, JSON.stringify(foods));
    } catch {
        // mémoire pleine : les couleurs restent justes tant que l'application est ouverte
    }
};

/** À la déconnexion ou au changement de foyer : rien de la feuille ne reste sur le téléphone. */
export const forgetSheet = (): void => {
    sheetStore.clear();
    rememberFoodKinds([]);
    try {
        localStore().removeItem(FOODS_KEY);
    } catch {
        // rien à faire
    }
};
