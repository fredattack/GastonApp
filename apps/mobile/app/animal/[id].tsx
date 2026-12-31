import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { petAgeText, speciesLabel } from "@gastonapp/shared/utils/pets";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { petPhotoService, petService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { PetAvatar } from "@/pets/PetAvatar";
import { PetCare } from "@/pets/PetCare";
import { PetForm } from "@/pets/PetForm";
import { PetMenu } from "@/pets/PetMenu";
import { PetPhotos, photoProblem } from "@/pets/PetPhotos";
import { type PhotoSource, pickPhotos } from "@/pets/pickPhotos";
import { usePets } from "@/pets/usePets";
import { useSheet } from "@/sheet/SheetProvider";
import { Chip, Problem, SmallButton } from "@/ui/form";
import { Body, Button, Card, Notice, Title } from "@/ui/kit";
import { NoticeBar } from "@/ui/NoticeBar";
import { Page } from "@/ui/Page";
import { colors } from "@/ui/theme";

const TABS = [
    { key: "infos", label: "Infos" },
    { key: "menu", label: "Menu" },
    { key: "soins", label: "Soins" },
    { key: "photos", label: "Photos" },
];

const PetScreen = () => {
    const router = useRouter();
    const params = useLocalSearchParams<{ id: string; onglet?: string }>();
    const id = Number(params.id);
    const { pets, error, reload, replace } = usePets();
    const sheet = useSheet({ petId: id });
    const [tab, setTab] = useState(TABS.some((item) => item.key === params.onglet) ? params.onglet : "infos");
    const [message, setMessage] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [confirming, setConfirming] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const pet = pets?.find((item) => item.id === id);
    const back = () => (router.canGoBack() ? router.back() : router.replace("/animaux"));

    const changeProfile = async (source: PhotoSource) => {
        setPhotoError(null);
        try {
            const [photo] = await pickPhotos(source);
            if (!photo) return;
            setSending(true);
            replace((await petPhotoService.add(id, photo, true)).pet);
        } catch (failure) {
            setPhotoError(photoProblem(failure));
        } finally {
            setSending(false);
        }
    };

    const remove = async (target: HouseholdPet) => {
        setDeleteError(null);
        try {
            await petService.remove(target.id);
            back();
        } catch (failure) {
            setDeleteError(errorText(failure, "L'animal n'a pas pu être supprimé. Réessayez."));
        }
    };

    if (!pet) {
        return (
            <Page title="Animal" onBack={back} testID="pet-screen">
                {!pets && !error && <ActivityIndicator accessibilityLabel="Chargement de l'animal" size="large" color={colors.sauge} />}
                {error && <Notice tone="danger">{error}</Notice>}
                {error && <Button label="Réessayer" onPress={reload} />}
                {pets && <Body>Cet animal n&apos;est plus dans votre foyer.</Body>}
            </Page>
        );
    }

    return (
        <Page
            title={pet.name}
            subtitle={[pet.breed || speciesLabel(pet.species), petAgeText(pet.birthDate, undefined, pet.birthDateIsApproximate)].filter(Boolean).join(" · ")}
            onBack={back}
            onRefresh={() => Promise.all([reload(), sheet.engine.load()])}
            footer={<NoticeBar notice={sheet.state.notice} onDismiss={sheet.engine.dismissNotice} />}
            testID="pet-screen"
        >
            <View style={styles.profile}>
                <PetAvatar name={pet.name} species={pet.species} src={pet.photo?.url} size={88} />
                {tab !== "photos" && (
                    <View style={styles.photoActions}>
                        <SmallButton icon="Camera" label={sending ? "Envoi…" : "Prendre une photo"} disabled={sending} onPress={() => changeProfile("camera")} />
                        <SmallButton icon="Images" label={pet.photo ? "Changer la photo" : "Choisir une photo"} disabled={sending} onPress={() => changeProfile("library")} />
                    </View>
                )}
            </View>
            <Problem>{photoError}</Problem>
            <View accessibilityRole="radiogroup" style={styles.tabs}>
                {TABS.map((item) => (
                    <Chip key={item.key} single label={item.label} on={tab === item.key} onPress={() => setTab(item.key)} />
                ))}
            </View>

            {tab === "infos" && (
                <>
                    {message && <Notice>{message}</Notice>}
                    <Card>
                        <PetForm
                            pet={pet}
                            onSaved={(saved) => {
                                replace(saved);
                                setMessage(`La fiche de ${saved.name} est enregistrée.`);
                            }}
                        />
                    </Card>
                    {!confirming && <Button kind="dangerOutline" label={`Supprimer ${pet.name}`} onPress={() => setConfirming(true)} />}
                    {confirming && (
                        <Card>
                            <Title>Supprimer {pet.name} ?</Title>
                            <Body>Ses menus, ses repas cochés, ses traitements et ses poids partent avec sa fiche, pour tout le foyer. On ne pourra pas revenir en arrière.</Body>
                            <Problem>{deleteError}</Problem>
                            <Button kind="danger" label="Oui, supprimer pour de bon" onPress={() => remove(pet)} />
                            <Button kind="link" label="Annuler" onPress={() => setConfirming(false)} />
                        </Card>
                    )}
                </>
            )}
            {tab === "menu" && <PetMenu pet={pet} sheet={sheet} />}
            {tab === "soins" && <PetCare pet={pet} />}
            {tab === "photos" && <PetPhotos pet={pet} onPetChanged={replace} />}
        </Page>
    );
};

const styles = StyleSheet.create({
    profile: { flexDirection: "row", alignItems: "center", gap: 12 },
    photoActions: { flex: 1, alignItems: "flex-start", gap: 6 },
    tabs: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});

export default PetScreen;
