import type { Till } from "@/billing/offer";

const mockPurchases = {
    PURCHASES_ERROR_CODE: { PURCHASE_CANCELLED_ERROR: "1", PAYMENT_PENDING_ERROR: "20" },
    isConfigured: jest.fn(),
    configure: jest.fn(),
    getAppUserID: jest.fn(),
    logIn: jest.fn(),
    getOfferings: jest.fn(),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(),
};
jest.mock("react-native-purchases", () => ({ __esModule: true, default: mockPurchases }));

const load = (key: string | undefined, native: boolean): Till | null => {
    let till: Till | null = null;
    jest.isolateModules(() => {
        if (key) process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY = key;
        else delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { NativeModules } = require("react-native");
        NativeModules.RNPurchases = native ? {} : undefined;
        till = jest.requireActual("@/billing/till").till;
    });
    return till;
};
const sold = (identifier: string, subscriptionPeriod: string | null) => ({ identifier, product: { priceString: "39,00 €", subscriptionPeriod } });

beforeEach(() => {
    jest.clearAllMocks();
    mockPurchases.isConfigured.mockResolvedValue(false);
    mockPurchases.getOfferings.mockResolvedValue({ current: { availablePackages: [sold("annuel", "P1Y"), sold("étrange", "P2W"), sold("à vie", null)] } });
});

it("n'existe pas sans clé, ni dans Expo Go", () => {
    expect(load(undefined, true)).toBeNull();
    expect(load("appl_cle", false)).toBeNull();
    expect(load("appl_cle", true)).not.toBeNull();
});

it("ne propose que les durées qu'elle sait expliquer", async () => {
    const till = load("appl_cle", true)!;
    expect(await till.offers("camille")).toEqual([{ id: "annuel", price: "39,00 €", period: { price: "par an", renewal: "chaque année" } }]);
    expect(mockPurchases.configure).toHaveBeenCalledWith({ apiKey: "appl_cle", appUserID: "camille" });
});

it("achète au nom de la personne connectée, même après une autre sur ce téléphone", async () => {
    const till = load("appl_cle", true)!;
    await till.offers("camille");
    mockPurchases.isConfigured.mockResolvedValue(true);
    mockPurchases.getAppUserID.mockResolvedValue("camille");
    await till.offers("sacha");
    expect(mockPurchases.logIn).toHaveBeenCalledWith("sacha");
    mockPurchases.getAppUserID.mockResolvedValue("sacha");
    expect(await till.buy("sacha", "annuel")).toBe("bought");
    expect(mockPurchases.logIn).toHaveBeenCalledTimes(1);
});

it("distingue un renoncement, une attente et un échec", async () => {
    const till = load("appl_cle", true)!;
    await till.offers("camille");
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: "1" }).mockRejectedValueOnce({ code: "20" }).mockRejectedValueOnce({ code: "2" });
    expect(await till.buy("camille", "annuel")).toBe("cancelled");
    expect(await till.buy("camille", "annuel")).toBe("pending");
    await expect(till.buy("camille", "annuel")).rejects.toEqual({ code: "2" });
});

it("reste sur la version du module d'achat que CocoaPods sait installer", () => {
    const { dependencies } = jest.requireActual<{ dependencies: Record<string, string> }>("../package.json");
    expect(dependencies["react-native-purchases"]).toMatch(/^11\./);
});
