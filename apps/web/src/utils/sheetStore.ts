import { createSheetStore } from "@gastonapp/shared/utils/sheetStore";
import { forgetFeedingScreen } from "./feedingScreen";
import { forgetFoods } from "./foodStore";

export * from "@gastonapp/shared/utils/sheetStore";

export const sheetStore = createSheetStore(() => localStorage);

export const { loadCachedSheet, saveCachedSheet, loadQueue, saveQueue } = sheetStore;

export const clearSheetStore = (): void => {
    sheetStore.clear();
    forgetFeedingScreen();
    forgetFoods();
};
