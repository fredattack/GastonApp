import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { petAgeText, speciesLabel } from "@gastonapp/shared/utils/pets";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { PetAvatar } from "@/pets/PetAvatar";
import { usePets } from "@/pets/usePets";
import { InfoCard, Line, Strong } from "@/ui/cards";
import { SmallButton } from "@/ui/form";
import { Body, Button, Card, Field, Notice, Title } from "@/ui/kit";
import { Page } from "@/ui/Page";
import { colors } from "@/ui/theme";

/** À partir de ce nombre d'animaux, chercher va plus vite que faire défiler. */
const SEARCH_FROM = 8;

const describe = (pet: HouseholdPet): string =>
    [pet.breed || speciesLabel(pet.species), petAgeText(pet.birthDate, undefined, pet.birthDateIsApproximate), pet.isActive ? null : "inactif"].filter(Boolean).join(" · ");

const PetsScreen = () => {
    const router = useRouter();
    const { pets, error, reload } = usePets();
    const [search, setSearch] = useState("");
    const wanted = search.trim().toLowerCase();
    const shown = (pets ?? []).filter((pet) => `${pet.name} ${pet.breed ?? ""}`.toLowerCase().includes(wanted));
    const add = () => router.push("/animal/nouveau");

    return (
        <Page
            title="Animaux"
            subtitle={pets ? `${pets.length} ${pets.length > 1 ? "animaux" : "animal"}` : " "}
            action={pets && pets.length > 0 ? <SmallButton icon="Plus" label="Ajouter" accessibilityLabel="Ajouter un animal" onPress={add} /> : undefined}
            onRefresh={reload}
            testID="pets-screen"
        >
            {error && <Notice tone="danger">{error}</Notice>}
            {error && !pets && <Button label="Réessayer" onPress={reload} />}
            {!pets && !error && <ActivityIndicator accessibilityLabel="Chargement des animaux" size="large" color={colors.sauge} />}
            {pets?.length === 0 && (
                <Card>
                    <Title>Pas encore d&apos;animal</Title>
                    <Body muted>Parlez-en à Gaston : il remplit les fiches à votre place. Vous pouvez aussi les écrire vous-même.</Body>
                    <Button label="Commencer avec Gaston" onPress={() => router.push("/bienvenue")} />
                    <Button kind="outline" label="Ajouter un animal" onPress={add} />
                </Card>
            )}
            {pets && pets.length >= SEARCH_FROM && <Field label="Chercher un animal" value={search} onChangeText={setSearch} autoCorrect={false} />}
            {shown.map((pet) => (
                <InfoCard key={pet.id} accessibilityLabel={`${pet.name}, ${describe(pet)}`} onPress={() => router.push(`/animal/${pet.id}`)}>
                    <View style={styles.row}>
                        <PetAvatar name={pet.name} species={pet.species} src={pet.photo?.thumbUrl} />
                        <View style={styles.fill}>
                            <Strong>{pet.name}</Strong>
                            <Line>{describe(pet)}</Line>
                        </View>
                    </View>
                </InfoCard>
            ))}
            {pets && pets.length > 0 && shown.length === 0 && <Body muted>Aucun animal à ce nom.</Body>}
        </Page>
    );
};

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: 12 }, fill: { flex: 1 } });

export default PetsScreen;
