import { photoErrorMessage } from "@gastonapp/shared/api/pets";
import type { HouseholdPet, PetPhoto } from "@gastonapp/shared/types/pet";
import { useCallback, useEffect, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { petPhotoService, photoUri } from "@/api/client";
import { Problem, SmallButton } from "@/ui/form";
import { Icon } from "@/ui/Icon";
import { Body, Button, Notice } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";
import { PhotoRefused, type PhotoSource, pickPhotos } from "./pickPhotos";

export const photoProblem = (failure: unknown): string => (failure instanceof PhotoRefused ? failure.message : photoErrorMessage(failure));

interface PetPhotosProps {
    pet: HouseholdPet;
    onPetChanged: (pet: HouseholdPet) => void;
}

export const PetPhotos = ({ pet, onPetChanged }: PetPhotosProps) => {
    const [photos, setPhotos] = useState<PetPhoto[] | null>(null);
    const [open, setOpen] = useState<number | null>(null);
    const [sending, setSending] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const profileId = pet.photo?.id ?? null;

    const load = useCallback(
        () =>
            petPhotoService
                .list(pet.id)
                .then((gallery) => {
                    setPhotos(gallery.data);
                    setError(null);
                })
                .catch((failure) => setError(photoProblem(failure))),
        [pet.id],
    );

    useEffect(() => {
        load();
    }, [load]);

    const add = async (source: PhotoSource) => {
        setMessage(null);
        setError(null);
        let added = 0;
        try {
            const picked = await pickPhotos(source, true);
            for (const photo of picked) {
                setSending(picked.length > 1 ? `Envoi de la photo ${added + 1} sur ${picked.length}…` : "Envoi de la photo…");
                const { data, pet: changed } = await petPhotoService.add(pet.id, photo);
                setPhotos((current) => [data, ...(current ?? [])]);
                onPetChanged(changed);
                added += 1;
            }
        } catch (failure) {
            setError(photoProblem(failure));
        }
        setSending(null);
        if (added > 0) setMessage(added > 1 ? `${added} photos ajoutées.` : "Photo ajoutée.");
    };

    return (
        <View style={styles.gallery}>
            <View style={styles.actions}>
                <SmallButton icon="Camera" label="Prendre une photo" onPress={() => add("camera")} disabled={!!sending} />
                <SmallButton icon="Images" label="Choisir des photos" onPress={() => add("library")} disabled={!!sending} />
            </View>
            {sending && <Notice>{sending}</Notice>}
            {message && <Notice>{message}</Notice>}
            <Problem>{error}</Problem>
            {error && !photos && <Button kind="link" label="Réessayer" onPress={load} />}
            {photos?.length === 0 && <Body muted>Aucune photo de {pet.name} pour l&apos;instant.</Body>}
            <View style={styles.grid}>
                {photos?.map((photo, index) => (
                    <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={`Voir la photo ${index + 1} de ${pet.name} en grand`} onPress={() => setOpen(index)} style={styles.cell}>
                        <Image source={{ uri: photoUri(photo.thumbUrl) }} style={styles.thumb} />
                        {photo.id === profileId && (
                            <View style={styles.badge}>
                                <Icon name="Star" size={14} color={colors.white} />
                                <Text style={styles.badgeText}>Profil</Text>
                            </View>
                        )}
                    </Pressable>
                ))}
            </View>
            {photos && open !== null && photos[open] && (
                <PhotoViewer
                    key={photos[open].id}
                    pet={pet}
                    photo={photos[open]}
                    index={open}
                    count={photos.length}
                    onIndex={setOpen}
                    onClose={() => setOpen(null)}
                    onProfile={onPetChanged}
                    onDeleted={(changed) => {
                        const left = photos.filter((item) => item.id !== photos[open].id);
                        setPhotos(left);
                        setOpen(left.length === 0 ? null : Math.min(open, left.length - 1));
                        onPetChanged(changed);
                        setMessage("Photo supprimée.");
                    }}
                />
            )}
        </View>
    );
};

interface PhotoViewerProps {
    pet: HouseholdPet;
    photo: PetPhoto;
    index: number;
    count: number;
    onIndex: (index: number) => void;
    onClose: () => void;
    onProfile: (pet: HouseholdPet) => void;
    onDeleted: (pet: HouseholdPet) => void;
}

const PhotoViewer = ({ pet, photo, index, count, onIndex, onClose, onProfile, onDeleted }: PhotoViewerProps) => {
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const run = async (work: () => Promise<void>) => {
        setBusy(true);
        setError(null);
        try {
            await work();
        } catch (failure) {
            setError(photoProblem(failure));
        }
        setBusy(false);
    };

    return (
        <Modal animationType="fade" onRequestClose={onClose} supportedOrientations={["portrait", "landscape"]}>
            <SafeAreaView style={styles.viewer} testID="photo-viewer">
                <View style={styles.bar}>
                    <Body>{`${index + 1} / ${count}`}</Body>
                    <SmallButton icon="X" label="Fermer" onPress={onClose} />
                </View>
                <Image source={{ uri: photoUri(photo.url) }} accessibilityLabel={`${pet.name}, photo ${index + 1} sur ${count}`} resizeMode="contain" style={styles.large} />
                <View style={styles.bar}>
                    <SmallButton icon="CaretLeft" label="Précédente" disabled={index === 0} onPress={() => onIndex(index - 1)} />
                    <SmallButton icon="CaretRight" label="Suivante" disabled={index === count - 1} onPress={() => onIndex(index + 1)} />
                </View>
                <Problem>{error}</Problem>
                {confirming ? (
                    <>
                        <Body>Supprimer cette photo ? Elle disparaît pour tout le foyer.</Body>
                        <View style={styles.actions}>
                            <SmallButton danger icon="Trash" label="Oui, supprimer" disabled={busy} onPress={() => run(async () => onDeleted(await petPhotoService.remove(pet.id, photo.id)))} />
                            <SmallButton label="Annuler" disabled={busy} onPress={() => setConfirming(false)} />
                        </View>
                    </>
                ) : (
                    <View style={styles.actions}>
                        {photo.id === pet.photo?.id ? (
                            <SmallButton icon="Star" label="Retirer du profil" disabled={busy} onPress={() => run(async () => onProfile(await petPhotoService.removeProfile(pet.id)))} />
                        ) : (
                            <SmallButton icon="Star" label="Mettre en photo de profil" disabled={busy} onPress={() => run(async () => onProfile(await petPhotoService.chooseProfile(pet.id, photo.id)))} />
                        )}
                        <SmallButton danger icon="Trash" label="Supprimer" disabled={busy} onPress={() => setConfirming(true)} />
                    </View>
                )}
            </SafeAreaView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    gallery: { gap: 10 },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    cell: { width: 104, height: 104, borderRadius: 16, overflow: "hidden", backgroundColor: colors.line },
    thumb: { width: "100%", height: "100%" },
    badge: { position: "absolute", left: 4, bottom: 4, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 10, backgroundColor: colors.sauge, paddingHorizontal: 6 },
    badgeText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.white },
    viewer: { flex: 1, backgroundColor: colors.bg, padding: 12, gap: 10 },
    bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    large: { flex: 1, width: "100%" },
});
