import type { FoodType, Sheet, SheetLine } from "../../types/sheet";
import { computeTotals, DEFAULT_SETTINGS, mealsFor } from "../../utils/sheet";

export const makeLine = (
    id: number,
    label: string,
    meals: number,
    grams: number,
    type: FoodType,
    extra: Partial<SheetLine> = {},
): SheetLine => ({
    id,
    label,
    meals_per_day: meals,
    quantity_per_meal: grams,
    daily_quantity: meals * grams,
    food_type: type,
    note: null,
    position: id,
    is_active: true,
    pet_ids: [],
    updated_at: "2026-11-28T12:00:00+01:00",
    updated_by: "Camille",
    previous_quantity: null,
    meals: mealsFor(meals),
    ...extra,
});

/** Les sept lignes de la feuille papier. */
export const paperLines = (): SheetLine[] => [
    makeLine(1, "Pepper & Salt", 2, 50, "dur"),
    makeLine(2, "Marley", 2, 220, "mou"),
    makeLine(3, "Pablo", 2, 400, "dur"),
    makeLine(4, "Lewis", 1, 160, "mou"),
    makeLine(5, "Athos", 1, 200, "dur"),
    makeLine(6, "8 chats", 1, 50, "dur"),
    makeLine(7, "2 chats", 2, 15, "dur"),
];

export const makeSheet = (lines: SheetLine[] = paperLines()): Sheet => ({
    date: "2026-11-28",
    is_today: true,
    current_slot: "matin",
    generated_at: "2026-11-28T07:30:00+01:00",
    family: { id: 1, name: "Foyer de démonstration" },
    lines,
    totals: computeTotals(lines),
    last_change: { at: "2026-11-28T07:00:00+01:00", by: "Camille" },
    settings: { ...DEFAULT_SETTINGS },
});
