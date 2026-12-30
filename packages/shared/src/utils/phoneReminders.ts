import type { PushChoices } from "../api/push";
import type { CalendarEntry } from "../types/calendar";
import type { MealSlot, Sheet } from "../types/sheet";
import { atClock as atHouseClock, clockOf } from "./reminders";
import { MEAL_SLOTS, sheetForNewDay } from "./sheet";
import { namesPreview, OF_SLOT, uncheckedLines } from "./today";

/** Les mêmes que celles du serveur (MealTimes), pour un foyer qui n'a rien choisi. */
export const DEFAULT_MEAL_TIMES: Record<MealSlot, string> = { morning: "09:30", noon: "13:30", evening: "20:00" };

export interface PhoneReminder {
    id: string;
    at: Date;
    title: string;
    body: string;
    /** Écran ouvert quand on touche la notification. */
    url: string;
}

const atClock = (day: Date, clock: string): Date => {
    const [hours, minutes] = clock.split(":").map(Number);
    const at = new Date(day);
    at.setHours(hours, minutes, 0, 0);
    return at;
};

const sentence = (text: string): string => (text.endsWith("…") ? text : `${text}.`);

const mealReminder = (sheet: Sheet, slot: MealSlot, at: Date): PhoneReminder | null => {
    const meals = uncheckedLines(sheet.lines, slot).map((line) => line.label);
    const care = (sheet.care?.[slot] ?? []).filter((item) => !item.done).map((item) => `${item.pet_name} (${item.medication})`);
    if (meals.length === 0 && care.length === 0) return null;
    const body = [
        meals.length > 0 ? sentence(`Pas encore coché : ${namesPreview(meals)}`) : null,
        care.length > 0 ? sentence(`Soins à donner : ${namesPreview(care)}`) : null,
    ].filter(Boolean);
    return {
        id: `repas:${sheet.date}:${slot}`,
        at,
        title: `${meals.length > 0 ? "Repas" : "Soins"} ${OF_SLOT[slot]}`,
        body: body.join(" "),
        url: meals.length > 0 ? "/repas" : "/sante",
    };
};

/** Les mêmes règles que le serveur (PushReminderService). */
const NOTICE_MS = 60 * 60_000;
const FULL_DAY_AT = "08:00";
/** iOS ne garde que 64 notifications programmées par application. */
const MAX_PLANNED = 60;

/** Un rappel sonne à son heure, un rendez-vous une heure avant, une journée entière le matin. */
const eventReminder = (entry: CalendarEntry, sheet: Sheet): PhoneReminder => {
    const isReminder = entry.type === "reminder";
    const start = new Date(entry.start_date);
    const timed = isReminder ? start : new Date(start.getTime() - NOTICE_MS);
    const names = sheet.pets.filter((pet) => entry.petId?.includes(pet.id)).map((pet) => pet.name);
    const when = entry.is_full_day ? "Aujourd'hui" : `À ${clockOf(entry.start_date)}`;
    return {
        id: `rappel:${entry.id ?? `${entry.master_id}:${entry.start_date.slice(0, 10)}`}`,
        at: entry.is_full_day ? new Date(atHouseClock(entry.start_date, FULL_DAY_AT)) : timed,
        title: isReminder ? "Rappel" : when,
        body: isReminder || names.length === 0 ? entry.title : `${entry.title} : ${namesPreview(names)}`,
        url: "/calendrier",
    };
};

/**
 * Les rappels que le téléphone programme lui-même quand le serveur ne peut pas lui écrire.
 * Il ne sait que ce qu'il a lu : pour les repas, on s'arrête au lendemain pour ne pas insister à tort.
 */
export const planPhoneReminders = (sheet: Sheet, choices: PushChoices, now: Date, entries: CalendarEntry[] = []): PhoneReminder[] => {
    const times = { ...DEFAULT_MEAL_TIMES, ...sheet.meal_times };
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const days = [
        { sheet, day: now },
        { sheet: sheetForNewDay(sheet, tomorrow), day: tomorrow },
    ];
    const meals = choices.meals
        ? days.flatMap((entry) => MEAL_SLOTS.map((slot) => mealReminder(entry.sheet, slot, atClock(entry.day, times[slot]))))
        : [];
    const reminders = choices.reminders
        ? (sheet.leftover_reminders ?? [])
              .filter((reminder) => !reminder.is_done)
              .map((reminder) => ({ id: `rappel:${reminder.id}`, at: new Date(reminder.at), title: "Rappel", body: reminder.title, url: "/" }))
        : [];
    // La feuille est relue plus souvent que le calendrier : c'est elle qui sait si un rappel est fait.
    const onSheet = new Set((sheet.leftover_reminders ?? []).map((reminder) => reminder.id));
    const events = choices.reminders
        ? entries.filter((entry) => !entry.is_done && entry.type !== "feeding" && !(entry.id && onSheet.has(entry.id))).map((entry) => eventReminder(entry, sheet))
        : [];
    return [...meals, ...reminders, ...events]
        .filter((reminder): reminder is PhoneReminder => reminder !== null && reminder.at > now)
        .sort((a, b) => a.at.getTime() - b.at.getTime())
        .slice(0, MAX_PLANNED);
};

/** « 1930 » devient « 19:30 » au fil de la frappe. */
export const typeClock = (text: string): string => {
    const digits = text.replace(/\D/g, "").slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
};

export const mealTimesError = (times: Record<MealSlot, string>): string | null => {
    if (MEAL_SLOTS.some((slot) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(times[slot]))) return "Écrivez chaque heure avec quatre chiffres, par exemple 08:30.";
    if (times.noon <= times.morning) return "L'heure de midi vient après celle du matin.";
    if (times.evening <= times.noon) return "L'heure du soir vient après celle de midi.";
    return null;
};
