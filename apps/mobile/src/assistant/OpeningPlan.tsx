import type { AssistantOpening, AssistantOpeningFood } from "@gastonapp/shared/types/assistant";
import { formatGrams } from "@gastonapp/shared/utils/sheet";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, tones } from "@/ui/theme";

const amount = (food: AssistantOpeningFood): string => (food.unit === "g" ? formatGrams(food.need) : `${food.need}\u00a0${food.unit}`);

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
    <View accessible style={[styles.row, strong && styles.strongRow]}>
        <Text style={[styles.label, strong && styles.strong]}>{label}</Text>
        <Text style={[styles.value, strong && styles.strong]}>{value}</Text>
    </View>
);

/** Le calcul « quoi sortir » de l'assistant, aliment par aliment. */
export const OpeningPlan = ({ opening }: { opening: AssistantOpening }) => (
    <>
        {opening.foods.map((food) => (
            <View key={food.key} style={styles.food} testID={`assistant-opening-${food.key}`}>
                <Text style={[styles.name, tones[food.kind ?? "autre"]]}>
                    {food.food_type}
                    {food.kind && ` (${food.kind})`}
                </Text>
                <Row label="Besoin" value={amount(food)} />
                {food.plan && <Row label="Déjà ouvert" value={formatGrams(food.plan.opened)} />}
                <Row strong label="À sortir" value={food.take.replace(/^Sortir /, "")} />
                {food.plan && (food.packages || food.plan.missing === 0) && (
                    <Row label={opening.scope === "day" ? "Reste ce soir" : `Reste après ${opening.after}`} value={formatGrams(food.plan.leftover)} />
                )}
            </View>
        ))}
        {opening.saved && <Text style={styles.strong}>Tailles et restes gardés pour la prochaine fois.</Text>}
    </>
);

const styles = StyleSheet.create({
    food: { gap: 2, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, padding: 10 },
    name: { alignSelf: "flex-start", fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, borderRadius: 8, overflow: "hidden", paddingHorizontal: 8 },
    row: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 3, paddingHorizontal: 6 },
    strongRow: { borderRadius: 8, backgroundColor: colors.saugeSoft },
    label: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.muted },
    value: { flexShrink: 1, textAlign: "right", fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
    strong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
});
