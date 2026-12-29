jest.mock("@expo-google-fonts/nunito", () => ({ useFonts: () => [true, null] }));
jest.mock("expo-secure-store", () => {
    const values = new Map<string, string>();
    return {
        getItemAsync: async (key: string) => values.get(key) ?? null,
        setItemAsync: async (key: string, value: string) => void values.set(key, value),
        deleteItemAsync: async (key: string) => void values.delete(key),
    };
});
jest.mock("expo-sqlite/kv-store", () => {
    const values = new Map<string, string>();
    return {
        __esModule: true,
        default: {
            getItemSync: (key: string) => values.get(key) ?? null,
            setItemSync: (key: string, value: string) => void values.set(key, value),
            removeItemSync: (key: string) => values.delete(key),
        },
    };
});
