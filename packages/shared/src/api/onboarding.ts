import type { AxiosInstance } from "axios";
import type { DraftPet, OnboardingAbout, OnboardingDraft, OnboardingReading, OnboardingRecord } from "../types/onboarding";
import type { HouseholdPet } from "../types/pet";

const ANSWER_TIMEOUT_MS = 60_000;

const sent = ({ key, species, name, breed, gender, birth_date, birth_date_is_approximate }: DraftPet) => ({
    key,
    species,
    name,
    breed,
    gender,
    birth_date,
    birth_date_is_approximate,
});

/** La première connexion guidée. */
export const createOnboardingService = (http: AxiosInstance) => ({
    async get(): Promise<OnboardingRecord> {
        return (await http.get<OnboardingRecord>("/onboarding")).data;
    },
    async save(draft: OnboardingDraft): Promise<void> {
        await http.put("/onboarding", { draft: { ...draft, pets: draft.pets.map(sent) } });
    },
    async forget(): Promise<void> {
        await http.delete("/onboarding");
    },
    /** Rend ce qui a été compris, refus compris ; ne lève une erreur que s'il n'y a pas eu de réponse. */
    async understand(about: OnboardingAbout, phrase: string, pets: DraftPet[], foods?: string[]): Promise<OnboardingReading> {
        try {
            return (await http.post<OnboardingReading>("/onboarding/understand", { about, phrase, pets: pets.map(sent), ...(foods ? { foods } : {}) }, { timeout: ANSWER_TIMEOUT_MS })).data;
        } catch (error) {
            const data = (error as { response?: { data?: Partial<OnboardingReading> } })?.response?.data;
            if (data?.message && (data.status === "capped" || data.status === "error")) return data as OnboardingReading;
            throw error;
        }
    },
    async createPets(pets: DraftPet[]): Promise<{ created: Record<string, number>; pets: HouseholdPet[] }> {
        return (await http.post<{ created: Record<string, number>; pets: HouseholdPet[] }>("/onboarding/pets", { pets: pets.map(sent) })).data;
    },
});

export type OnboardingService = ReturnType<typeof createOnboardingService>;
