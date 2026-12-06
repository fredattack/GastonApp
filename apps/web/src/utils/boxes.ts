import type { Container, FoodPackages, MealSlot } from "../types/sheet";
import { formatGrams } from "./sheet";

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

export interface OpeningRow extends FoodNeed {
    food_id: number | null;
    food_type_kind: string;
    packages: FoodPackages | null;
    opened: number | null;
    plan: OpeningPlan | null;
}

export interface OpeningRequest {
    slots: (MealSlot | "day")[];
    opened?: { key: string; quantity: number }[];
    packages?: ({ key: string } & FoodPackages)[];
}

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
