import type { Container, MealSlot, SheetLine } from "../types/sheet";
import { formatGrams } from "./sheet";

export type NeedScope = MealSlot | "day";

export const CONTAINERS: Container[] = ["boîte", "boudin", "sachet", "sac", "barquette"];

export interface FoodNeed {
    key: string;
    food_key: string;
    food_type: string;
    unit: string;
    quantity: number;
}

export interface OpeningPlan {
    need: number;
    opened: number;
    missing: number;
    containers: { size: number; count: number }[];
    count: number;
    total: number;
    leftover: number;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

const inGrams = (quantity: number, unit: string): [number, string] => {
    const clean = unit.trim().toLowerCase();
    if (["", "g", "gr", "gramme", "grammes"].includes(clean)) return [quantity, "g"];
    if (["kg", "kilo", "kilos"].includes(clean)) return [quantity * 1000, "g"];
    return [quantity, clean];
};

const quantityFor = (line: SheetLine, scope: NeedScope | MealSlot[]): number => {
    if (scope === "day") return line.daily_quantity;
    const chosen = Array.isArray(scope) ? scope : [scope];
    return line.meals
        .filter((meal) => chosen.includes(meal.slot))
        .reduce((sum, meal) => sum + meal.quantity, 0);
};

export const needsFor = (lines: SheetLine[], scope: NeedScope | MealSlot[]): FoodNeed[] => {
    const byKey = new Map<string, FoodNeed>();
    lines
        .filter((line) => line.is_active)
        .forEach((line) => {
            const raw = quantityFor(line, scope);
            if (raw <= 0) return;
            const [quantity, unit] = inGrams(raw, line.unit ?? "g");
            const key = line.food_key + (unit === "g" ? "" : `|${unit}`);
            const known = byKey.get(key);
            if (known) known.quantity += quantity;
            else byKey.set(key, { key, food_key: line.food_key, food_type: line.food_type, unit, quantity });
        });
    return [...byKey.values()]
        .map((need) => ({ ...need, quantity: round2(need.quantity) }))
        .sort((a, b) => b.quantity - a.quantity);
};

/** Le plus grand total cherché ; au-delà, on ouvre la plus grande taille seulement. */
const SEARCH_LIMIT = 500_000;

const bestCombination = (missing: number, sizes: number[]): { size: number; count: number }[] => {
    const target = Math.ceil(missing - 1e-9);
    const largest = Math.max(...sizes);
    const upper = target + largest;
    if (upper > SEARCH_LIMIT) return [{ size: largest, count: Math.ceil(target / largest) }];

    const fewest = new Int32Array(upper + 1).fill(-1);
    const lastSize = new Int32Array(upper + 1);
    fewest[0] = 0;
    for (let total = 1; total <= upper; total += 1) {
        sizes.forEach((size) => {
            const before = total - size;
            if (before < 0 || fewest[before] < 0) return;
            if (fewest[total] < 0 || fewest[before] + 1 < fewest[total]) {
                fewest[total] = fewest[before] + 1;
                lastSize[total] = size;
            }
        });
    }

    let total = target;
    while (fewest[total] < 0) total += 1;
    const counts = new Map<number, number>();
    for (let rest = total; rest > 0; rest -= lastSize[rest]) {
        counts.set(lastSize[rest], (counts.get(lastSize[rest]) ?? 0) + 1);
    }
    return [...counts.entries()]
        .map(([size, count]) => ({ size, count }))
        .sort((a, b) => b.size - a.size);
};

export const planOpening = (need: number, opened: number, sizes: number[]): OpeningPlan => {
    const usable = sizes.map((size) => Math.round(size)).filter((size) => size > 0);
    const missing = round2(Math.max(0, need - opened));
    const containers = missing > 0 && usable.length > 0 ? bestCombination(missing, usable) : [];
    const total = containers.reduce((sum, item) => sum + item.size * item.count, 0);
    return {
        need,
        opened,
        missing,
        containers,
        count: containers.reduce((sum, item) => sum + item.count, 0),
        total,
        leftover: round2(Math.max(0, opened + total - need)),
    };
};

export const containerWord = (label: Container, count: number): string =>
    count > 1 && !/[sx]$/.test(label) ? `${label}s` : label;

export const formatSize = (grams: number): string =>
    grams >= 1000 && grams % 100 === 0
        ? `${new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 1 }).format(grams / 1000)}\u00a0kg`
        : formatGrams(grams);

export const describeContainers = (plan: OpeningPlan, label: Container): string =>
    plan.containers
        .map(({ size, count }) => `${count}\u00a0${containerWord(label, count)} de ${formatSize(size)}`)
        .join(" et ");

export const firstSelection = (shownSlot: MealSlot): MealSlot[] => [shownSlot];

export const toggleSlot = (selected: MealSlot[], slot: MealSlot, slots: MealSlot[]): MealSlot[] => {
    if (!selected.includes(slot)) return slots.filter((each) => each === slot || selected.includes(each));
    return selected.length > 1 ? selected.filter((each) => each !== slot) : selected;
};
