import React, { useCallback, useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight, Images, Plus, Star, Trash, X } from "@phosphor-icons/react";
import { petPhotoService, photoErrorMessage, photoSrc, type PetPhoto } from "../../services/PetPhotoService";
import { useToast } from "../../providers/ToastProvider";

interface PetGalleryTabProps {
    pet: Pet;
    onPetChanged: (pet: Pet) => void;
}

interface Sending {
    name: string;
    state: "envoi" | "erreur";
    message?: string;
}

const PetGalleryTab: React.FC<PetGalleryTabProps> = ({ pet, onPetChanged }) => {
    const { addToast } = useToast();
    const input = useRef<HTMLInputElement>(null);
    const [photos, setPhotos] = useState<PetPhoto[]>([]);
    const [profileId, setProfileId] = useState<string | null>(pet.photo?.id ?? null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [sending, setSending] = useState<Sending[]>([]);
    const [open, setOpen] = useState<number | null>(null);

    const load = useCallback(async () => {
        setLoadError(null);
        try {
            const gallery = await petPhotoService.list(pet.id);
            setPhotos(gallery.data);
            setProfileId(gallery.profilePhotoId);
        } catch (exception) {
            setLoadError(photoErrorMessage(exception));
        } finally {
            setLoading(false);
        }
    }, [pet.id]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        setProfileId(pet.photo?.id ?? null);
    }, [pet.photo?.id]);

    const changed = (next: Pet) => {
        setProfileId(next.photo?.id ?? null);
        onPetChanged(next);
    };

    const sendAll = async (files: File[]) => {
        setSending(files.map((file) => ({ name: file.name, state: "envoi" })));
        let added = 0;
        for (const [index, file] of files.entries()) {
            try {
                // eslint-disable-next-line no-await-in-loop
                const { data, pet: next } = await petPhotoService.add(pet.id, file);
                setPhotos((current) => [data, ...current]);
                changed(next);
                added += 1;
                setSending((current) => current.map((item, i) => (i === index ? { ...item, name: "" } : item)));
            } catch (exception) {
                const message = photoErrorMessage(exception);
                setSending((current) => current.map((item, i) => (i === index ? { ...item, state: "erreur", message } : item)));
            }
        }
        setSending((current) => current.filter((item) => item.state === "erreur"));
        if (added > 0) {
            addToast({ message: added > 1 ? `${added} photos ajoutées.` : "Photo ajoutée.", type: "success" });
        }
    };

    return (
        <div data-testid="pet-gallery">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-base text-feuille-muted" data-testid="pet-gallery-count">
                    {photos.length === 0 ? "Aucune photo pour l'instant." : `${photos.length} photo${photos.length > 1 ? "s" : ""}`}
                </p>
                <input
                    ref={input}
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    data-testid="pet-gallery-input"
                    aria-label="Ajouter des photos"
                    onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = "";
                        if (files.length) sendAll(files);
                    }}
                />
                <button
                    type="button"
                    onClick={() => input.current?.click()}
                    disabled={sending.some((item) => item.state === "envoi")}
                    data-testid="pet-gallery-add"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-400 px-4 text-base font-semibold text-white disabled:opacity-60"
                >
                    <Plus size={20} weight="bold" aria-hidden="true" />
                    Ajouter des photos
                </button>
            </div>

            {sending.length > 0 && (
                <ul className="mb-4 space-y-1" data-testid="pet-gallery-sending">
                    {sending.map((item, index) =>
                        item.state === "erreur" ? (
                            <li key={index} role="alert" className="text-base font-semibold text-red-700">
                                {item.name} : {item.message}
                            </li>
                        ) : (
                            item.name && (
                                <li key={index} className="text-base text-feuille-muted">
                                    Envoi de {item.name}…
                                </li>
                            )
                        ),
                    )}
                </ul>
            )}

            {loadError && (
                <p role="alert" className="mb-4 text-base font-semibold text-red-700">
                    {loadError}
                </p>
            )}

            {!loading && photos.length === 0 && !loadError && (
                <div className="py-10 text-center text-feuille-muted">
                    <Images size={40} className="mx-auto mb-3" aria-hidden="true" />
                    <p className="text-base">Ajoutez des photos de {pet.name} depuis le téléphone : appareil photo ou galerie.</p>
                </div>
            )}

            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="pet-gallery-grid">
                {photos.map((photo, index) => (
                    <li key={photo.id} className="relative">
                        <button
                            type="button"
                            onClick={() => setOpen(index)}
                            data-testid="pet-gallery-photo"
                            data-photo-id={photo.id}
                            aria-label={`Voir la photo ${index + 1} de ${pet.name} en grand`}
                            className="block aspect-square w-full overflow-hidden rounded-xl bg-lin-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
                        >
                            <img src={photoSrc(photo.thumbUrl)} alt="" loading="lazy" className="h-full w-full object-cover" />
                        </button>
                        {photo.id === profileId && (
                            <span
                                className="pointer-events-none absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-sm font-bold text-primary-600 shadow-ds-xs"
                                data-testid="pet-gallery-profile-badge"
                            >
                                <Star size={14} weight="fill" aria-hidden="true" />
                                Profil
                            </span>
                        )}
                    </li>
                ))}
            </ul>

            {open !== null && photos[open] && (
                <PhotoViewer
                    pet={pet}
                    photos={photos}
                    index={open}
                    profileId={profileId}
                    onIndex={setOpen}
                    onClose={() => setOpen(null)}
                    onDeleted={(photoId, next) => {
                        const remaining = photos.filter((item) => item.id !== photoId);
                        setPhotos(remaining);
                        changed(next);
                        setOpen(remaining.length === 0 ? null : Math.min(open, remaining.length - 1));
                        addToast({ message: "Photo supprimée.", type: "success" });
                    }}
                    onProfile={(next) => {
                        changed(next);
                        addToast({ message: `C'est la photo de profil de ${pet.name}.`, type: "success" });
                    }}
                />
            )}
        </div>
    );
};

