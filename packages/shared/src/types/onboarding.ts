import type { PetGender } from "./pet";

export type OnboardingSpecies = "dog" | "cat";

/** Un animal du parcours : rien n'existe encore, sauf s'il a un `id`. Ce qui n'a pas été dit reste vide. */
export interface DraftPet {
    key: string;
    species: OnboardingSpecies;
    name: string | null;
    breed: string | null;
    gender: PetGender | null;
    birth_date: string | null;
    birth_date_is_approximate: boolean;
    id?: number;
}

export type SpeciesStep = `${OnboardingSpecies}-${"breeds" | "names" | "details"}`;
export type AfterStep = "meals" | "care" | "stock" | "people" | "reminders";
export type OnboardingStep = "welcome" | "counts" | SpeciesStep | "review" | "created" | AfterStep | "complete" | "finished";

/** Avec l'assistant, ou en remplissant soi-même. */
export type OnboardingMode = "assistant" | "manual";

export interface OnboardingDraft {
    step: OnboardingStep;
    mode: OnboardingMode;
    /** Une phrase qui n'est pas encore partie. */
    phrase?: string | null;
    /** Les étapes déjà faites ou passées, une fois les fiches créées. */
    done: AfterStep[];
    pets: DraftPet[];
}

export type IncompletePet = Omit<DraftPet, "key"> & { id: number };

export interface OnboardingRecord {
    draft: OnboardingDraft | null;
    /** Les fiches déjà créées, par clé d'animal du brouillon. */
    created: Record<string, number>;
    pets_count: number;
    incomplete: IncompletePet[];
}

/** Ce que la question en cours concerne. */
export type OnboardingAbout = "counts" | OnboardingSpecies | "review" | "complete" | "stock";

/** Ce que l'assistant a compris d'une phrase. Rien n'est enregistré. */
export interface OnboardingReading {
    status: "understood" | "unclear" | "capped" | "error";
    message: string | null;
    counts: Record<OnboardingSpecies, number | null>;
    groups: { species: OnboardingSpecies; breed: string; count: number }[];
    pets: (Omit<DraftPet, "key" | "id"> & { key: string | null })[];
    others: string[];
    stock: { food: string; grams: number }[];
}
