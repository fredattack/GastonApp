import type { AxiosInstance } from "axios";
import type { HouseholdPet, PetGallery, PetPayload, PetPhoto } from "../types/pet";

/** Fourni par le navigateur comme par React Native ; seule la photo jointe diffère (File ou { uri, name, type }). */
declare const FormData: { new (): { append(name: string, value: unknown): void } };

const MULTIPART = { "Content-Type": "multipart/form-data" };
const UPLOAD_TIMEOUT = 60_000;

/** `P` : la forme d'un animal côté écran, la même réponse de l'API dans tous les cas. */
export const createPetPhotoService = <P = HouseholdPet>(http: AxiosInstance) => ({
    async list(petId: number | string): Promise<PetGallery> {
        return (await http.get<PetGallery>(`/pets/${petId}/photos`)).data;
    },

    async add(petId: number | string, photo: unknown, asProfile = false): Promise<{ data: PetPhoto; pet: P }> {
        const body = new FormData();
        body.append("photo", photo);
        body.append("as_profile", asProfile ? "1" : "0");
        const response = await http.post<{ data: PetPhoto; pet: P }>(`/pets/${petId}/photos`, body, {
            headers: MULTIPART,
            timeout: UPLOAD_TIMEOUT,
        });
        return response.data;
    },

    async remove(petId: number | string, photoId: string): Promise<P> {
        return (await http.delete<{ pet: P }>(`/pets/${petId}/photos/${photoId}`)).data.pet;
    },

    async chooseProfile(petId: number | string, photoId: string): Promise<P> {
        return (await http.put<{ pet: P }>(`/pets/${petId}/profile-photo`, { photo_id: photoId })).data.pet;
    },

    async removeProfile(petId: number | string): Promise<P> {
        return (await http.delete<{ pet: P }>(`/pets/${petId}/profile-photo`)).data.pet;
    },
});

export const createPetService = (http: AxiosInstance) => ({
    async list(): Promise<HouseholdPet[]> {
        return (await http.get<{ data: HouseholdPet[] }>("/pets")).data.data;
    },

    async create(payload: PetPayload): Promise<HouseholdPet> {
        return (await http.post<HouseholdPet>("/pets", payload)).data;
    },

    async update(id: number, payload: Partial<PetPayload>): Promise<HouseholdPet> {
        return (await http.put<HouseholdPet>(`/pets/${id}`, payload)).data;
    },

    async remove(id: number): Promise<void> {
        await http.delete(`/pets/${id}`);
    },
});

export const photoErrorMessage = (error: unknown): string => {
    const response = (error as { response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } } })
        ?.response;
    const first = response?.data?.errors?.photo?.[0] ?? response?.data?.message;
    if (response?.status === 413) return "Cette photo pèse plus de 10 Mo.";
    if (response?.status === 429) return "Trop de photos d'un coup. Attendez une minute puis réessayez.";
    if (first && response?.status && response.status < 500) return first;
    if (!response) return "La photo n'a pas pu partir : pas de réseau. Réessayez une fois connecté.";
    return "La photo n'a pas pu être enregistrée. Réessayez dans un instant.";
};
