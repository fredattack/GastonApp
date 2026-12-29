import type { MealSlot, MenuDraft, SheetLine } from "@gastonapp/shared/types/sheet";
import { formatDay, formatGrams, gramsToText, MEAL_SLOTS, parseGrams, pressKey, SLOT_LABELS, stepGrams } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/ui/BottomSheet";
import { Icon } from "@/ui/Icon";
import { Body, Button } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "back"];
const STEPS = [-10, -5, 5, 10];

interface QuantityPadProps {
    line: SheetLine;
    onClose: () => void;
    onSave: (patch: Partial<MenuDraft>) => void;
    onSuspend: () => void;
}

/** Changer une ration en trois touchers : la quantité, un pas (ou des chiffres), valider. */
export const QuantityPad = ({ line, onClose, onSave, onSuspend }: QuantityPadProps) => {
    const [text, setText] = useState(gramsToText(line.quantity_per_meal ?? line.meals[0]?.quantity ?? 0));
    const [fresh, setFresh] = useState(true);
    const [slots, setSlots] = useState<MealSlot[]>(line.meals.map((meal) => meal.slot));
    const value = parseGrams(text);
    const previous = line.previous_quantity;

    const toggleSlot = (slot: MealSlot) =>
        setSlots((current) => MEAL_SLOTS.filter((item) => (item === slot ? !current.includes(item) : current.includes(item))));

    return (
        <BottomSheet title={line.label} onClose={onClose} testID="quantity-pad">
            {previous && (
                <Body muted>
                    Était {formatGrams(previous.value)}, changé par {previous.changed_by} {formatDay(previous.changed_at)}.
                </Body>
            )}
            {line.quantity_per_meal === null && (
                <Body muted>Les repas de cette ligne n&apos;ont pas la même quantité. La nouvelle quantité vaudra pour chaque repas choisi.</Body>
            )}
            <View style={styles.slots}>
                {MEAL_SLOTS.map((slot) => {
                    const on = slots.includes(slot);
                    return (
                        <Pressable
                            key={slot}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: on }}
                            accessibilityLabel={SLOT_LABELS[slot]}
                            onPress={() => toggleSlot(slot)}
                            style={[styles.slot, on && styles.slotOn]}
                        >
                            <Text style={[styles.slotText, on && styles.slotTextOn]}>{SLOT_LABELS[slot]}</Text>
                        </Pressable>
                    );
                })}
            </View>
            <View style={styles.display} accessible accessibilityLiveRegion="polite">
                <Text style={styles.value} testID="pad-value">
                    {text === "" ? "0" : text}
                </Text>
                <Text style={styles.unit}>{line.pet_ids.length > 1 ? "g par repas, en tout" : "g par repas"}</Text>
            </View>
            <View style={styles.grid}>
                {STEPS.map((amount) => (
                    <Pressable
                        key={amount}
                        accessibilityRole="button"
                        accessibilityLabel={`${amount > 0 ? "Ajouter" : "Retirer"} ${Math.abs(amount)} grammes`}
                        onPress={() => {
                            setText(stepGrams(text, amount));
                            setFresh(true);
                        }}
                        style={({ pressed }) => [styles.step, pressed && styles.pressed]}
                    >
                        <Text style={styles.stepText}>{amount > 0 ? `+${amount}` : amount}</Text>
                    </Pressable>
                ))}
            </View>
            <View style={styles.grid}>
                {KEYS.map((key) => (
                    <Pressable
                        key={key}
                        accessibilityRole="button"
                        accessibilityLabel={key === "back" ? "Effacer" : key === "," ? "Virgule" : key}
                        onPress={() => {
                            setText(pressKey(text, key, fresh));
                            setFresh(false);
                        }}
                        style={({ pressed }) => [styles.key, pressed && styles.pressed]}
                    >
                        {key === "back" ? <Icon name="Backspace" size={28} /> : <Text style={styles.keyText}>{key}</Text>}
                    </Pressable>
                ))}
            </View>
            {slots.length === 0 && <Body muted>Choisissez au moins un repas.</Body>}
            <Button
                label="Enregistrer"
                disabled={value === null || slots.length === 0}
                onPress={() => {
                    if (value === null) return;
                    onSave({ quantity_per_meal: value, meal_slots: slots });
                    onClose();
                }}
            />
            <Button
                kind="link"
                label="Suspendre ce menu"
                onPress={() => {
                    onSuspend();
                    onClose();
                }}
            />
        </BottomSheet>
    );
};

const styles = StyleSheet.create({
    slots: { flexDirection: "row", gap: 4, borderRadius: 16, backgroundColor: colors.bg, padding: 4 },
    slot: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    slotOn: { backgroundColor: colors.sauge },
    slotText: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
    slotTextOn: { color: colors.white },
    display: { flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 8, borderRadius: 16, borderWidth: 2, borderColor: colors.sauge, backgroundColor: colors.white, paddingVertical: 4 },
    value: { fontFamily: fonts.bold, fontSize: 44, color: colors.ink, fontVariant: ["tabular-nums"] },
    unit: { fontFamily: fonts.semibold, fontSize: 18, color: colors.muted },
    grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
    step: { width: "23.5%", minHeight: 48, borderRadius: 14, backgroundColor: colors.saugeSoft, alignItems: "center", justifyContent: "center" },
    stepText: { fontFamily: fonts.bold, fontSize: 18, color: colors.sauge },
    key: { width: "32%", minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
    keyText: { fontFamily: fonts.bold, fontSize: 24, color: colors.ink },
    pressed: { opacity: 0.5 },
});
