export interface Offer {
    id: string;
    /** Prix écrit par le magasin, dans la monnaie de la personne. */
    price: string;
    period: { price: string; renewal: string };
}

export type PurchaseResult = "bought" | "cancelled" | "pending";

/** La caisse de l'App Store ou de Google Play. */
export interface Till {
    offers: (billingId: string) => Promise<Offer[]>;
    buy: (billingId: string, offerId: string) => Promise<PurchaseResult>;
    restore: (billingId: string) => Promise<void>;
}
