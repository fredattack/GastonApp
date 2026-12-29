import type { Treatment } from "@gastonapp/shared/types/care";
import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { houseToday, isFinished, mealsText, periodText } from "@gastonapp/shared/utils/care";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { careService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { TreatmentEditor } from "@/care/TreatmentEditor";
import { useTreatments } from "@/care/useTreatments";
import { Heading, InfoCard, Line, Strong } from "@/ui/cards";
import { Problem, SmallButton } from "@/ui/form";
import { Body, Button, Notice } from "@/ui/kit";
import { colors } from "@/ui/theme";

export const PetCare = ({ pet }: { pet: HouseholdPet }) => {
    const { treatments, failed, reload } = useTreatments();
    const [editing, setEditing] = useState<{ treatment?: Treatment } | null>(null);
    const [stopping, setStopping] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [showFinished, setShowFinished] = useState(false);
    const today = houseToday();
    const own = (treatments ?? []).filter((treatment) => treatment.pet_id === pet.id);
    const current = own.filter((treatment) => !isFinished(treatment, today));
    const finished = own.filter((treatment) => isFinished(treatment, today));

    const stop = async (treatment: Treatment) => {
        setBusy(true);
        setError(null);
        try {
            await careService.update(treatment.id, { ends_on: today, is_active: false });
            setMessage(`Le traitement ${treatment.medication} de ${pet.name} est arrêté.`);
            setStopping(null);
            await reload();
        } catch (failure) {
            setError(errorText(failure, "Le traitement n'a pas pu être arrêté. Réessayez."));
        }
        setBusy(false);
    };

    const card = (treatment: Treatment, ended: boolean) => (
        <InfoCard key={treatment.id} testID={`treatment-${treatment.id}`}>
            <Strong>
                {treatment.medication}
                {!ended && !treatment.is_active ? " (suspendu)" : ""}
            </Strong>
            <Line>
                {treatment.dose || "une dose"} · {mealsText(treatment)}
            </Line>
            {treatment.instructions && <Line>{treatment.instructions}</Line>}
            <Line>{periodText(treatment)}</Line>
            <View style={styles.actions}>
                {stopping === treatment.id ? (
                    <>
                        <SmallButton danger label="Oui, arrêter aujourd'hui" disabled={busy} onPress={() => stop(treatment)} />
                        <SmallButton label="Non" disabled={busy} onPress={() => setStopping(null)} />
                    </>
                ) : (
                    <>
                        <SmallButton icon="PencilSimple" label="Modifier" accessibilityLabel={`Modifier le traitement ${treatment.medication}`} onPress={() => setEditing({ treatment })} />
                        {!ended && <SmallButton label="Arrêter" accessibilityLabel={`Arrêter le traitement ${treatment.medication}`} onPress={() => setStopping(treatment.id)} />}
                    </>
                )}
            </View>
        </InfoCard>
    );

    return (
        <>
            {message && <Notice>{message}</Notice>}
            <Problem>{error}</Problem>
            {failed && (
                <InfoCard tone="danger" onPress={reload}>
                    <Strong danger>Les traitements n&apos;ont pas pu être chargés. Touchez pour réessayer.</Strong>
                </InfoCard>
            )}
            {!treatments && !failed && <ActivityIndicator accessibilityLabel="Chargement des traitements" size="large" color={colors.sauge} />}
            {treatments && current.length === 0 && <Body muted>Aucun traitement en cours pour {pet.name}.</Body>}
            {current.map((treatment) => card(treatment, false))}
            <Button label="Ajouter un traitement" onPress={() => setEditing({})} />
            {finished.length > 0 && <Button kind="link" label={showFinished ? "Masquer les traitements finis" : `Traitements finis (${finished.length})`} onPress={() => setShowFinished(!showFinished)} />}
            {showFinished && <Heading>Traitements finis</Heading>}
            {showFinished && finished.map((treatment) => card(treatment, true))}
            {editing && (
                <TreatmentEditor
                    pets={[pet]}
                    treatment={editing.treatment}
                    onClose={() => setEditing(null)}
                    onSaved={(text) => {
                        setMessage(text);
                        reload();
                    }}
                />
            )}
        </>
    );
};

const styles = StyleSheet.create({ actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 } });
