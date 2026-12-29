import type { MealSlot, Sheet, SheetLine } from "@gastonapp/shared/types/sheet";
import { computeTotals, dayKey, DEFAULT_SETTINGS } from "@gastonapp/shared/utils/sheet";

export const user = { id: 1, name: "Jean", email: "jean@example.com", family_id: 1, family_role: "master" };

export const line = (id: number, name: string, food: string, grams: number, slots: MealSlot[] = ["morning", "evening"]): SheetLine => ({
    id: `${id}:${food}:a`,
    label: name,
    pet_ids: [id],
    food_type: food,
    food_key: food.toLowerCase(),
    unit: "g",
    note: null,
    position: id,
    is_active: true,
    meals_per_day: slots.length,
    quantity_per_meal: grams,
    quantity_per_pet: null,
    daily_quantity: grams * slots.length,
    schedule_ids: slots.map((_, index) => id * 10 + index),
    meals: slots.map((slot, index) => ({
        slot,
        label: slot === "morning" ? "Matin" : "Soir",
        quantity: grams,
        schedule_ids: [id * 10 + index],
        total: 1,
        done: 0,
        check: null,
        pets: [{ pet_id: id, name, schedule_id: id * 10 + index, done: false, unfinished: false, log_id: null }],
    })),
});

export const today = dayKey(new Date());

export const makeSheet = (patch: Partial<Sheet> = {}): Sheet => {
    const lines = patch.lines ?? [line(1, "Rex", "Croquettes", 200), line(2, "Mina", "Patee", 80)];
    return {
        date: today,
        is_today: true,
        current_slot: "morning",
        generated_at: new Date().toISOString(),
        family: { id: 1, name: "Chez nous" },
        lines,
        totals: computeTotals(lines),
        last_change: null,
        pets: [],
        settings: DEFAULT_SETTINGS,
        ...patch,
    };
};
