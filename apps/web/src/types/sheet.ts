export type FoodType = "dur" | "mou";

/** Moment de la journée d'un repas. */
export type MealSlot = "matin" | "midi" | "soir" | "jour" | string;

export interface SheetCheck {
    by: string;
    at: string;
}

export interface SheetMeal {
    meal: number;
    slot: MealSlot;
    label: string;
    check: SheetCheck | null;
}

export interface SheetLine {
    id: number;
    label: string;
    meals_per_day: number;
    quantity_per_meal: number;
    daily_quantity: number;
    food_type: FoodType;
    note: string | null;
    position: number;
    is_active: boolean;
    pet_ids: number[];
    updated_at: string | null;
    updated_by: string | null;
    previous_quantity: {
        value: number;
        changed_at: string;
        changed_by: string;
    } | null;
    meals: SheetMeal[];
}

export interface SheetTotals {
    dur: number;
    mou: number;
    all: number;
}

export type GroupBy = "animal" | "type" | "meal";
export type SortBy = "manual" | "alpha" | "quantity";
export type TextSize = "normal" | "large" | "xlarge";

export interface SheetSettings {
    group_by: GroupBy;
    sort: SortBy;
    text_size: TextSize;
    show_totals: boolean;
    show_checks: boolean;
    /** Prévenir si un repas n'est pas coché. Désactivé par défaut. */
    remind_unchecked: boolean;
}

export interface Sheet {
    date: string;
    is_today: boolean;
    current_slot: MealSlot;
    generated_at: string;
    family: { id: number; name: string | null };
    lines: SheetLine[];
    totals: SheetTotals;
    last_change: { at: string; by: string | null } | null;
    settings: SheetSettings;
}

export interface LineDraft {
    label: string;
    meals_per_day: number;
    quantity_per_meal: number;
    food_type: FoodType;
    note: string | null;
}

export interface LineChange {
    id: number;
    field: string;
    old_value: string | null;
    new_value: string | null;
    by: string;
    at: string;
}
