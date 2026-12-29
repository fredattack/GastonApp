import type { CalendarDraft, CalendarEntry, CalendarScope, Recurrence } from "../types/calendar";
import { clockOf } from "./reminders";

/** Ce qu'on peut noter au calendrier. Repas et médicaments ont leur propre écran. */
export const EVENT_KINDS: { value: string; label: string }[] = [
    { value: "appointment", label: "Rendez-vous" },
    { value: "vaccination", label: "Vaccin" },
    { value: "deworming", label: "Vermifuge" },
    { value: "medical", label: "Soin" },
    { value: "grooming", label: "Toilettage" },
    { value: "walk", label: "Promenade" },
    { value: "training", label: "Éducation" },
    { value: "boarding", label: "Pension" },
    { value: "reminder", label: "Rappel" },
    { value: "other", label: "Autre" },
];

const OTHER_LABELS: Record<string, string> = { feeding: "Repas", medication: "Médicament", behavior: "Comportement" };

export const kindLabel = (type: string): string => EVENT_KINDS.find((kind) => kind.value === type)?.label ?? OTHER_LABELS[type] ?? "Autre";

export const REPEATS: { type: Recurrence["frequency_type"]; frequency: number }[] = [
    { type: "daily", frequency: 1 },
    { type: "weekly", frequency: 1 },
    { type: "weekly", frequency: 2 },
    { type: "monthly", frequency: 1 },
    { type: "monthly", frequency: 3 },
    { type: "monthly", frequency: 6 },
    { type: "monthly", frequency: 12 },
];

const UNITS = {
    daily: { one: "Chaque jour", many: (count: number) => `Tous les ${count} jours` },
    weekly: { one: "Chaque semaine", many: (count: number) => `Toutes les ${count} semaines` },
    monthly: { one: "Chaque mois", many: (count: number) => `Tous les ${count} mois` },
};

export const repeatText = ({ frequency_type: type, frequency }: Pick<Recurrence, "frequency_type" | "frequency">): string => {
    if (type === "monthly" && frequency === 12) return "Chaque année";
    const unit = UNITS[type] ?? UNITS.daily;
    return frequency > 1 ? unit.many(frequency) : unit.one;
};

const utc = (day: string): Date => new Date(`${day}T12:00:00Z`);

export const addDays = (day: string, count: number): string => {
    const date = utc(day);
    date.setUTCDate(date.getUTCDate() + count);
    return date.toISOString().slice(0, 10);
};

/** « 2026-12 » et un décalage en mois. */
export const addMonths = (month: string, count: number): string => {
    const date = utc(`${month}-01`);
    date.setUTCMonth(date.getUTCMonth() + count);
    return date.toISOString().slice(0, 7);
};

export const monthTitle = (month: string): string =>
    new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: "UTC" }).format(utc(`${month}-01`));

/** Les semaines entières qui couvrent un mois, du lundi au dimanche. */
export const monthWeeks = (month: string): string[][] => {
    const first = `${month}-01`;
    const start = addDays(first, -((utc(first).getUTCDay() + 6) % 7));
    const weeks: string[][] = [];
    for (let monday = start; monday.slice(0, 7) <= month; monday = addDays(monday, 7)) {
        weeks.push(Array.from({ length: 7 }, (_, index) => addDays(monday, index)));
    }
    return weeks;
};

export const dayOfEvent = (entry: Pick<CalendarEntry, "start_date">): string => entry.start_date.slice(0, 10);

const lastDayOf = (entry: CalendarEntry): string => (entry.end_date ?? entry.start_date).slice(0, 10);

/** Un séjour en pension se voit chacun de ses jours. */
export const eventsOn = (entries: CalendarEntry[], day: string): CalendarEntry[] =>
    entries
        .filter((entry) => dayOfEvent(entry) <= day && lastDayOf(entry) >= day)
        .sort((a, b) => Number(b.is_full_day) - Number(a.is_full_day) || a.start_date.localeCompare(b.start_date));

export const entryKey = (entry: CalendarEntry): string => `${entry.id ?? `serie-${entry.master_id}`}-${entry.start_date}`;

/** Une date calculée d'une série, et non un événement à part. */
export const isInSeries = (entry: CalendarEntry): boolean => entry.master_id !== null && entry.id === null;

