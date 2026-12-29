import type { AxiosInstance } from "axios";
import type { MealSlot } from "../types/sheet";

export interface PushChoices {
    /** Repas et soins pas encore cochés à l'heure du foyer. */
    meals: boolean;
    /** Rendez-vous du calendrier, et rappels notés dans Gaston : donner le reste, redonner un soin. */
    reminders: boolean;
}

export interface PushDevice extends PushChoices {
    token: string;
    platform: "ios" | "android";
}

/** Les notifications : le téléphone qui les reçoit, et les heures du foyer. */
export const createPushService = (http: AxiosInstance) => ({
    async saveDevice(device: PushDevice): Promise<void> {
        await http.put("/push-devices", device);
    },
    async removeDevice(token: string): Promise<void> {
        await http.delete("/push-devices", { data: { token } });
    },
    async saveMealTimes(times: Record<MealSlot, string>): Promise<Record<MealSlot, string>> {
        return (await http.put<{ meal_times: Record<MealSlot, string> }>("/family/meal-times", times)).data.meal_times;
    },
});
