import { periodText } from "@gastonapp/shared/utils/subscription";
import { NativeModules, Platform } from "react-native";
import type { PurchasesPackage } from "react-native-purchases";
import type { Offer, Till } from "./offer";

const apiKey = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

const makeTill = (key: string): Till => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: Purchases } = require("react-native-purchases") as typeof import("react-native-purchases");
    let shown: PurchasesPackage[] = [];

    /** Un achat appartient à la personne connectée, même si une autre s'est servie du téléphone avant elle. */
    const identify = async (billingId: string) => {
        if (!(await Purchases.isConfigured())) Purchases.configure({ apiKey: key, appUserID: billingId });
        else if ((await Purchases.getAppUserID()) !== billingId) await Purchases.logIn(billingId);
    };

    return {
        offers: async (billingId) => {
            await identify(billingId);
            shown = (await Purchases.getOfferings()).current?.availablePackages ?? [];
            return shown.flatMap(({ identifier, product }): Offer[] => {
                const period = periodText(product.subscriptionPeriod);
                return period ? [{ id: identifier, price: product.priceString, period }] : [];
            });
        },
        buy: async (billingId, offerId) => {
            await identify(billingId);
            const chosen = shown.find(({ identifier }) => identifier === offerId);
            if (!chosen) throw new Error("Offre inconnue");
            try {
                await Purchases.purchasePackage(chosen);
                return "bought";
            } catch (error) {
                const code = (error as { code?: string }).code;
                if (code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return "cancelled";
                if (code === Purchases.PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return "pending";
                throw error;
            }
        },
        restore: async (billingId) => {
            await identify(billingId);
            await Purchases.restorePurchases();
        },
    };
};

/** Absente d'Expo Go, de l'aperçu dans le navigateur, et tant que les clés du magasin ne sont pas posées. */
export const till: Till | null = apiKey && NativeModules.RNPurchases ? makeTill(apiKey) : null;
