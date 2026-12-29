import type { PhoneReminder } from "@gastonapp/shared/utils/phoneReminders";

/** Aperçu dans un navigateur, pour le développement : rien n'est envoyé, l'écran se règle quand même. */
export type Permission = "granted" | "denied" | "ask";

export const readPermission = async (): Promise<Permission> => "granted";
export const askPermission = async (): Promise<Permission> => "granted";
export const canReceivePush = (): boolean => false;
export const pushAddress = async (): Promise<{ token: string; platform: "ios" | "android" }> => {
    throw new Error("Pas de notifications dans le navigateur.");
};
export const cancelReminders = async (): Promise<void> => undefined;
export const scheduleReminders = async (reminders: PhoneReminder[]): Promise<void> => {
    (globalThis as { gastonReminders?: PhoneReminder[] }).gastonReminders = reminders;
};
export const showTrial = async (): Promise<void> => undefined;

const NOTHING = { url: undefined, clear: () => undefined };
export const useTouchedReminder = (): { url: unknown; clear: () => void } => NOTHING;
