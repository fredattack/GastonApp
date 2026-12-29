import { openingPlanIn, placeOf } from "@gastonapp/shared/utils/assistant";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ReminderProposal } from "@/sheet/ReminderProposal";
import { SmallButton } from "@/ui/form";
import { Icon } from "@/ui/Icon";
import { Button } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";
import { OpeningPlan } from "./OpeningPlan";
import type { Turn } from "./useAssistant";

const PLACES = {
    meals: { path: "/repas", label: "Voir les repas" },
    calendar: { path: "/calendrier", label: "Voir le calendrier" },
    health: { path: "/sante", label: "Voir la santé" },
    pets: { path: "/animaux", label: "Voir les animaux" },
} as const;

interface BubbleProps {
    turn: Turn;
    busy: boolean;
    onConfirm: () => void;
    onRefuse: () => void;
    onReminder: () => void;
}

/** Ce que la personne a dit, ou ce que Gaston répond : fait, à confirmer, ou pas compris. */
export const Bubble = ({ turn, busy, onConfirm, onRefuse, onReminder }: BubbleProps) => {
    const router = useRouter();
    const [answered, setAnswered] = useState(false);
    const { outcome, reply } = turn;

    if (turn.from === "person") {
        return (
            <View accessible accessibilityLabel={`Vous : ${turn.text}`} style={[styles.bubble, styles.person]}>
                <Text style={[styles.text, styles.personText]}>{turn.text}</Text>
            </View>
        );
    }

    const opening = openingPlanIn(reply);
    const place = reply && placeOf(reply);
    return (
        <View style={[styles.bubble, styles.gaston, outcome && styles[outcome.tone]]} testID={outcome ? `answer-${outcome.tone}` : "answer"}>
            <View accessible accessibilityRole={outcome?.tone === "error" ? "alert" : undefined} accessibilityLiveRegion="polite" style={styles.line}>
                {outcome?.tone === "ok" && <Icon name="CheckCircle" size={24} color={colors.sauge} />}
                {outcome?.tone === "error" && <Icon name="X" size={24} color={colors.danger} />}
                <Text style={[styles.text, styles.fill]}>{turn.text}</Text>
            </View>
            {opening && opening.foods.length > 0 && <OpeningPlan opening={opening} />}
            {outcome?.confirm && (
                <>
                    <Button label="Confirmer" onPress={onConfirm} disabled={busy} />
                    <Button kind="outline" label="Ne rien changer" onPress={onRefuse} disabled={busy} />
                </>
            )}
            {outcome?.leftover && !answered && <ReminderProposal proposal={outcome.leftover} onSaved={onReminder} onRefused={() => setAnswered(true)} />}
            {place && (
                <View style={styles.line}>
                    <SmallButton icon="CaretRight" label={PLACES[place].label} onPress={() => router.navigate(PLACES[place].path)} />
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    bubble: { gap: 10, maxWidth: "92%", borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
    person: { alignSelf: "flex-end", borderColor: colors.sauge, backgroundColor: colors.sauge, borderBottomRightRadius: 6 },
    gaston: { alignSelf: "flex-start", borderColor: colors.line, backgroundColor: colors.surface, borderBottomLeftRadius: 6 },
    ok: { borderWidth: 2, borderColor: colors.sauge, backgroundColor: colors.saugeSoft },
    ask: { borderWidth: 2, borderColor: colors.dur, backgroundColor: colors.durSoft },
    error: { borderWidth: 2, borderColor: colors.danger, backgroundColor: colors.dangerSoft },
    line: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    fill: { flexShrink: 1 },
    text: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25, color: colors.ink },
    personText: { color: colors.white },
});
