import type { PushChoices } from "@gastonapp/shared/api/push";
import type { CalendarEntry } from "@gastonapp/shared/types/calendar";
import { addDays } from "@gastonapp/shared/utils/calendar";
import { planPhoneReminders } from "@gastonapp/shared/utils/phoneReminders";
import { dayKey, sheetForNewDay } from "@gastonapp/shared/utils/sheet";
import { applyPending } from "@gastonapp/shared/utils/sheetStore";
import { useRouter } from "expo-router";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { calendarService, pushService } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { localStore } from "@/device/localStore";
import { useSheetEngine } from "@/sheet/SheetProvider";
import { sheetStore } from "@/sheet/store";
import { askPermission, canReceivePush, cancelReminders, type Permission, pushAddress, readPermission, scheduleReminders, useTouchedReminder } from "./phone";

const KEY = "gaston.notifications";
const CALENDAR_KEY = "gaston.calendrier";
/** Un rendez-vous change rarement : on le programme bien plus tôt qu'un repas. */
const CALENDAR_DAYS = 14;
const SCREENS = ["/", "/repas", "/sante", "/calendrier"];
const SETTLE_MS = 300;

interface Saved extends PushChoices {
    /** null : la question n'a pas encore été posée. */
    on: boolean | null;
}

const NOTHING_CHOSEN: Saved = { on: null, meals: true, reminders: true };

const readSaved = (): Saved => {
    try {
        return { ...NOTHING_CHOSEN, ...(JSON.parse(localStore().getItem(KEY) ?? "{}") as Partial<Saved>) };
    } catch {
        return NOTHING_CHOSEN;
    }
};

interface SavedCalendar {
    familyId: number | null | undefined;
    entries: CalendarEntry[];
}

const readCalendar = (familyId: SavedCalendar["familyId"]): CalendarEntry[] => {
    try {
        const kept = JSON.parse(localStore().getItem(CALENDAR_KEY) ?? "null") as SavedCalendar | null;
        return kept && kept.familyId === familyId ? kept.entries : [];
    } catch {
        return [];
    }
};

interface PushValue extends Saved {
    permission: Permission | null;
    /** Le téléphone programme lui-même ses rappels : le serveur ne peut pas encore lui écrire. */
    alone: boolean;
    /** Le serveur ne connaît pas encore ce téléphone, ou pas ses derniers choix. */
    unsent: boolean;
    /** Les derniers rappels n'ont pas pu être programmés sur ce téléphone. */
    refused: boolean;
    turnOn: (choices?: Partial<PushChoices>) => Promise<Permission>;
    turnOff: () => Promise<void>;
    choose: (choices: Partial<PushChoices>) => void;
    decline: () => void;
    /** Le calendrier vient de changer : ses rappels sont à reprogrammer. */
    calendarChanged: () => void;
}

const PushContext = createContext<PushValue | null>(null);

/** La feuille du jour telle que ce téléphone la connaît, coches en attente comprises. */
const knownSheet = (now: Date) => {
    const cached = sheetStore.loadCachedSheet();
    if (!cached) return null;
    const sheet = cached.sheet.date === dayKey(now) ? cached.sheet : sheetForNewDay(cached.sheet, now);
    return applyPending(sheet, sheetStore.loadQueue());
};

