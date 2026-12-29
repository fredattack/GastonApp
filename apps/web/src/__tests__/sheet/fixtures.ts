import type { MealSlot, Sheet, SheetLine, SheetPet } from "@gastonapp/shared/types/sheet";
import {
    computeTotals,
    DEFAULT_SETTINGS,
    foodKey,
    SLOT_LABELS,
} from "@gastonapp/shared/utils/sheet";

interface LineSpec {
    pets: number[];
    label: string;
    slots: MealSlot[];
    /** Grammes par repas pour toute la ligne. */
    grams: number;
    food: string;
    /** Identifiant du premier menu ; les suivants se suivent, animal par animal. */
    firstSchedule?: number;
    extra?: Partial<SheetLine>;
}

/** Une ligne telle que l'API la calcule à partir des menus. */
export const makeLine = ({
    pets,
    label,
    slots,
    grams,
    food,
    firstSchedule = pets[0] * 100,
    extra = {},
}: LineSpec): SheetLine => {
    const scheduleOf = (petIndex: number, slotIndex: number): number =>
        firstSchedule + petIndex * slots.length + slotIndex;
    const meals = slots.map((slot, slotIndex) => ({
        slot,
        label: SLOT_LABELS[slot],
        quantity: grams,
        schedule_ids: pets.map((_, petIndex) => scheduleOf(petIndex, slotIndex)),
        total: pets.length,
        done: 0,
        check: null,
    }));
    return {
        id: `${pets.join("-")}:${foodKey(food)}:a`,
        label,
        pet_ids: pets,
        species: null,
        food_type: food,
        food_key: foodKey(food),
        unit: "g",
        note: null,
        position: pets[0],
        is_active: true,
        meals_per_day: slots.length,
        quantity_per_meal: grams,
        quantity_per_pet: pets.length > 1 ? grams / pets.length : null,
        daily_quantity: grams * slots.length,
        schedule_ids: meals.flatMap((meal) => meal.schedule_ids).sort((a, b) => a - b),
        updated_at: "2026-11-28T12:00:00+01:00",
        updated_by: "Camille",
        previous_quantity: null,
        meals,
        ...extra,
    };
};

export const IDS = {
    pepperSalt: "1-2:croquettes:a",
    marley: "3:patee:a",
    pablo: "4:croquettes:a",
    lewis: "5:patee:a",
    athos: "6:croquettes:a",
    chats: "7-8-9-10-11-12-13-14:croquettes:a",
    minaSuki: "15-16:croquettes:a",
} as const;

const TWICE: MealSlot[] = ["morning", "evening"];
const ONCE: MealSlot[] = ["morning"];

/** Les sept lignes du foyer de démonstration, celles de la feuille papier. */
export const paperLines = (): SheetLine[] => [
    makeLine({ pets: [1, 2], label: "Pepper & Salt", slots: TWICE, grams: 50, food: "Croquettes", firstSchedule: 1 }),
    makeLine({ pets: [3], label: "Marley", slots: TWICE, grams: 220, food: "Pâtée", firstSchedule: 5 }),
    makeLine({ pets: [4], label: "Pablo", slots: TWICE, grams: 400, food: "Croquettes", firstSchedule: 7 }),
    makeLine({ pets: [5], label: "Lewis", slots: ONCE, grams: 160, food: "Pâtée", firstSchedule: 9 }),
    makeLine({ pets: [6], label: "Athos", slots: ONCE, grams: 200, food: "Croquettes", firstSchedule: 10 }),
    makeLine({ pets: [7, 8, 9, 10, 11, 12, 13, 14], label: "8 chats", slots: ONCE, grams: 50, food: "Croquettes", firstSchedule: 11 }),
    makeLine({ pets: [15, 16], label: "Mina & Suki", slots: TWICE, grams: 15, food: "Croquettes", firstSchedule: 19 }),
];

const PET_NAMES = [
    "Pepper", "Salt", "Marley", "Pablo", "Lewis", "Athos", "Azur", "Biscotte",
    "Caramel", "Domino", "Écume", "Filou", "Grisou", "Hermine", "Mina", "Suki",
];

export const demoPets = (): SheetPet[] =>
    PET_NAMES.map((name, index) => ({
        id: index + 1,
        name,
        species: index < 6 ? "dog" : "cat",
    }));

export const makeSheet = (lines: SheetLine[] = paperLines()): Sheet => ({
    date: "2026-11-28",
    is_today: true,
    current_slot: "morning",
    generated_at: "2026-11-28T07:30:00+01:00",
    family: { id: 1, name: "Foyer de démonstration" },
    lines,
    totals: computeTotals(lines),
    last_change: { at: "2026-11-28T07:00:00+01:00", by: "Camille" },
    pets: demoPets(),
    settings: { ...DEFAULT_SETTINGS },
});
