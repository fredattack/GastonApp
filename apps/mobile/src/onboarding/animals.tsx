import type { DraftPet, OnboardingSpecies } from "@gastonapp/shared/types/onboarding";
import { detailText, groupsOf, MAX_PER_SPECIES, petsOf, presentSpecies, SPECIES_ORDER } from "@gastonapp/shared/utils/onboarding";
import type { OnboardingEngine } from "@gastonapp/shared/utils/onboardingEngine";
import { StyleSheet, Text, View } from "react-native";
import { PetAvatar } from "@/pets/PetAvatar";
import { Line, Strong } from "@/ui/cards";
import { IconButton, SmallButton } from "@/ui/form";
import { Icon } from "@/ui/Icon";
import { Field } from "@/ui/kit";
import { useStacked } from "@/ui/textSize";
import { colors, fonts } from "@/ui/theme";
import { Row, Rows } from "./bits";

const ICONS = { dog: "Dog", cat: "Cat" } as const;
const LABELS = { dog: "Chiens", cat: "Chats" };
const ONE = { dog: "chien", cat: "chat" };

/** Combien de chiens, combien de chats. */
export const Steppers = ({ pets, onCount }: { pets: DraftPet[]; onCount: (species: OnboardingSpecies, count: number) => void }) => (
    <View>
        {SPECIES_ORDER.map((species) => {
            const count = petsOf(pets, species).length;
            return (
                <View key={species} style={styles.stepper}>
                    <PetAvatar name="" species={species} size={40} />
                    <Text style={[styles.name, styles.fill]}>{LABELS[species]}</Text>
                    <View style={styles.round}>
                        <IconButton icon="Minus" label={`Un ${ONE[species]} de moins`} disabled={count === 0} onPress={() => onCount(species, count - 1)} />
                    </View>
                    <Text accessibilityLabel={`${count} ${ONE[species]}${count > 1 ? "s" : ""}`} style={styles.count}>
                        {count}
                    </Text>
                    <View style={styles.round}>
                        <IconButton icon="Plus" label={`Un ${ONE[species]} de plus`} disabled={count >= MAX_PER_SPECIES} onPress={() => onCount(species, count + 1)} />
                    </View>
                </View>
            );
        })}
    </View>
);

/** Les races et leur nombre, avant les noms. */
export const BreedCounts = ({ pets, species }: { pets: DraftPet[]; species: OnboardingSpecies }) => (
    <Rows>
        {groupsOf(pets, species).map((group) => (
            <Row key={group.label}>
                <Icon name={ICONS[species]} color={colors.sauge} />
                <Text style={[styles.name, styles.fill]}>{group.label}</Text>
                <Text style={styles.name}>{group.pets.length}</Text>
            </Row>
        ))}
    </Rows>
);

/** Les noms, rangés par race. Un nom se corrige d'un appui. */
export const NameGroups = ({ pets, species, onPet }: { pets: DraftPet[]; species: OnboardingSpecies; onPet: (pet: DraftPet) => void }) => (
    <Rows>
        {groupsOf(pets, species).map((group) => (
            <View key={group.label} style={styles.group}>
                <View style={styles.groupTitle}>
                    <Icon name={ICONS[species]} color={colors.sauge} />
                    <Text style={[styles.name, styles.fill]}>{group.label}</Text>
                    <Text style={styles.name}>{group.pets.length}</Text>
                </View>
                <View style={styles.names}>
                    {group.pets.map((pet) => (
                        <SmallButton key={pet.key} vacant={!pet.name} label={pet.name ?? "Un nom manque"} accessibilityLabel={pet.name ? `Corriger ${pet.name}` : "Écrire le nom qui manque"} onPress={() => onPet(pet)} />
                    ))}
                </View>
            </View>
        ))}
    </Rows>
);