export const PushProvider = ({ children }: { children: ReactNode }) => {
    const router = useRouter();
    const { user } = useAuth();
    const engine = useSheetEngine();
    const [saved, setSaved] = useState<Saved>(readSaved);
    const [permission, setPermission] = useState<Permission | null>(null);
    const [unsent, setUnsent] = useState(false);
    const [refused, setRefused] = useState(false);
    /** Relectures du calendrier gardé ici, et modifications faites dans l'application. */
    const [calendarVersion, setCalendarVersion] = useState(0);
    const [calendarEdits, setCalendarEdits] = useState(0);
    const alone = !canReceivePush();
    const lastPlan = useRef<string | null>(null);
    const work = useRef<Promise<unknown>>(Promise.resolve());

    const keep = useCallback((next: Saved) => {
        setSaved(next);
        localStore().setItem(KEY, JSON.stringify(next));
    }, []);

    /** Un seul changement à la fois : deux programmations mêlées laisseraient des doublons. */
    const plan = useCallback((choices: Saved | null, family?: number | null) => {
        const now = new Date();
        const sheet = choices?.on ? knownSheet(now) : null;
        const reminders = sheet && choices ? planPhoneReminders(sheet, choices, now, readCalendar(family)) : [];
        const signature = JSON.stringify(reminders);
        if (signature === lastPlan.current) return;
        lastPlan.current = signature;
        work.current = work.current
            .then(() => (reminders.length > 0 ? scheduleReminders(reminders) : cancelReminders()))
            .then(() => setRefused(false))
            // La signature oubliée, la prochaine lecture de la feuille réessaie.
            .catch(() => {
                lastPlan.current = null;
                setRefused(true);
            });
    }, []);

    const userId = user?.id;
    const familyId = user?.family_id;
    const active = saved.on === true && permission === "granted" && userId !== undefined;

    useEffect(() => {
        const read = () => {
            if (AppState.currentState !== "background") readPermission().then(setPermission).catch(() => undefined);
        };
        read();
        const subscription = AppState.addEventListener("change", read);
        return () => subscription.remove();
    }, []);

    useEffect(() => {
        if (!active || alone) return undefined;
        const tell = () => {
            pushAddress()
                .then((address) => pushService.saveDevice({ ...address, meals: saved.meals, reminders: saved.reminders }))
                .then(() => setUnsent(false))
                // Sans réseau : retenté au prochain retour dans l'application.
                .catch(() => setUnsent(true));
        };
        tell();
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") tell();
        });
        return () => subscription.remove();
    }, [active, alone, saved, familyId]);

    useEffect(() => {
        if (!active || !alone) {
            // Déconnexion, refus, ou serveur qui prend le relais : plus rien de programmé ici.
            if (permission !== null) plan(null);
            return undefined;
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        const soon = () => {
            clearTimeout(timer);
            timer = setTimeout(() => plan(saved, familyId), SETTLE_MS);
        };
        soon();
        const stop = engine.subscribe(soon);
        return () => {
            clearTimeout(timer);
            stop();
        };
    }, [active, alone, permission, saved, familyId, engine, plan, calendarVersion]);

    useEffect(() => {
        if (userId === undefined) localStore().removeItem(CALENDAR_KEY);
        if (!active || !alone) return undefined;
        let current = true;
        const read = () => {
            const today = dayKey(new Date());
            calendarService
                .between(today, addDays(today, CALENDAR_DAYS))
                .then((entries) => {
                    if (!current) return;
                    localStore().setItem(CALENDAR_KEY, JSON.stringify({ familyId, entries } satisfies SavedCalendar));
                    setCalendarVersion((version) => version + 1);
                })
                // Sans réseau, le dernier calendrier lu sert encore.
                .catch(() => undefined);
        };
        read();
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") read();
        });
        return () => {
            current = false;
            subscription.remove();
        };
    }, [active, alone, userId, familyId, calendarEdits]);

    const calendarChanged = useCallback(() => setCalendarEdits((count) => count + 1), []);

    const { url, clear } = useTouchedReminder();
    useEffect(() => {
        if (typeof url !== "string" || userId === undefined) return;
        clear();
        if (SCREENS.includes(url)) router.navigate(url);
    }, [url, clear, userId, router]);

    const value = useMemo<PushValue>(
        () => ({
            ...saved,
            permission,
            alone,
            unsent,
            refused,
            turnOn: async (choices = {}) => {
                const answer = await askPermission();
                setPermission(answer);
                keep({ ...saved, ...choices, on: answer === "granted" });
                return answer;
            },
            turnOff: async () => {
                if (!alone) await pushService.removeDevice((await pushAddress()).token);
                keep({ ...saved, on: false });
            },
            choose: (choices) => keep({ ...saved, ...choices }),
            decline: () => keep({ ...saved, on: false }),
            calendarChanged,
        }),
        [saved, permission, alone, unsent, refused, keep, calendarChanged],
    );

    return <PushContext.Provider value={value}>{children}</PushContext.Provider>;
};

export const usePush = (): PushValue => {
    const value = useContext(PushContext);
    if (!value) throw new Error("usePush doit être utilisé dans PushProvider");
    return value;
};
