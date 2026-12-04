import axiosClient from "../providers/apiClientProvider/axiosClient";
import { shrinkPhoto } from "../utils/shrinkPhoto";

export interface PetPhoto {
    id: string;
    url: string;
    thumbUrl: string;
    width: number;
    height: number;
    addedAt: string;
}

export interface PetGallery {
    data: PetPhoto[];
    profilePhotoId: string | null;
}

/** Les adresses des photos sont relatives à l'API : elles se lisent depuis son origine. */
export const photoSrc = (path: string | null | undefined): string | undefined => {
    if (!path) return undefined;
    const api = new URL(import.meta.env.VITE_API_URL ?? "/", window.location.origin);
    return new URL(path, api).toString();
};

export const petPhotoService = {
    async list(petId: number | string): Promise<PetGallery> {
        return (await axiosClient.get<PetGallery>(`/pets/${petId}/photos`)).data;
    },

    async add(petId: number | string, file: File, asProfile = false): Promise<{ data: PetPhoto; pet: Pet }> {
        const body = new FormData();
        body.append("photo", await shrinkPhoto(file));
        body.append("as_profile", asProfile ? "1" : "0");
        const response = await axiosClient.post<{ data: PetPhoto; pet: Pet }>(`/pets/${petId}/photos`, body, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data;
    },

    async remove(petId: number | string, photoId: string): Promise<Pet> {
        return (await axiosClient.delete<{ pet: Pet }>(`/pets/${petId}/photos/${photoId}`)).data.pet;
    },

    async chooseProfile(petId: number | string, photoId: string): Promise<Pet> {
        return (await axiosClient.put<{ pet: Pet }>(`/pets/${petId}/profile-photo`, { photo_id: photoId })).data.pet;
    },

    async removeProfile(petId: number | string): Promise<Pet> {
        return (await axiosClient.delete<{ pet: Pet }>(`/pets/${petId}/profile-photo`)).data.pet;
    },
};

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
