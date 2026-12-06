import type { CareItem, Treatment } from "../types/care";
import type {
    Food,
    LeftoverReminder,
    MealSlot,
    Sheet,
    SheetLine,
} from "../types/sheet";
import type { StockEstimate } from "../services/ComfortService";
import {
    type FoodNeed,
    needsFor,
    type OpeningPlan,
    planOpening,
} from "./boxes";
import {
    defaultSlotOf,
    MEAL_SLOTS,
    slotProgressOf,
    slotsOf,
    sortLines,
} from "./sheet";

export interface Progress {
    done: number;
    total: number;
}

export interface UncheckedLine {
    id: string;
    label: string;
}

export interface Unfinished {
    key: string;
    label: string;
    food_type: string;
    food_key: string;
    slot: MealSlot;
    reminder: LeftoverReminder | null;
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

export const currentSlotOf = (sheet: Sheet): MealSlot =>
    defaultSlotOf(sheet.current_slot, slotsOf(sheet.lines));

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

export const notTakenCare = (sheet: Sheet): CareItem[] =>
    MEAL_SLOTS.flatMap((slot) => sheet.care?.[slot] ?? []).filter(
        (item) => item.not_taken,
    );

const reminderFor = (
    reminders: LeftoverReminder[],
    names: string[],
): LeftoverReminder | null =>
    reminders.find(
        (reminder) =>
            !reminder.is_done &&
            reminder.pet_names.some((name) => names.includes(name)),
    ) ?? null;

export const unfinishedMeals = (sheet: Sheet): Unfinished[] => {
    const reminders = sheet.leftover_reminders ?? [];
    return sortLines(
        sheet.lines.filter((line) => line.is_active),
        "manual",
    ).flatMap((line) =>
        line.meals
            .map((meal) => ({
                meal,
                names: (meal.pets ?? [])
                    .filter((pet) => pet.unfinished)
                    .map((pet) => pet.name),
            }))
            .filter(({ names }) => names.length > 0)
            .map(({ meal, names }) => ({
                key: `${line.id}-${meal.slot}`,
                label:
                    names.length === line.pet_ids.length
                        ? line.label
                        : names.join(" & "),
                food_type: line.food_type,
                food_key: line.food_key,
                slot: meal.slot,
                reminder: reminderFor(reminders, names),
            })),
    );
};

export const takeOutFor = (
    lines: SheetLine[],
    slot: MealSlot,
    foods: Food[],
    stock: StockEstimate[],
): TakeOut[] =>
    needsFor(lines, [slot]).map((need) => {
        const food = foods.find((item) => item.key === need.food_key);
        const estimate = stock.find((item) => item.key === need.key);
        const sizes = food?.packages?.sizes ?? [];
        const plan =
            need.unit === "g" && sizes.length > 0
                ? planOpening(
                      need.quantity,
                      estimate?.opened?.quantity ?? 0,
                      sizes,
                  )
                : null;
        return {
            need,
            plan,
            container: food?.packages?.label ?? null,
            daysLeft: estimate?.days_left ?? null,
        };
    });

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
