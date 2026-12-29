jest.mock("@/voice/speech", () => ({ speech: null }));
jest.mock("@/billing/till", () => ({ till: null }));
jest.mock("expo-keep-awake", () => ({ useKeepAwake: jest.fn() }));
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
jest.mock("expo-notifications", () => ({
    AndroidImportance: { HIGH: 6 },
    SchedulableTriggerInputTypes: { DATE: "date", TIME_INTERVAL: "timeInterval" },
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
    getExpoPushTokenAsync: jest.fn(async () => ({ data: "ExponentPushToken[telephone]" })),
    scheduleNotificationAsync: jest.fn(async () => "id"),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
    useLastNotificationResponse: jest.fn(() => null),
    clearLastNotificationResponse: jest.fn(),
}));
