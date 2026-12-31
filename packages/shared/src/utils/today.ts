import type { CareItem, Treatment } from "../types/care";
import type {
    Container,
    MealSlot,
    Sheet,
    SheetLine,
} from "../types/sheet";
import type { StockEstimate } from "../api/comfort";
import type { HealthAppointment } from "../types/health";
import { describeContainers, type FoodNeed, formatSize, type OpeningPlan, type OpeningRow } from "./boxes";
import {
    defaultSlotOf,
    formatGrams,
    MEAL_SLOTS,
    slotProgressOf,
    slotsOf,
    sortLines,
} from "./sheet";
import { type MissedCare, missedCare, type UnfinishedMeal, unfinishedMeals } from "./health";

export interface Progress {
    done: number;
    total: number;
}

export interface UncheckedLine {
    id: string;
    label: string;
}

export interface TakeOut {
    need: FoodNeed;
    plan: OpeningPlan | null;
    container: string | null;
    daysLeft: number | null;
}

export interface WeekItem {
    key: string;
    date: string;
    title: string;
    kind: "event" | "treatment";
    to: string;
}

export interface CalendarEvent {
    id: string | number;
    title: string;
    type: string;
    start_date: string;
    is_done: boolean;
    petId?: number[] | null;
}

export const careProgress = (items: CareItem[]): Progress => ({
    total: items.length,
    done: items.filter((item) => item.done && !item.not_taken).length,
});

export const dayProgress = (
    sheet: Sheet,
): { meals: Progress; care: Progress } => {
    const slots = slotsOf(sheet.lines);
    const meals = slots
        .map((slot) => slotProgressOf(sheet.lines, slot))
        .reduce(
            (sum, item) => ({
                done: sum.done + item.done,
                total: sum.total + item.total,
            }),
            {
                done: 0,
                total: 0,
            },
        );
    const care = careProgress(
        MEAL_SLOTS.flatMap((slot) => sheet.care?.[slot] ?? []),
    );
    return { meals, care };
};

export const currentSlotOf = (sheet: Sheet): MealSlot => {
    const slots = slotsOf(sheet.lines);
    return slots.length > 0 ? defaultSlotOf(sheet.current_slot, slots) : sheet.current_slot;
};

export const nextSlotOf = (
    sheet: Sheet,
): { slot: MealSlot; tomorrow: boolean } | null => {
    const slots = slotsOf(sheet.lines);
    if (slots.length === 0) return null;
    const current = currentSlotOf(sheet);
    const later = slots.find(
        (slot) => MEAL_SLOTS.indexOf(slot) > MEAL_SLOTS.indexOf(current),
    );
    return later
        ? { slot: later, tomorrow: false }
        : { slot: slots[0], tomorrow: true };
};

export const uncheckedLines = (
    lines: SheetLine[],
    slot: MealSlot,
): UncheckedLine[] =>
    sortLines(
        lines.filter((line) => line.is_active),
        "manual",
    )
        .filter((line) =>
            line.meals.some(
                (meal) => meal.slot === slot && !meal.check_with && !meal.check,
            ),
        )
        .map((line) => ({ id: line.id, label: line.label }));

/** Les soins du moment que personne n'a encore donnés, même à une heure sans repas. */
export const pendingCare = (sheet: Sheet, slot: MealSlot): CareItem[] =>
    MEAL_SLOTS.filter((item) => item === slot || item === sheet.current_slot)
        .flatMap((item) => sheet.care?.[item] ?? [])
        .filter((item) => !item.done && !item.not_taken);

/** « 2 soins à donner · Rex (Sirop), Mina (Oméga) » */
export const pendingCareText = (items: CareItem[]): string =>
    `${items.length} soin${items.length > 1 ? "s" : ""} à donner · ${namesPreview(items.map((item) => `${item.pet_name} (${item.medication})`))}`;

/** « 11 repas du matin à donner · Nala, Oscar, Praline… » */
export const mealsToGiveText = (slot: MealSlot, labels: string[]): string => `${labels.length} repas ${OF_SLOT[slot]} à donner · ${namesPreview(labels)}`;

export const takeOutFor = (
    rows: OpeningRow[],
    stock: StockEstimate[],
): TakeOut[] =>
    rows.map((row) => ({
        need: {
            key: row.key,
            food_key: row.food_key,
            food_type: row.food_type,
            unit: row.unit,
            quantity: row.quantity,
        },
        plan: row.unit === "g" && (row.packages?.sizes.length ?? 0) > 0 ? row.plan : null,
        container: row.packages?.label ?? null,
        daysLeft: stock.find((item) => item.key === row.key)?.days_left ?? null,
    }));

