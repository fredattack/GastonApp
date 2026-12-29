import type { DeviceStorage } from "@gastonapp/shared/utils/sheetStore";
import Storage from "expo-sqlite/kv-store";

/** Mémoire du téléphone, lisible sans réseau et sans attendre. Jamais de jeton ici : il va au trousseau. */
export const localStore = (): DeviceStorage => ({
    getItem: (key) => Storage.getItemSync(key),
    setItem: (key, value) => Storage.setItemSync(key, value),
    removeItem: (key) => {
        Storage.removeItemSync(key);
    },
});