/** Le sexe et l'âge de chacun. */
export const Details = ({ pets, onPet }: { pets: DraftPet[]; onPet: (pet: DraftPet) => void }) => (
    <Rows>
        {pets.map((pet) => {
            const name = pet.name ?? (pet.species === "dog" ? "Chien sans nom" : "Chat sans nom");
            return (
                <Row key={pet.key} accessibilityLabel={`${name}, ${detailText(pet)}`} onPress={() => onPet(pet)}>
                    <View style={styles.fill}>
                        <Strong>{name}</Strong>
                        <Line>{detailText(pet)}</Line>
                    </View>
                    <Icon name="PencilSimple" color={colors.sauge} />
                </Row>
            );
        })}
    </Rows>
);

/** Tous les animaux avant de créer leurs fiches. */
export const ReviewGroups = ({ pets, onGroup }: { pets: DraftPet[]; onGroup: (group: DraftPet[]) => void }) => (
    <Rows>
        {presentSpecies(pets).flatMap((species) =>
            groupsOf(pets, species).map((group) => {
                const names = group.pets.map((pet) => pet.name ?? "sans nom").join(", ");
                return (
                    <Row key={`${species}-${group.label}`} accessibilityLabel={`Corriger ${group.label} : ${names}`} onPress={() => onGroup(group.pets)}>
                        <Icon name={ICONS[species]} color={colors.sauge} />
                        <View style={styles.fill}>
                            <Strong>
                                {group.label}, {group.pets.length}
                            </Strong>
                            <Line>{names}</Line>
                        </View>
                        <Icon name="PencilSimple" color={colors.sauge} />
                    </Row>
                );
            }),
        )}
    </Rows>
);

export const Portraits = ({ pets }: { pets: DraftPet[] }) => (
    <View style={styles.portraits}>
        {pets.map((pet) => (
            <View key={pet.key} style={styles.portrait}>
                <PetAvatar name={pet.name ?? ""} species={pet.species} size={48} />
                <Text style={[styles.name, styles.center]}>{pet.name}</Text>
            </View>
        ))}
    </View>
);

/** Sans l'assistant : un nom et une race par ligne. */
export const ManualRows = ({ pets, species, engine }: { pets: DraftPet[]; species: OnboardingSpecies; engine: OnboardingEngine }) => {
    const own = petsOf(pets, species);
    const stacked = useStacked();
    if (own.length === 0) return null;
    return (
        <>
            <Strong>
                {LABELS[species]}
                {own.length > 1 && `, 1 à ${own.length}`}
            </Strong>
            {own.map((pet, index) => (
                <View key={pet.key} style={[styles.pair, stacked && styles.stacked]}>
                    <View style={!stacked && styles.fill}>
                        <Field label="Nom" accessibilityLabel={`Nom, ${ONE[species]} ${index + 1}`} value={pet.name ?? ""} maxLength={50} autoCorrect={false} onChangeText={(name) => engine.typeName(pet.key, name)} />
                    </View>
                    <View style={!stacked && styles.fill}>
                        <Field label="Race (facultatif)" accessibilityLabel={`Race, ${ONE[species]} ${index + 1}`} value={pet.breed ?? ""} maxLength={50} onChangeText={(breed) => engine.editPet(pet.key, { breed: breed || null })} />
                    </View>
                </View>
            ))}
            <Line>La race de l&apos;animal précédent est reprise. Seul le nom est obligatoire.</Line>
        </>
    );
};

const styles = StyleSheet.create({
    fill: { flex: 1 },
    center: { textAlign: "center" },
    stepper: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 56 },
    round: { borderRadius: 24, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
    count: { minWidth: 32, textAlign: "center", fontFamily: fonts.bold, fontSize: 22, color: colors.ink, fontVariant: ["tabular-nums"] },
    name: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, color: colors.ink },
    group: { gap: 8, padding: 12 },
    groupTitle: { flexDirection: "row", alignItems: "center", gap: 8 },
    names: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    portraits: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" },
    portrait: { minWidth: 72, alignItems: "center", gap: 4 },
    pair: { flexDirection: "row", gap: 8 },
    stacked: { flexDirection: "column" },
});
