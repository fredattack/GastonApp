import type { CareItem } from "./care";

/** Repas de la journée, tels que les menus les enregistrent. */
export type MealSlot = "morning" | "noon" | "evening";

export interface SheetCheck {
    by: string;
    at: string;
}

export interface SheetMeal {
    slot: MealSlot;
    label: string;
    /** Quantité de ce repas pour toute la ligne (tous ses animaux). */
    quantity: number;
    /** Les menus (un par animal) que ce repas recouvre. */
    schedule_ids: number[];
    total: number;
    done: number;
    check: SheetCheck | null;
    pets?: SheetMealPet[];
    /** Une case par animal et par repas : ce repas se coche avec la ligne de cet aliment. */
    check_with?: string | null;
}

export interface SheetMealPet {
    pet_id: number;
    name: string;
    schedule_id: number;
    done: boolean;
    unfinished: boolean;
    log_id: number | null;
    reminder_id?: number | null;
}

export interface LeftoverProposal {
    kind?: "meal" | "care";
    feeding_log_ids?: number[];
    dose_ids?: number[];
    pet_names: string[];
    meal_slot: MealSlot;
    suggested_at: string;
    message: string;
    reminder: LeftoverReminder | null;
}

export interface LeftoverReminder {
    id: number;
    at: string;
    title: string;
    pet_names: string[];
    is_done: boolean;
}

/**
 * Une ligne de la feuille : les animaux qui ont le même menu pour un aliment.
 * Elle n'existe pas en base, elle est calculée à partir des menus.
 */
export interface SheetLine {
    id: string;
    label: string;
    pet_ids: number[];
    pet_names?: string[];
    species?: string | null;
    food_type: string;
    food_key: string;
    unit: string;
    note: string | null;
    position: number;
    is_active: boolean;
    meals_per_day: number;
    /** Quantité par repas pour toute la ligne ; vide si les repas n'ont pas la même. */
    quantity_per_meal: number | null;
    quantity_per_pet: number | null;
    daily_quantity: number;
    schedule_ids?: number[];
    updated_at?: string | null;
    updated_by?: string | null;
    previous_quantity?: {
        value: number;
        changed_at: string;
        changed_by: string;
    } | null;
    meals: SheetMeal[];
}

export interface FoodTotal {
    key: string;
    food_type: string;
    unit: string;
    quantity: number;
}

export interface SheetTotals {
    by_food: FoodTotal[];
    all: number;
}

export type FeedingScreen = "sheet" | "dashboard";
export type GroupBy = "animal" | "type" | "meal";
export type SortBy = "manual" | "alpha" | "quantity";
export type TextSize = "normal" | "large" | "xlarge";
export type QuantityMode = "group" | "pet";
export type FoodKind = "croquettes" | "patee" | "autre";

export type Container = "boîte" | "boudin" | "sachet" | "sac" | "barquette";

export interface FoodPackages {
    label: Container;
    sizes: number[];
}

export interface Food {
    id: number | null;
    name: string;
    brand: string | null;
    type: FoodKind;
    key: string;
    packages?: FoodPackages | null;
}

export interface SheetSettings {
    /** L'écran de nourrissage choisi par la personne. */
    screen: FeedingScreen;
    /** Ordre des animaux choisi par la personne. */
    order: number[];
    /** Réunir sur une ligne les animaux qui ont le même menu. */
    merge_same_menu: boolean;
    group_by: GroupBy;
    sort: SortBy;
    text_size: TextSize;
    quantity_mode: QuantityMode;
    show_totals: boolean;
    show_checks: boolean;
    /** Prévenir si un repas n'est pas coché. Désactivé par défaut. */
    remind_unchecked: boolean;
    show_suspended: boolean;
}

export interface SheetPet {
    id: number;
    name: string;
    species: string | null;
    photo_url?: string | null;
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
    pets: SheetPet[];
    leftover_reminders?: LeftoverReminder[];
    leftover_proposals?: LeftoverProposal[];
    care?: Record<MealSlot, CareItem[]>;
    /** Heure du foyer (HH:MM) à partir de laquelle un repas pas coché mérite un rappel. */
    meal_times?: Record<MealSlot, string>;
    settings: SheetSettings;
}

export interface MenuPortion {
    food_type: string;
    quantity_per_meal: number;
}

/** Ce que la personne saisit pour une ligne : « ces animaux mangent ceci à ces repas ». */
export interface MenuDraft {
    pet_ids: number[];
    meal_slots: MealSlot[];
    food_type: string;
    /** Grammes par repas pour toute la ligne. */
    quantity_per_meal: number;
    note: string | null;
    is_active?: boolean;
    /** Les aliments ajoutés au même repas, en plus de celui de la ligne. */
    portions?: MenuPortion[];
}

export const MENU_RULE = 2;

/** Ce qui part vers l'API des menus. */
export interface MenuPayload {
    pet_ids: number[];
    meal_slots: MealSlot[];
    food_type?: string;
    group_quantity?: number;
    notes?: string | null;
    is_active?: boolean;
    replaces?: number[];
    portions?: { food_type: string; group_quantity: number }[];
    version?: number;
}

export interface MenuChange {
    id: string;
    meal_slot: MealSlot | null;
    field: string;
    old_value: string | null;
    new_value: string | null;
    by: string;
    at: string;
}
