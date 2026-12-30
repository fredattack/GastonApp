import type { CareItem } from "@gastonapp/shared/types/care";
import type { LeftoverProposal, MealSlot } from "@gastonapp/shared/types/sheet";
import { formatTime, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { careService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { ReminderProposal } from "@/sheet/ReminderProposal";
import { IconButton, Problem } from "@/ui/form";
import { Icon } from "@/ui/Icon";
import { colors, fonts } from "@/ui/theme";
import { BAR_GROWTH, ROW_GROWTH, useStacked } from "@/ui/textSize";

interface CareBlockProps {
    slot: MealSlot;
    items: CareItem[];
    readOnly?: boolean;
    onChanged: () => void;
    onEdit?: (treatmentId: number) => void;
}

const stateText = (item: CareItem): { text: string; color: string } | null => {
    if (item.not_taken) return { text: "pas pris", color: colors.mou };
    if (item.done && item.given_at) return { text: `Donné${item.given_by ? ` par ${item.given_by}` : ""} à ${formatTime(item.given_at)}`, color: colors.sauge };
    return null;
};

/** Les soins d'un repas : donné, pas pris, ou encore à faire. Un soin ne se coche qu'avec du réseau. */
export const CareBlock = ({ slot, items, readOnly = false, onChanged, onEdit }: CareBlockProps) => {
    const [busy, setBusy] = useState<number | null>(null);
    const stacked = useStacked();
    const [error, setError] = useState<string | null>(null);
    const [proposal, setProposal] = useState<LeftoverProposal | null>(null);
    const moment = (SLOT_LABELS[slot] ?? slot).toLowerCase();

    if (items.length === 0 && !proposal && !error) return null;

    const run = async (item: CareItem, action: () => Promise<LeftoverProposal | null | void>) => {
        setBusy(item.treatment_id);
        setError(null);
        try {
            const next = await action();
            if (next) setProposal(next);
            onChanged();
        } catch (failure) {
            setError(errorText(failure, "Le soin n'a pas pu être enregistré. Réessayez."));
        }
        setBusy(null);
    };

    const doseOf = (item: CareItem) => [{ treatment_id: item.treatment_id, meal_slot: item.meal_slot }];
    const toggle = (item: CareItem) =>
        run(item, () => {
            if (item.not_taken) return careService.give(doseOf(item), false);
            return item.done ? careService.ungive(doseOf(item)) : careService.give(doseOf(item));
        });

    return (
        <View style={styles.block} testID={`care-${slot}`}>
            <View style={styles.title}>
                <Icon name="FirstAidKit" size={24} color={colors.dur} />
                <Text accessibilityRole="header" maxFontSizeMultiplier={BAR_GROWTH} style={styles.titleText}>
                    Soins du {moment}
                </Text>
            </View>
            {items.map((item) => {
                const label = `${item.pet_name}, ${item.medication}`;
                const state = stateText(item);
                const waiting = busy === item.treatment_id;
                return (
                    <View key={item.treatment_id} style={styles.item}>
                        <View style={[styles.line, stacked && styles.lineStacked]}>
                            <View style={stacked ? styles.wholeLine : styles.fill}>
                                <Text maxFontSizeMultiplier={ROW_GROWTH} style={styles.name}>
                                    {item.pet_name} · {item.medication}
                                </Text>
                                <Text maxFontSizeMultiplier={ROW_GROWTH} style={styles.text}>
                                    <Text maxFontSizeMultiplier={ROW_GROWTH} style={styles.dose}>{item.dose || "une dose"}</Text>
                                    {item.instructions ? ` · ${item.instructions}` : ""}
                                </Text>
                                {state && <Text maxFontSizeMultiplier={ROW_GROWTH} style={[styles.dose, { color: state.color }]}>{state.text}</Text>}
                                {readOnly && !item.done && !item.not_taken && <Text maxFontSizeMultiplier={ROW_GROWTH} style={styles.text}>pas coché</Text>}
                            </View>
                            {!readOnly && onEdit && <IconButton icon="PencilSimple" label={`Modifier le traitement : ${label}`} color={colors.muted} onPress={() => onEdit(item.treatment_id)} />}
                            {!readOnly && (
                                <Pressable
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: item.done && !item.not_taken, disabled: waiting }}
                                    accessibilityLabel={`${label}, ${moment} : ${item.not_taken ? "pas pris" : item.done ? "donné" : "à donner"}`}
                                    disabled={waiting}
                                    onPress={() => toggle(item)}
                                    style={({ pressed }) => [styles.check, item.done && styles.done, item.not_taken && styles.refused, (pressed || waiting) && styles.dimmed]}
                                >
                                    {(item.done || item.not_taken) && <Icon name={item.not_taken ? "Prohibit" : "Check"} size={28} color={colors.white} />}
                                </Pressable>
                            )}
                        </View>
                        {!readOnly && !item.not_taken && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`${label} : pas pris`}
                                disabled={waiting}
                                onPress={() => run(item, () => careService.give(doseOf(item), true))}
                                style={({ pressed }) => [styles.not, (pressed || waiting) && styles.dimmed]}
                            >
                                <Icon name="Prohibit" size={18} color={colors.mou} />
                                <Text style={styles.notText}>Pas pris</Text>
                            </Pressable>
                        )}
                    </View>
                );
            })}
            <Problem>{error}</Problem>
            {proposal && <ReminderProposal key={(proposal.dose_ids ?? []).join("-")} proposal={proposal} onSaved={onChanged} onRefused={() => setProposal(null)} />}
        </View>
    );
};

const styles = StyleSheet.create({
    fill: { flex: 1 },
    lineStacked: { flexWrap: "wrap", justifyContent: "flex-end" },
    wholeLine: { flexBasis: "100%" },
    block: { gap: 6, borderRadius: 18, borderWidth: 2, borderColor: colors.dur, backgroundColor: colors.durSoft, padding: 8 },
    title: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 },
    titleText: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.dur },
    item: { borderRadius: 12, backgroundColor: colors.surface, padding: 8, paddingLeft: 12, gap: 4 },
    line: { flexDirection: "row", alignItems: "center", gap: 4 },
    name: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.ink },
    text: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: colors.muted },
    dose: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
    check: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.sauge, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
    done: { backgroundColor: colors.sauge },
    refused: { backgroundColor: colors.mou, borderColor: colors.mou },
    dimmed: { opacity: 0.5 },
    not: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.mou, backgroundColor: colors.white, paddingHorizontal: 14 },
    notText: { fontFamily: fonts.bold, fontSize: 16, color: colors.mou },
});
