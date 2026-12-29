import { createPetPhotoService } from "@gastonapp/shared/api/pets";
import axiosClient from "../providers/apiClientProvider/axiosClient";
import { shrinkPhoto } from "../utils/shrinkPhoto";

export { photoErrorMessage } from "@gastonapp/shared/api/pets";
export type { PetGallery, PetPhoto } from "@gastonapp/shared/types/pet";

/** Les adresses des photos sont relatives à l'API : elles se lisent depuis son origine. */
export const photoSrc = (path: string | null | undefined): string | undefined => {
    if (!path) return undefined;
    const api = new URL(import.meta.env.VITE_API_URL ?? "/", window.location.origin);
    return new URL(path, api).toString();
};

const photos = createPetPhotoService<Pet>(axiosClient);

export const petPhotoService = {
    ...photos,
    add: async (petId: number | string, file: File, asProfile = false) =>
        photos.add(petId, await shrinkPhoto(file), asProfile),
};
