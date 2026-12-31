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

export type PetGender = "male" | "female";

export interface HouseholdPet {
    id: number;
    name: string;
    species: string;
    breed: string | null;
    birthDate: string | null;
    /** L'âge a été donné à peu près : la date de naissance en est déduite. */
    birthDateIsApproximate?: boolean;
    gender?: string | null;
    isActive: boolean;
    order: number;
    photo?: { id: string; url: string; thumbUrl: string } | null;
    photosCount?: number;
}

/** Ce que l'API attend. Le foyer et le propriétaire ne sont jamais envoyés : le serveur les impose. */
export interface PetPayload {
    name: string;
    species: string;
    breed: string | null;
    birth_date: string | null;
    birth_date_is_approximate?: boolean;
    gender?: PetGender | null;
    is_active: boolean;
}
