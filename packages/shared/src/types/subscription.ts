/** Où en est le foyer. « free » : rien n'est vendu, tout est ouvert. */
export type SubscriptionState = "free" | "trial" | "active" | "offered" | "ended";

export interface Subscription {
    selling: boolean;
    state: SubscriptionState;
    /** Dernier jour de l'état en cours, AAAA-MM-JJ. Vide si rien ne finit. */
    ends_on: string | null;
    will_renew: boolean;
    /** La personne du foyer qui paie. */
    payer: string | null;
    mine: boolean;
    store: string | null;
    management_url: string | null;
    /** L'identité de la personne auprès de la caisse de l'App Store ou de Google Play. */
    billing_id: string | null;
}
