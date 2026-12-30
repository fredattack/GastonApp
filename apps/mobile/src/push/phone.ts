import type { PhoneReminder } from "@gastonapp/shared/utils/phoneReminders";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import { colors } from "@/ui/theme";

export type Permission = "granted" | "denied" | "ask";

const CHANNEL = "rappels";

Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const permissionOf = ({ granted, canAskAgain }: { granted: boolean; canAskAgain: boolean }): Permission => {
    if (granted) return "granted";
    return canAskAgain ? "ask" : "denied";
};

export const readPermission = async (): Promise<Permission> => permissionOf(await Notifications.getPermissionsAsync());

/** Android n'affiche la question qu'une fois le canal créé. */
export const askPermission = async (): Promise<Permission> => {
    if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(CHANNEL, {
            name: "Rappels",
            importance: AndroidImportance.HIGH,
            lightColor: colors.sauge,
        });
    }
    return permissionOf(await Notifications.requestPermissionsAsync());
};

const projectId = (): string | undefined => Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

/**
 * Le serveur n'écrit au téléphone qu'une fois les clés d'Apple et de Google déposées chez Expo (`serverPush` dans app.json).
 * D'ici là, et toujours dans Expo Go, le téléphone programme lui-même ses rappels : sinon plus aucun n'arriverait.
 */
export const canReceivePush = (): boolean =>
    Constants.executionEnvironment !== "storeClient" && !!projectId() && Constants.expoConfig?.extra?.serverPush === true;

export const pushAddress = async (): Promise<{ token: string; platform: "ios" | "android" }> => ({
    token: (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data,
    platform: Platform.OS === "ios" ? "ios" : "android",
});

const contentOf = ({ title, body, url }: Pick<PhoneReminder, "title" | "body" | "url">) => ({ title, body, data: { url }, sound: "default" as const });

export const cancelReminders = (): Promise<void> => Notifications.cancelAllScheduledNotificationsAsync();

export const scheduleReminders = async (reminders: PhoneReminder[]): Promise<void> => {
    await cancelReminders();
    for (const reminder of reminders) {
        await Notifications.scheduleNotificationAsync({
            identifier: reminder.id,
            content: contentOf(reminder),
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL },
        });
    }
};

export const showTrial = async (): Promise<void> => {
    await Notifications.scheduleNotificationAsync({
        content: contentOf({ title: "Gaston", body: "Les notifications arrivent bien sur ce téléphone.", url: "/" }),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
    });
};

/** L'écran demandé par la dernière notification touchée, et de quoi l'oublier une fois ouvert. */
export const useTouchedReminder = (): { url: unknown; clear: () => void } => ({
    url: Notifications.useLastNotificationResponse()?.notification.request.content.data?.url,
    clear: Notifications.clearLastNotificationResponse,
});
