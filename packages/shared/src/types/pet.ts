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

export interface HouseholdPet {
    id: number;
    name: string;
    species: string;
    breed: string | null;
    birthDate: string | null;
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
    is_active: boolean;
}