interface PhotoViewerProps {
    pet: Pet;
    photos: PetPhoto[];
    index: number;
    profileId: string | null;
    onIndex: (index: number) => void;
    onClose: () => void;
    onDeleted: (photoId: string, pet: Pet) => void;
    onProfile: (pet: Pet) => void;
}

const PhotoViewer: React.FC<PhotoViewerProps> = ({ pet, photos, index, profileId, onIndex, onClose, onDeleted, onProfile }) => {
    const photo = photos[index];
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const isProfile = photo.id === profileId;
    const closeButton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        setConfirming(false);
        setError(null);
    }, [photo.id]);

    useEffect(() => {
        closeButton.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
            if (event.key === "ArrowLeft" && index > 0) onIndex(index - 1);
            if (event.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [index, photos.length, onClose, onIndex]);

    const act = async (action: () => Promise<void>) => {
        setBusy(true);
        setError(null);
        try {
            await action();
        } catch (exception) {
            setError(photoErrorMessage(exception));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Photo ${index + 1} sur ${photos.length} de ${pet.name}`}
            data-testid="pet-photo-viewer"
            className="fixed inset-0 z-[70] flex flex-col bg-[#1E2420]/95 text-white"
        >
            <div className="flex items-center justify-between px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
                <span className="text-base font-semibold" data-testid="pet-photo-position">
                    {index + 1} / {photos.length}
                </span>
                <button
                    ref={closeButton}
                    type="button"
                    onClick={onClose}
                    data-testid="pet-photo-close"
                    aria-label="Fermer"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                >
                    <X size={24} weight="bold" aria-hidden="true" />
                </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
                <img
                    src={photoSrc(photo.url)}
                    alt={`${pet.name}, ${index + 1} sur ${photos.length}`}
                    data-testid="pet-photo-large"
                    className="max-h-full max-w-full rounded-lg object-contain"
                />
                {index > 0 && (
                    <button
                        type="button"
                        onClick={() => onIndex(index - 1)}
                        aria-label="Photo précédente"
                        data-testid="pet-photo-previous"
                        className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40"
                    >
                        <CaretLeft size={24} weight="bold" aria-hidden="true" />
                    </button>
                )}
                {index < photos.length - 1 && (
                    <button
                        type="button"
                        onClick={() => onIndex(index + 1)}
                        aria-label="Photo suivante"
                        data-testid="pet-photo-next"
                        className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40"
                    >
                        <CaretRight size={24} weight="bold" aria-hidden="true" />
                    </button>
                )}
            </div>

            <div className="space-y-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                {error && (
                    <p role="alert" className="text-base font-semibold text-red-200">
                        {error}
                    </p>
                )}
                {confirming ? (
                    <div className="flex flex-col gap-2" data-testid="pet-photo-confirm">
                        <p className="text-base font-semibold">Supprimer cette photo ? Elle disparaît pour tout le foyer.</p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                    act(async () => {
                                        onDeleted(photo.id, await petPhotoService.remove(pet.id, photo.id));
                                    })
                                }
                                data-testid="pet-photo-delete-confirm"
                                className="min-h-[44px] flex-1 rounded-full bg-red-600 px-4 text-base font-semibold text-white disabled:opacity-60"
                            >
                                {busy ? "Suppression…" : "Oui, supprimer"}
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirming(false)}
                                className="min-h-[44px] flex-1 rounded-full bg-white/15 px-4 text-base font-semibold text-white"
                            >
                                Annuler
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex gap-2">
                        {isProfile ? (
                            <span
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-white/10 px-4 text-base font-semibold"
                                data-testid="pet-photo-is-profile"
                            >
                                <Star size={18} weight="fill" aria-hidden="true" />
                                Photo de profil
                            </span>
                        ) : (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                    act(async () => {
                                        onProfile(await petPhotoService.chooseProfile(pet.id, photo.id));
                                    })
                                }
                                data-testid="pet-photo-make-profile"
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 text-base font-semibold text-[#1E2420] disabled:opacity-60"
                            >
                                <Star size={18} aria-hidden="true" />
                                Photo de profil
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setConfirming(true)}
                            data-testid="pet-photo-delete"
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white/15 px-4 text-base font-semibold"
                        >
                            <Trash size={18} aria-hidden="true" />
                            Supprimer
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PetGalleryTab;
