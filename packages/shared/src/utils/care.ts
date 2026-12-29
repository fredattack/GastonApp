import type { Treatment, TreatmentDraft } from "../types/care";
import type { MealSlot } from "../types/sheet";
import { daysLeft } from "./health";
import { formatQuantity, parseQuantity, QUICK_QUANTITIES } from "./quantity";
import { formatShortDate, HOUSE_TIMEZONE, MEAL_SLOTS, SLOT_LABELS } from "./sheet";

export interface TreatmentGroup {
    key: string;
    first: Treatment;
    pets: { id: number; name: string }[];
    treatments: Treatment[];
}

export const houseToday = (now: Date = new Date()): string =>
    new Intl.DateTimeFormat("fr-CA", { timeZone: HOUSE_TIMEZONE }).format(now);

export const isFinished = (treatment: Treatment, today: string = houseToday()): boolean =>
    treatment.is_over || (!treatment.is_active && treatment.ends_on !== null && treatment.ends_on <= today);

export const mealsText = (treatment: Treatment): string =>
    MEAL_SLOTS.filter((slot) => treatment.meal_slots.includes(slot))
        .map((slot) => SLOT_LABELS[slot].toLowerCase())
        .join(", ");

export const periodText = (treatment: Treatment): string => {
    const since = `depuis le ${formatShortDate(treatment.starts_on)}`;
    return treatment.ends_on ? `${since}, jusqu'au ${formatShortDate(treatment.ends_on)}` : `${since}, en continu`;
};

export const endText = (treatment: Treatment, today: string): string => {
    if (!treatment.ends_on) return "en continu";
    const left = daysLeft(treatment.ends_on, today);
    const remaining = left <= 0 ? "dernier jour" : `${left} jour${left > 1 ? "s" : ""}`;
    return `jusqu'au ${formatShortDate(treatment.ends_on)} (${remaining})`;
};

/** Les traitements en cours, réunis quand plusieurs animaux ont exactement le même. */
export const groupTreatments = (treatments: Treatment[], today: string = houseToday()): TreatmentGroup[] => {
    const groups = new Map<string, TreatmentGroup>();
    treatments
        .filter((treatment) => !isFinished(treatment, today))
        .forEach((treatment) => {
            const key = [treatment.medication, treatment.dose, treatment.meal_slots.join("+"), treatment.ends_on ?? "", treatment.is_active].join("|");
            const group = groups.get(key) ?? { key, first: treatment, pets: [], treatments: [] };
            group.pets.push({ id: treatment.pet_id, name: treatment.pet_name });
            group.treatments.push(treatment);
            groups.set(key, group);
        });
    return [...groups.values()];
};

/** Ce que la personne a saisi, avant contrôle. */
export interface TreatmentForm {
    petIds: number[];
    medication: string;
    /** Quantité choisie d'un toucher ; `freeQuantity` passe devant si elle est remplie. */
    quantity: number | null;
    freeQuantity: string;
    unit: string;
    slots: MealSlot[];
    instructions: string;
    endsOn: string;
}

export const emptyTreatmentForm = (petIds: number[], slot: MealSlot = "morning"): TreatmentForm => ({
    petIds,
    medication: "",
    quantity: 1,
    freeQuantity: "",
    unit: "comprimé",
    slots: [slot],
    instructions: "",
    endsOn: "",
});

export const treatmentFormOf = (treatment: Treatment): TreatmentForm => ({
    petIds: [treatment.pet_id],
    medication: treatment.medication,
    quantity: treatment.quantity,
    freeQuantity:
        treatment.quantity !== null && !QUICK_QUANTITIES.some((quick) => quick.value === treatment.quantity)
            ? formatQuantity(treatment.quantity)
            : "",
    unit: treatment.unit ?? "",
    slots: treatment.meal_slots,
    instructions: treatment.instructions ?? "",
    endsOn: treatment.ends_on ?? "",
});

const finalQuantity = (form: TreatmentForm): number | null =>
    form.freeQuantity.trim() === "" ? form.quantity : parseQuantity(form.freeQuantity);

export const isQuantityInvalid = (form: TreatmentForm): boolean =>
    form.freeQuantity.trim() !== "" && parseQuantity(form.freeQuantity) === null;

export const dosePreview = (form: TreatmentForm): string => {
    const quantity = finalQuantity(form);
    return `${quantity !== null ? formatQuantity(quantity) : ""} ${form.unit}`.trim() || "une dose";
};

/** Le premier problème à corriger, ou rien si le traitement peut partir. */
export const treatmentFormError = (form: TreatmentForm): string | null => {
    if (form.petIds.length === 0) return "Choisissez au moins un animal.";
    if (form.medication.trim() === "") return "Indiquez le médicament.";
    if (form.slots.length === 0) return "Choisissez au moins un repas.";
    if (isQuantityInvalid(form)) return "La quantité doit être un nombre ou une fraction (½, 3/4, 1 1/2).";
    return null;
};

export const treatmentDraftOf = (form: TreatmentForm): TreatmentDraft => ({
    pet_ids: form.petIds,
    medication: form.medication.trim(),
    quantity: finalQuantity(form),
    unit: form.unit.trim() || null,
    meal_slots: MEAL_SLOTS.filter((slot) => form.slots.includes(slot)),
    instructions: form.instructions.trim() || null,
    ends_on: form.endsOn || null,
});