const addDays = (day: string, count: number): string => {
    const date = new Date(`${day}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + count);
    return date.toISOString().slice(0, 10);
};

const joinNames = (names: string[]): string =>
    names.length <= 1
        ? (names[0] ?? "")
        : `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]}`;

const startsWithVowel = (word: string): boolean =>
    /^[aeiouyhàâéèêëîïôûù]/i.test(word);

export const weekAhead = (
    today: string,
    events: CalendarEvent[],
    treatments: Treatment[],
    days = 7,
): WeekItem[] => {
    const last = addDays(today, days);
    const fromEvents: WeekItem[] = events
        .filter((event) => !event.is_done)
        .map((event) => ({ event, day: event.start_date.slice(0, 10) }))
        .filter(({ day }) => day >= today && day <= last)
        .map(({ event, day }) => ({
            key: `event-${event.id}-${day}`,
            date: day,
            title: event.title,
            kind: "event" as const,
            to: "/calendar",
        }));

    const ending = new Map<string, Treatment[]>();
    treatments
        .filter(
            (treatment) =>
                treatment.is_active && !treatment.is_over && treatment.ends_on,
        )
        .filter(
            (treatment) =>
                (treatment.ends_on as string) >= today &&
                (treatment.ends_on as string) <= last,
        )
        .forEach((treatment) => {
            const key = `${treatment.ends_on}|${treatment.medication}`;
            ending.set(key, [...(ending.get(key) ?? []), treatment]);
        });
    const fromTreatments: WeekItem[] = [...ending.entries()].map(
        ([key, group]) => {
            const medication = group[0].medication;
            const article = startsWithVowel(medication) ? "de l'" : "du ";
            return {
                key: `treatment-${key}`,
                date: group[0].ends_on as string,
                title: `Fin ${article}${medication} de ${joinNames(group.map((treatment) => treatment.pet_name))}`,
                kind: "treatment" as const,
                to: `/content/pets/${group[0].pet_id}?onglet=soins`,
            };
        },
    );

    return [...fromEvents, ...fromTreatments].sort(
        (a, b) =>
            a.date.localeCompare(b.date) || a.title.localeCompare(b.title),
    );
};

export interface TodayData {
    sheet: Sheet;
    yesterday: Sheet | null;
    stock: StockEstimate[];
    opening: OpeningRow[];
    treatments: Treatment[];
    appointments: HealthAppointment[];
}

export interface TodayView {
    slot: MealSlot;
    next: { slot: MealSlot; tomorrow: boolean } | null;
    meals: Progress;
    care: Progress;
    /** Le repas suivant, s'il est encore aujourd'hui. */
    nextMeals: Progress | null;
    unchecked: UncheckedLine[];
    pendingCare: CareItem[];
    notTaken: MissedCare[];
    unfinished: UnfinishedMeal[];
    overdue: HealthAppointment[];
    takeOut: TakeOut[];
    week: WeekItem[];
    yesterday: { meals: Progress; care: Progress } | null;
    hasMeals: boolean;
    /** Ni menu, ni soin, ni rendez-vous : la page invite à commencer. */
    isEmpty: boolean;
    /** Quelque chose attend quelqu'un maintenant. */
    todo: boolean;
}

/** Tout ce que la page « Aujourd'hui » affiche, calculé une seule fois pour le web et le mobile. */
export const todayView = (data: TodayData): TodayView => {
    const { sheet } = data;
    const slot = currentSlotOf(sheet);
    const next = nextSlotOf(sheet);
    const unchecked = uncheckedLines(sheet.lines, slot);
    const care = pendingCare(sheet, slot);
    const notTaken = missedCare(sheet);
    const unfinished = unfinishedMeals(sheet);
    const overdue = data.appointments.filter((appointment) => appointment.is_overdue);
    const upcoming = data.appointments
        .filter((appointment) => !appointment.is_overdue)
        .map((appointment) => ({
            id: appointment.id ?? appointment.title,
            title: appointment.title,
            type: appointment.type,
            start_date: appointment.start_date,
            is_done: false,
        }));
    const hasMeals = sheet.lines.some((line) => line.is_active);
    const hasCare = MEAL_SLOTS.some((item) => (sheet.care?.[item] ?? []).length > 0);
    const week = weekAhead(sheet.date, upcoming, data.treatments);
    return {
        slot,
        next,
        meals: slotProgressOf(sheet.lines, slot),
        care: careProgress(sheet.care?.[slot] ?? []),
        nextMeals: next && !next.tomorrow ? slotProgressOf(sheet.lines, next.slot) : null,
        unchecked,
        pendingCare: care,
        notTaken,
        unfinished,
        overdue,
        takeOut: next ? takeOutFor(data.opening, data.stock) : [],
        week,
        yesterday: data.yesterday ? dayProgress(data.yesterday) : null,
        hasMeals,
        isEmpty: !hasMeals && !hasCare && overdue.length + unfinished.length + week.length === 0,
        todo: unchecked.length + care.length + notTaken.length + unfinished.length + overdue.length > 0,
    };
};

export const OF_SLOT: Record<MealSlot, string> = { morning: "du matin", noon: "de midi", evening: "du soir" };
export const FOR_SLOT: Record<MealSlot, string> = { morning: "le matin", noon: "midi", evening: "le soir" };

/** « demain matin », « midi », « le soir ». */
export const nextSlotText = (next: { slot: MealSlot; tomorrow: boolean }): string =>
    next.tomorrow ? `demain ${FOR_SLOT[next.slot].replace(/^le /, "")}` : FOR_SLOT[next.slot];

/** « Rex, Mina, Pablo… » */
export const namesPreview = (labels: string[], shown = 3): string =>
    labels.length <= shown ? labels.join(", ") : `${labels.slice(0, shown).join(", ")}…`;

/** Quoi prendre dans la réserve pour un aliment, et ce qu'il en restera. */
export const takeOutText = ({ need, plan, container, daysLeft }: TakeOut): { what: string; after: string | null } => {
    const quantity = need.unit === "g" ? formatGrams(need.quantity) : `${need.quantity}\u00a0${need.unit}`;
    const boxed = plan && container ? { plan, container: container as Container } : null;
    const what = !boxed
        ? `${quantity} à prendre`
        : boxed.plan.count > 0
          ? `Sortir ${describeContainers(boxed.plan, boxed.container)}`
          : `Ce qui est ouvert suffit (${formatSize(need.quantity)})`;
    const after = [
        boxed ? `restera ${formatGrams(boxed.plan.leftover)}` : null,
        daysLeft !== null ? `réserve : ${daysLeft} jour${daysLeft > 1 ? "s" : ""}` : null,
    ].filter((part) => part !== null);
    return { what, after: after.length > 0 ? after.join(" · ") : null };
};
