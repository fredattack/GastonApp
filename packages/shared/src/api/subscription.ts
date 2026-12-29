import type { AxiosInstance } from "axios";
import type { Subscription } from "../types/subscription";

export const createSubscriptionService = (http: AxiosInstance) => ({
    async get(): Promise<Subscription> {
        return (await http.get<Subscription>("/subscription")).data;
    },
    /** Après un achat : le serveur le vérifie lui-même auprès du magasin. */
    async refresh(): Promise<Subscription> {
        return (await http.post<Subscription>("/subscription/refresh")).data;
    },
});
