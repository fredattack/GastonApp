import type { LeftoverProposal, LeftoverReminder } from "@gastonapp/shared/types/sheet";
import { atClock, clockOf } from "@gastonapp/shared/utils/reminders";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { careService, leftoverService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { Body, Button, Notice } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";
import { shiftClock } from "./clock";

interface ReminderProposalProps {
    proposal: LeftoverProposal;
    onSaved: () => void;
    onRefused: () => void;
}

export const ReminderProposal = ({ proposal, onSaved, onRefused }: ReminderProposalProps) => {
    const [clock, setClock] = useState(clockOf(proposal.suggested_at));
    const [saved, setSaved] = useState<LeftoverReminder | null>(proposal.reminder);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const accept = async () => {
        setBusy(true);
        setError(null);
        try {
            const at = atClock(proposal.suggested_at, clock);
            setSaved(proposal.dose_ids?.length ? await careService.remind(proposal.dose_ids, at) : await leftoverService.remind(proposal.feeding_log_ids ?? [], at));
            onSaved();
        } catch (failure) {
            setError(errorText(failure, "Le rappel n'a pas pu être ajouté. Réessayez."));
        }
        setBusy(false);
    };

    if (saved) return <Notice>{`Rappel à ${clockOf(saved.at)} : ${saved.title}. Il est sur la feuille et dans l'agenda.`}</Notice>;

    return (
        <View style={styles.box}>
            <Body>{proposal.message}</Body>
            <View style={styles.time}>
                <Pressable accessibilityRole="button" accessibilityLabel="15 minutes plus tôt" onPress={() => setClock(shiftClock(clock, -15))} style={styles.step}>
                    <Text style={styles.stepText}>-15 min</Text>
                </Pressable>
                <Text accessibilityLiveRegion="polite" style={styles.clock}>
                    {clock}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="15 minutes plus tard" onPress={() => setClock(shiftClock(clock, 15))} style={styles.step}>
                    <Text style={styles.stepText}>+15 min</Text>
                </Pressable>
            </View>
            {error && <Notice tone="danger">{error}</Notice>}
            <Button label="Ajouter le rappel" onPress={accept} disabled={busy} />
            <Button kind="link" label="Non merci" onPress={onRefused} disabled={busy} />
        </View>
    );
};

const styles = StyleSheet.create({
    box: { gap: 10, borderRadius: 16, borderWidth: 2, borderColor: colors.mou, backgroundColor: colors.mouSoft, padding: 12 },
    time: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    step: { minHeight: 48, minWidth: 84, borderRadius: 24, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
    stepText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
    clock: { fontFamily: fonts.bold, fontSize: 28, color: colors.ink, fontVariant: ["tabular-nums"] },
});