export interface EventForm {
    title: string;
    type: string;
    petIds: number[];
    /** AAAA-MM-JJ, ou null tant que la date tapée n'est pas complète. */
    day: string | null;
    clock: string;
    fullDay: boolean;
    /** Dernier jour d'un événement qui dure ; vide pour un seul jour. */
    endDay: string | null;
    recurrence: Recurrence | null;
    /** Dernier jour de la répétition ; vide si elle continue. */
    until: string | null;
    notes: string;
    /** Durée d'un événement existant, gardée quand on change son heure. */
    minutes: number;
}

export const emptyEventForm = (day: string, petIds: number[]): EventForm => ({
    title: "", type: "appointment", petIds, day, clock: "", fullDay: false, endDay: "", recurrence: null, until: "", notes: "", minutes: 0,
});

export const eventFormOf = (entry: CalendarEntry, scope: CalendarScope): EventForm => {
    const series = scope === "series" ? entry.series_start : null;
    const minutes = entry.end_date ? Math.round((Date.parse(entry.end_date) - Date.parse(entry.start_date)) / 60_000) : 0;
    const repeats = scope === "single" && isInSeries(entry) ? null : ((entry.is_recurring && entry.recurrence) || null);
    const day = (series ?? entry.start_date).slice(0, 10);
    const lasts = entry.is_full_day && lastDayOf(entry) > dayOfEvent(entry);
    return {
        title: entry.title,
        type: entry.type,
        petIds: entry.petId ?? [],
        day,
        clock: entry.is_full_day ? "" : clockOf(entry.start_date),
        fullDay: entry.is_full_day,
        endDay: lasts ? addDays(day, Math.round((utc(lastDayOf(entry)).getTime() - utc(dayOfEvent(entry)).getTime()) / 86_400_000)) : "",
        recurrence: repeats,
        until: repeats?.end_date?.slice(0, 10) ?? "",
        notes: entry.notes ?? "",
        minutes: entry.is_full_day ? 0 : minutes,
    };
};

/** Le serveur refuse un nouvel événement dans le passé ; `today` est absent pour une modification. */
export const eventFormError = (form: EventForm, today?: string): string | null => {
    if (form.title.trim() === "") return "Donnez un nom, par exemple « Vaccin annuel ».";
    if (form.petIds.length === 0) return "Choisissez au moins un animal.";
    if (!form.day) return "Écrivez la date en entier, par exemple 05/12/2026.";
    if (today && form.day < today) return "Choisissez aujourd'hui ou un jour à venir.";
    if (!form.fullDay && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.clock)) return "Écrivez l'heure avec quatre chiffres, par exemple 14:30, ou choisissez « Toute la journée ».";
    if (form.fullDay && (form.endDay === null || (form.endDay !== "" && form.endDay < form.day))) return "Le dernier jour doit être une date complète, après le premier.";
    if (form.recurrence && (form.until === null || (form.until !== "" && form.until < form.day))) return "La fin de la répétition doit être une date complète, après le premier jour.";
    return null;
};

const plusMinutes = (local: string, minutes: number): string =>
    new Date(Date.parse(`${local.replace(" ", "T")}Z`) + minutes * 60_000).toISOString().slice(0, 19).replace("T", " ");

/** Les heures partent sans fuseau : le serveur les lit à l'heure de la maison. */
export const eventDraftOf = (form: EventForm): CalendarDraft => {
    const start = `${form.day} ${form.fullDay ? "00:00" : form.clock}:00`;
    const fullDayEnd = form.endDay && form.day && form.endDay > form.day ? `${form.endDay} 23:59:00` : null;
    const timedEnd = form.minutes > 0 ? plusMinutes(start, form.minutes) : null;
    return {
        title: form.title.trim(),
        type: form.type,
        petId: form.petIds,
        start_date: start,
        end_date: form.fullDay ? fullDayEnd : timedEnd,
        is_full_day: form.fullDay,
        is_recurring: form.recurrence !== null,
        notes: form.notes.trim() || null,
        recurrence: form.recurrence && {
            frequency_type: form.recurrence.frequency_type,
            frequency: form.recurrence.frequency,
            days: form.recurrence.days ?? null,
            occurrences: form.recurrence.occurrences ?? null,
            end_date: form.until || null,
        },
    };
};
