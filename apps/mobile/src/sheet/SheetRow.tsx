import type { LeftoverProposal, LeftoverReminder, MealSlot, SheetLine, SheetPet } from "@gastonapp/shared/types/sheet";
import { foodTone, formatGrams, formatRation, formatTime, mealForSlot, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import { clockOf } from "@gastonapp/shared/utils/reminders";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { PetAvatar } from "@/pets/PetAvatar";
import { Icon } from "@/ui/Icon";
import { ROW_GROWTH, useStacked } from "@/ui/textSize";
import { colors, fonts, tones } from "@/ui/theme";
import { ReminderProposal } from "./ReminderProposal";

export interface LineLeftover {
    reminder: LeftoverReminder | null;
    proposal: LeftoverProposal | null;
}

interface SheetRowProps {
    line: SheetLine;
    slot: MealSlot;
    /** Feuille rangée par repas : la quantité affichée est celle d'un repas. */
    perMeal: boolean;
    showChecks: boolean;
    readOnly: boolean;
    pending: Set<string>;
    /** Taille de texte choisie par la personne : 1 = normale. */
    scale: number;
    leftover: LineLeftover | null;
    photos?: SheetPet[];
    /** Ouvre ce qu'on peut faire de ce menu. */
    onOpen: () => void;
    onQuantity: () => void;
    onToggle: () => void;
    onLeftoverSaved: () => void;
}

/** Une ligne de la feuille : qui mange, combien, quoi, et si c'est fait. */
export const SheetRow = ({ line, slot, perMeal, showChecks, readOnly, pending, scale, leftover, photos = [], onOpen, onQuantity, onToggle, onLeftoverSaved }: SheetRowProps) => {
    const [asking, setAsking] = useState(false);
    const stacked = useStacked(scale);
    const growth = ROW_GROWTH / scale;
    const meal = mealForSlot(line, slot);
    const check = (showChecks && meal?.check) || null;
    const ration = perMeal ? formatGrams(meal?.quantity ?? 0) : formatRation(line, slot);
    const waitingCheck = pending.has(`check:${line.id}:${slot}`);
    const waitingLine = pending.has(`line:${line.id}`);
    const unfinished = showChecks ? (meal?.pets ?? []).filter((pet) => pet.unfinished).map((pet) => pet.name) : [];
    const marked = unfinished.length > 0;
    const text = { fontSize: 16 * scale, lineHeight: 21 * scale };
    const tone = tones[foodTone(line.food_key)];

    const status = (): { text: string; color: string } | null => {
        if (check) return { text: waitingCheck ? "en attente" : `${check.by}, ${formatTime(check.at)}`, color: colors.sauge };
        if (showChecks && meal && meal.done > 0) return { text: `${meal.done} sur ${meal.total} donnés`, color: colors.dur };
        if (line.note) return { text: line.note, color: colors.muted };
        if (showChecks && meal?.check_with) return { text: `avec ${meal.check_with.toLowerCase()}`, color: colors.muted };
        if (showChecks && !meal) return { text: `le ${line.meals.map((item) => SLOT_LABELS[item.slot].toLowerCase()).join(" et ")}`, color: colors.muted };
        return null;
    };
    const shown = status();

    return (
        <View style={[styles.row, marked && styles.rowMarked]} testID={`line-${line.id}`}>
            <View style={[styles.main, stacked && styles.mainStacked]}>
                {photos.length > 0 && (
                    <View style={styles.photos}>
                        {photos.map((pet, index) => (
                            <View key={pet.id} style={index > 0 && styles.nextPhoto}>
                                <PetAvatar name={pet.name} species={pet.species} src={pet.photo_url} size={40} />
                            </View>
                        ))}
                    </View>
                )}
                <Pressable
                    accessibilityRole={readOnly ? undefined : "button"}
                    accessibilityHint={readOnly ? undefined : "Modifier, dupliquer, suspendre ou supprimer ce menu"}
                    disabled={readOnly}
                    onPress={onOpen}
                    style={({ pressed }) => [styles.who, stacked && styles.whoStacked, pressed && styles.pressed]}
                    testID={`open-${line.id}`}
                >
                    <View style={styles.labelLine}>
                        <Text maxFontSizeMultiplier={growth} style={[styles.label, { fontSize: 18.5 * scale, lineHeight: 24 * scale }]}>{line.label}</Text>
                        {!readOnly && <Icon name="DotsThreeVertical" size={18} color={colors.muted} />}
                    </View>
                    <View style={styles.details}>
                        <Text maxFontSizeMultiplier={growth} style={[styles.food, text, tone]}>{line.food_type.toLowerCase()}</Text>
                        {shown && <Text maxFontSizeMultiplier={growth} style={[styles.status, text, { color: shown.color }]}>{shown.text}</Text>}
                    </View>
                    {marked && (
                        <View style={styles.unfinished}>
                            <Icon name="HourglassMedium" size={16} color={colors.white} />
                            <Text maxFontSizeMultiplier={growth} style={[styles.unfinishedText, text]}>{line.pet_ids.length > 1 ? `${unfinished.join(", ")} : pas fini` : "pas fini"}</Text>
                        </View>
                    )}
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${line.label} : ${ration}${perMeal ? " pour ce repas" : " par jour"}${waitingLine ? ", en attente d'envoi" : ""}. Changer la quantité`}
                    disabled={readOnly}
                    onPress={onQuantity}
                    style={({ pressed }) => [styles.quantity, stacked && styles.quantityStacked, waitingLine && styles.quantityWaiting, pressed && styles.pressed]}
                >
                    <Text maxFontSizeMultiplier={growth} style={[styles.quantityText, { fontSize: 18 * scale, lineHeight: 24 * scale }]}>{ration}</Text>
                    {waitingLine && <Text maxFontSizeMultiplier={growth} style={[styles.waiting, { fontSize: 14 * scale }]}>en attente</Text>}
                </Pressable>
                {showChecks && !meal && <View style={styles.checkSpace} />}
                {showChecks && meal && meal.check_with && (
                    <View
                        accessible
                        accessibilityRole="image"
                        accessibilityLabel={`${line.label}, ${meal.label.toLowerCase()} : se coche avec ${meal.check_with.toLowerCase()}${check ? ", donné" : ""}`}
                        style={[styles.check, styles.checkWith, check && styles.checkWithDone]}
                    >
                        <Icon name={check ? "Check" : "Link"} color={check ? colors.sauge : colors.muted} />
                    </View>
                )}
                {showChecks && meal && !meal.check_with && (
                    <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: !!check, disabled: readOnly }}
                        accessibilityLabel={
                            check
                                ? `${line.label}, ${meal.label.toLowerCase()} : donné par ${check.by} à ${formatTime(check.at)}`
                                : `${line.label}, ${meal.label.toLowerCase()} : pas encore donné`
                        }
                        disabled={readOnly}
                        onPress={onToggle}
                        style={({ pressed }) => [
                            styles.check,
                            readOnly && !check && styles.checkPast,
                            check && styles.checkDone,
                            check && marked && styles.checkMarked,
                            waitingCheck && styles.checkWaiting,
                            pressed && styles.pressed,
                        ]}
                    >
                        {check && <Icon name={marked ? "HourglassMedium" : "Check"} size={28} color={colors.white} />}
                    </Pressable>
                )}
            </View>
            {marked && leftover?.reminder && (
                <Text maxFontSizeMultiplier={growth} style={[styles.reminder, text]}>
                    {leftover.reminder.is_done ? "Reste donné" : `Rappel à ${clockOf(leftover.reminder.at)} pour le reste`}
                </Text>
            )}
            {marked && !readOnly && !leftover?.reminder && leftover?.proposal && !asking && (
                <Pressable accessibilityRole="button" onPress={() => setAsking(true)} style={styles.propose}>
                    <Text maxFontSizeMultiplier={growth} style={[styles.reminder, text]}>Créer un rappel pour le reste</Text>
                </Pressable>
            )}
            {marked && !leftover?.reminder && leftover?.proposal && asking && (
                <ReminderProposal proposal={leftover.proposal} onSaved={onLeftoverSaved} onRefused={() => setAsking(false)} />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    row: { borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingVertical: 8, paddingLeft: 12, paddingRight: 8, gap: 8 },
    rowMarked: { borderWidth: 2, borderColor: colors.mou, backgroundColor: colors.mouSoft },
    main: { flexDirection: "row", alignItems: "center", gap: 8 },
    mainStacked: { flexWrap: "wrap" },
    whoStacked: { flexGrow: 1, flexShrink: 0, flexBasis: "100%" },
    quantityStacked: { flexGrow: 1 },
    who: { flex: 1, minHeight: 52, justifyContent: "center", gap: 2 },
    photos: { flexDirection: "row" },
    nextPhoto: { marginLeft: -16 },
    labelLine: { flexDirection: "row", alignItems: "center", gap: 2 },
    label: { flexShrink: 1, fontFamily: fonts.bold, color: colors.ink },
    details: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 2 },
    food: { fontFamily: fonts.bold, borderRadius: 6, paddingHorizontal: 6, overflow: "hidden" },
    status: { fontFamily: fonts.semibold, flexShrink: 1 },
    unfinished: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.mou },
    unfinishedText: { fontFamily: fonts.bold, color: colors.white, flexShrink: 1 },
    quantity: { minHeight: 52, minWidth: 64, borderRadius: 12, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
    quantityWaiting: { borderStyle: "dashed", borderColor: colors.dur, backgroundColor: colors.durSoft },
    quantityText: { fontFamily: fonts.bold, color: colors.ink, fontVariant: ["tabular-nums"] },
    waiting: { fontFamily: fonts.semibold, color: colors.dur },
    check: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.sauge, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
    checkSpace: { width: 52 },
    checkDone: { backgroundColor: colors.sauge },
    checkPast: { borderWidth: 2, borderColor: colors.line, backgroundColor: colors.bg },
    checkMarked: { backgroundColor: colors.mou, borderColor: colors.mou },
    checkWaiting: { borderStyle: "dashed", borderColor: colors.dur },
    checkWith: { borderStyle: "dashed", borderColor: colors.line },
    checkWithDone: { borderColor: colors.sauge, backgroundColor: colors.saugeSoft },
    reminder: { fontFamily: fonts.bold, color: colors.mou },
    propose: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", borderRadius: 22, borderWidth: 2, borderColor: colors.mou, backgroundColor: colors.white, paddingHorizontal: 14 },
    pressed: { opacity: 0.6 },
});
