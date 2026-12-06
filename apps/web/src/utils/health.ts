import type { CareItem } from "../types/care";
import type { HealthWeight } from "../types/health";
import type { LeftoverReminder, MealSlot, Sheet } from "../types/sheet";
import { MEAL_SLOTS, SLOT_LABELS } from "./sheet";
import { clockOf } from "../services/LeftoverService";

export interface UnfinishedMeal {
    key: string;
    slot: MealSlot;
    pet_names: string[];
    food: string;
    reminder: LeftoverReminder | null;
}

export interface MissedCare {
    item: CareItem;
    reminder: LeftoverReminder | null;
}

const openReminders = (sheet: Sheet): LeftoverReminder[] =>
    (sheet.leftover_reminders ?? []).filter((reminder) => !reminder.is_done);

const reminderFor = (
    reminders: LeftoverReminder[],
    petNames: string[],
    prefix: string,
): LeftoverReminder | null =>
    reminders.find(
        (reminder) =>
            reminder.title.startsWith(prefix) && petNames.some((name) => reminder.pet_names.includes(name)),
    ) ?? null;

export const careSlots = (sheet: Sheet): MealSlot[] =>
    MEAL_SLOTS.filter((slot) => (sheet.care?.[slot] ?? []).length > 0);

export const careCount = (sheet: Sheet): { given: number; missed: number; total: number } => {
    const items = MEAL_SLOTS.flatMap((slot) => sheet.care?.[slot] ?? []);
    return {
        given: items.filter((item) => item.done && !item.not_taken).length,
        missed: items.filter((item) => item.not_taken).length,
        total: items.length,
    };
};

export const missedCare = (sheet: Sheet): MissedCare[] => {
    const reminders = openReminders(sheet);
    return MEAL_SLOTS.flatMap((slot) => sheet.care?.[slot] ?? [])
        .filter((item) => item.not_taken)
        .map((item) => ({ item, reminder: reminderFor(reminders, [item.pet_name], "Redonner") }));
};

export const unfinishedMeals = (sheet: Sheet): UnfinishedMeal[] => {
    const reminders = openReminders(sheet);
    return sheet.lines.flatMap((line) =>
        line.meals.flatMap((meal) => {
            const names = (meal.pets ?? []).filter((pet) => pet.unfinished).map((pet) => pet.name);
            if (names.length === 0) return [];
            return [
                {
                    key: `${line.id}-${meal.slot}`,
                    slot: meal.slot,
                    pet_names: names,
                    food: line.food_type,
                    reminder: reminderFor(reminders, names, "Donner le reste"),
                },
            ];
        }),
    );
};

export const namesText = (names: string[]): string =>
    names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;

export const missedCareText = ({ item, reminder }: MissedCare): string => {
    const moment = (SLOT_LABELS[item.meal_slot] ?? item.meal_slot).toLowerCase();
    const base = `${item.pet_name} n'a pas pris ${item.medication} au repas du ${moment}`;
    return reminder ? `${base} · rappel à ${clockOf(reminder.at)}` : base;
};

const formatKilos = (value: number): string =>
    new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 2 }).format(value);

export const weightText = (weight: HealthWeight): string => `${formatKilos(weight.value)} ${weight.unit}`;

export const weightChangeText = (weight: HealthWeight): string | null => {
    if (weight.previous_value === null) return null;
    const change = Math.round((weight.value - weight.previous_value) * 100) / 100;
    if (change === 0) return "stable";
    const sign = change > 0 ? "+" : "−";
    return `${sign}${formatKilos(Math.abs(change))} ${weight.unit}`;
};

export const daysLeft = (endsOn: string, today: string): number => {
    const day = 24 * 3600 * 1000;
    return Math.round((Date.parse(`${endsOn}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / day);
};
