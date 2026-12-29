import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { foodTone, formatGrams, SLOT_LABELS, sortLines } from "@gastonapp/shared/utils/sheet";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { type MenuDialog, MenuDialogs } from "@/sheet/MenuDialogs";
import type { useSheet } from "@/sheet/SheetProvider";
import { InfoCard, Line, Strong } from "@/ui/cards";
import { SmallButton } from "@/ui/form";
import { Body, Button, Card, Title } from "@/ui/kit";
import { colors, fonts, tones } from "@/ui/theme";

/** Les menus d'un animal : les mêmes que sur la feuille, vus de sa fiche. */
export const PetMenu = ({ pet, sheet: { state, engine } }: { pet: HouseholdPet; sheet: ReturnType<typeof useSheet> }) => {
    const router = useRouter();
    const [dialog, setDialog] = useState<MenuDialog | null>(null);
    const { sheet, status, offline } = state;

    if (status === "error") {
        return (
            <Card>
                <Title>{offline ? "Pas de réseau" : "Le menu n'a pas pu être chargé"}</Title>
                <Body muted>Le menu de {pet.name} n&apos;a pas disparu.</Body>
                <Button label="Réessayer" onPress={engine.load} />
            </Card>
        );
    }
    if (!sheet) return <ActivityIndicator accessibilityLabel="Chargement du menu" size="large" color={colors.sauge} />;

    const lines = sortLines(sheet.lines, "manual").sort((a, b) => Number(b.is_active) - Number(a.is_active));
    const active = lines.filter((line) => line.is_active);

    return (
        <>
            {lines.length === 0 && (
                <Card>
                    <Title>{pet.name} n&apos;a pas encore de menu</Title>
                    <Body muted>Sans menu, {pet.name} n&apos;apparaît pas sur la feuille des repas.</Body>
                </Card>
            )}
            {lines.map((line) => (
                <InfoCard key={line.id} testID={`pet-menu-${line.id}`}>
                    <View style={styles.head}>
                        <Text style={[styles.food, tones[foodTone(line.food_key)]]}>{line.food_type.toLowerCase()}</Text>
                        {!line.is_active && <Line>suspendu</Line>}
                    </View>
                    {line.meals.map((meal) => (
                        <Strong key={meal.slot}>
                            {SLOT_LABELS[meal.slot] ?? meal.label} : {formatGrams(meal.quantity)}
                        </Strong>
                    ))}
                    {line.note && <Line>{line.note}</Line>}
                    <View style={styles.head}>
                        <SmallButton icon="PencilSimple" label="Modifier" accessibilityLabel={`Modifier le menu ${line.food_type.toLowerCase()} de ${pet.name}`} onPress={() => setDialog({ kind: "actions", lineId: line.id })} />
                    </View>
                </InfoCard>
            ))}
            {active.length > 1 && <Body>En tout : {formatGrams(sheet.totals.all)} par jour.</Body>}
            <Button label={lines.length === 0 ? "Créer son menu" : "Ajouter un menu"} onPress={() => setDialog({ kind: "create" })} />
            <Button kind="outline" label="Le dire à l'assistant" onPress={() => router.push({ pathname: "/assistant", params: { animal: pet.name } })} />
            {dialog && (
                <MenuDialogs dialog={dialog} state={state} engine={engine} forPet={{ id: pet.id, name: pet.name, species: pet.species }} onDialog={setDialog} />
            )}
        </>
    );
};

const styles = StyleSheet.create({
    head: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginVertical: 2 },
    food: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, borderRadius: 6, overflow: "hidden", paddingHorizontal: 8 },
});
