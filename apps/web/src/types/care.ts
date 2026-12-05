import type { LeftoverProposal, MealSlot } from "./sheet";

export interface CareItem {
    treatment_id: number;
    meal_slot: MealSlot;
    pet_id: number;
    pet_name: string;
    medication: string;
    dose: string;
    instructions: string | null;
    ends_on: string | null;
    done: boolean;
    not_taken: boolean;
    dose_id: number | null;
    given_by: string | null;
    given_at: string | null;
}

export type CareBySlot = Record<MealSlot, CareItem[]>;

export interface Treatment {
    id: number;
    pet_id: number;
    pet_name: string;
    medication: string;
    quantity: number | null;
    unit: string | null;
    dose: string;
    meal_slots: MealSlot[];
    instructions: string | null;
    starts_on: string;
    ends_on: string | null;
    is_active: boolean;
    is_over: boolean;
}

export interface TreatmentDraft {
    pet_ids: number[];
    medication: string;
    quantity: number | null;
    unit: string | null;
    meal_slots: MealSlot[];
    instructions: string | null;
    ends_on: string | null;
}

export interface CareDose {
    treatment_id: number;
    meal_slot: MealSlot;
}

export type CareProposal = LeftoverProposal;
