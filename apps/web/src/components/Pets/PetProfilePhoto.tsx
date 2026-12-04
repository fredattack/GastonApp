import React, { useRef, useState } from "react";
import { Camera, Images, Trash } from "@phosphor-icons/react";
import PetAvatar from "./PetAvatar";
import { petPhotoService, photoErrorMessage } from "../../services/PetPhotoService";
import { useToast } from "../../providers/ToastProvider";

interface PetProfilePhotoProps {
    pet: Pet;
    onPetChanged: (pet: Pet) => void;
    onOpenGallery: () => void;
}

const PetProfilePhoto: React.FC<PetProfilePhotoProps> = ({ pet, onPetChanged, onOpenGallery }) => {
    const { addToast } = useToast();
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState<"envoi" | "retrait" | null>(null);
    const [error, setError] = useState<string | null>(null);
    const hasPhoto = !!pet.photo;

    const send = async (file: File) => {
        setBusy("envoi");
        setError(null);
        try {
            const { pet: changed } = await petPhotoService.add(pet.id, file, true);
            onPetChanged(changed);
            addToast({ message: `Photo de ${pet.name} enregistrée.`, type: "success" });
        } catch (exception) {
            setError(photoErrorMessage(exception));
        } finally {
            setBusy(null);
        }
    };

    const remove = async () => {
        setBusy("retrait");
        setError(null);
        try {
            onPetChanged(await petPhotoService.removeProfile(pet.id));
            addToast({ message: "Photo retirée du profil. Elle reste dans la galerie.", type: "success" });
        } catch (exception) {
            setError(photoErrorMessage(exception));
        } finally {
            setBusy(null);
        }
    };

    return (
        <section className="mb-6 flex items-center gap-4" data-testid="pet-profile-photo" aria-label="Photo de profil">
            <PetAvatar name={pet.name} species={pet.species} src={pet.photo?.url} size={96} testId="pet-profile-avatar" />
            <div className="flex min-w-0 flex-col items-start gap-2">
                <input
                    ref={input}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    data-testid="pet-profile-input"
                    aria-label="Choisir la photo de profil"
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) send(file);
                    }}
                />
                <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => input.current?.click()}
                    data-testid="pet-profile-change"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-400 px-4 text-base font-semibold text-white disabled:opacity-60"
                >
                    <Camera size={20} weight="bold" aria-hidden="true" />
                    {busy === "envoi" ? "Envoi…" : hasPhoto ? "Changer la photo" : "Ajouter une photo"}
                </button>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {(pet.photosCount ?? 0) > 0 && (
                        <button
                            type="button"
                            onClick={onOpenGallery}
                            data-testid="pet-profile-from-gallery"
                            className="inline-flex min-h-[44px] items-center gap-1.5 text-base font-semibold text-primary-600 underline-offset-2 hover:underline"
                        >
                            <Images size={18} aria-hidden="true" />
                            Choisir dans la galerie
                        </button>
                    )}
                    {hasPhoto && (
                        <button
                            type="button"
                            disabled={busy !== null}
                            onClick={remove}
                            data-testid="pet-profile-remove"
                            className="inline-flex min-h-[44px] items-center gap-1.5 text-base font-semibold text-feuille-muted underline-offset-2 hover:underline disabled:opacity-60"
                        >
                            <Trash size={18} aria-hidden="true" />
                            {busy === "retrait" ? "Retrait…" : "Retirer la photo"}
                        </button>
                    )}
                </div>
                {error && (
                    <p role="alert" className="text-base font-semibold text-red-700" data-testid="pet-profile-error">
                        {error}
                    </p>
                )}
            </div>
        </section>
    );
};

export default PetProfilePhoto;
