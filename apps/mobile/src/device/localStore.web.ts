import type { DeviceStorage } from "@gastonapp/shared/utils/sheetStore";

/** Aperçu dans un navigateur, pour le développement. */
export const localStore = (): DeviceStorage => localStorage;
