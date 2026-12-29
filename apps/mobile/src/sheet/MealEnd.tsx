import type { LeftoverProposal, SheetMealPet } from "@gastonapp/shared/types/sheet";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { leftoverService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { BottomSheet } from "@/ui/BottomSheet";
import { Icon } from "@/ui/Icon";
import { Body, Button, Notice } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";
import { ReminderProposal } from "./ReminderProposal";

interface MealEndProps {
    mealLabel: string;
    pets: SheetMealPet[];
    onClose: () => void;
    onSaved: () => void;
}

/** Fin du repas : qui n'a pas tout mangé. Demande le réseau, car l'API propose un rappel en retour. */
export const MealEnd = ({ mealLabel, pets, onClose, onSaved }: MealEndProps) => {
    // La liste est figée à l'ouverture : la feuille se relit derrière.
    const [shown] = useState(pets);
    const [left, setLeft] = useState<number[]>(() => pets.filter((pet) => pet.unfinished).map((pet) => pet.schedule_id));
    const [result, setResult] = useState<{ proposal: LeftoverProposal | null } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const meal = mealLabel.toLowerCase();
    const eaten = shown.length - left.length;

    const toggle = (id: number) => setLeft((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

    const save = async () => {
        setBusy(true);
        setError(null);
        try {
            const proposal = await leftoverService.markUnfinished({
                schedule_ids: left,
                eaten_schedule_ids: shown.map((pet) => pet.schedule_id),
            });
            setResult({ proposal });
            onSaved();
        } catch (failure) {
            setError(errorText(failure, "Le repas n'a pas pu être enregistré. Réessayez."));
        }
        setBusy(false);
    };

    return (
        <BottomSheet title={`Fin du repas du ${meal}`} onClose={onClose} testID="meal-end">
            {result ? (
                <>
                    <Notice>
                        {`Repas du ${meal} noté${result.proposal ? `, sauf ${result.proposal.pet_names.join(" et ")} : pas fini.` : " : tous ont mangé."}`}
                    </Notice>
                    {result.proposal && <ReminderProposal proposal={result.proposal} onSaved={onSaved} onRefused={onClose} />}
                    <Button kind="outline" label="Terminer" onPress={onClose} />
                </>
            ) : (
                <>
                    <Body muted>Touchez les animaux qui n&apos;ont pas tout fini. Les autres sont notés « mangé ».</Body>
                    {shown.map((pet) => {
                        const unfinished = left.includes(pet.schedule_id);
                        return (
                            <Pressable
                                key={pet.schedule_id}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: unfinished }}
                                accessibilityLabel={`${pet.name} n'a pas tout fini`}
                                onPress={() => toggle(pet.schedule_id)}
                                style={[styles.pet, unfinished && styles.petLeft]}
                            >
                                <Text style={[styles.name, unfinished && styles.left]}>{pet.name}</Text>
                                <Icon name={unfinished ? "HourglassMedium" : "Check"} size={20} color={unfinished ? colors.mou : colors.sauge} />
                                <Text style={[styles.state, unfinished && styles.left]}>{unfinished ? "Pas fini" : "Mangé"}</Text>
                            </Pressable>
                        );
                    })}
                    {error && <Notice tone="danger">{error}</Notice>}
                    <Button
                        label={left.length === 0 ? "Tous ont mangé" : `Enregistrer : ${eaten} mangé${eaten > 1 ? "s" : ""}, ${left.length} pas fini${left.length > 1 ? "s" : ""}`}
                        onPress={save}
                        disabled={busy}
                    />
                </>
            )}
        </BottomSheet>
    );
};

const styles = StyleSheet.create({
    pet: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 52, borderRadius: 16, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14 },
    petLeft: { borderColor: colors.mou, backgroundColor: colors.mouSoft },
    name: { flex: 1, fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
    state: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
    left: { color: colors.mou },
});
