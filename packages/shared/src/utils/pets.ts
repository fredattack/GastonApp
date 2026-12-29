import type { HouseholdPet, PetPayload } from "../types/pet";

export const SPECIES: { value: string; label: string }[] = [
    { value: "dog", label: "Chien" },
    { value: "cat", label: "Chat" },
    { value: "bird", label: "Oiseau" },
    { value: "rabbit", label: "Lapin" },
    { value: "other", label: "Autre" },
];

export const speciesLabel = (species: string | null | undefined): string =>
    SPECIES.find((item) => item.value === species)?.label ?? "Autre";

export interface PetForm {
    name: string;
    species: string;
    breed: string;
    birthDate: string;
    isActive: boolean;
}

export const petFormOf = (pet?: HouseholdPet): PetForm => ({
    name: pet?.name ?? "",
    species: pet?.species ?? "dog",
    breed: pet?.breed ?? "",
    birthDate: pet?.birthDate?.slice(0, 10) ?? "",
    isActive: pet?.isActive ?? true,
});

export interface ValidationError {
    field: string;
    message: string;
}

const birthDateError = (value: string, today: Date): string | null => {
    const birthDate = new Date(value);
    if (Number.isNaN(birthDate.getTime())) return "La date de naissance n'est pas valide";
    if (birthDate > today) return "La date de naissance ne peut pas être dans le futur";
    const hundredYearsAgo = new Date(today);
    hundredYearsAgo.setFullYear(today.getFullYear() - 100);
    return birthDate < hundredYearsAgo ? "La date de naissance semble trop ancienne" : null;
};

export const petFormErrors = (
    form: { name?: string; species?: string; breed?: string; birthDate?: string },
    today: Date = new Date(),
): ValidationError[] => {
    const errors: ValidationError[] = [];
    const add = (field: string, message: string) => errors.push({ field, message });
    const name = (form.name ?? "").trim();

    // Nom : lettres (accents compris), chiffres et ponctuation courante.
    if (name === "") add("name", "Le nom est obligatoire");
    else if (name.length > 50) add("name", "Le nom ne doit pas dépasser 50 caractères");
    else if (!/^[\p{L}\p{N}\s\-'’&.,()]+$/u.test(name)) add("name", "Le nom contient des caractères non autorisés");

    if (!form.species || form.species.trim() === "") add("species", "L'espèce est obligatoire");
    else if (!SPECIES.some((item) => item.value === form.species?.toLowerCase())) add("species", "Cette espèce n'est pas reconnue");

    if (form.breed && form.breed.length > 50) add("breed", "La race ne doit pas dépasser 50 caractères");

    const birth = form.birthDate ? birthDateError(form.birthDate, today) : null;
    if (birth) add("birthDate", birth);
    return errors;
};

const emptyToNull = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
};

export const petPayloadOf = (form: { name?: string; species?: string; breed?: string | null; birthDate?: string | null; isActive?: boolean }): PetPayload => ({
    name: (form.name ?? "").trim(),
    species: form.species ?? "other",
    breed: emptyToNull(form.breed),
    birth_date: emptyToNull(form.birthDate)?.slice(0, 10) ?? null,
    is_active: form.isActive ?? true,
});

/** Âge en années, ou rien si la date manque ou n'a pas de sens. */
export const petAge = (birthDate: string | null | undefined, now: Date = new Date()): number | null => {
    if (!birthDate) return null;
    const birth = new Date(birthDate);
    if (Number.isNaN(birth.getTime())) return null;
    const before = now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
    const age = now.getFullYear() - birth.getFullYear() - (before ? 1 : 0);
    return age >= 0 ? age : null;
};

export const petAgeText = (birthDate: string | null | undefined, now: Date = new Date()): string | null => {
    const age = petAge(birthDate, now);
    if (age === null) return null;
    if (age === 0) return "moins d'un an";
    return `${age} an${age > 1 ? "s" : ""}`;
};
