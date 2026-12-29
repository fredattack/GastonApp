import type { MealSlot } from "@gastonapp/shared/types/sheet";
import { describeContainers, firstSelection, type OpeningRequest, type OpeningRow, toggleSlot } from "@gastonapp/shared/utils/boxes";
import { digitsOnly, draftOf, packagesOf, type PackagesDraft } from "@gastonapp/shared/utils/menuForm";
import { foodTone, formatGrams, gramsToText, parseGrams, SLOT_LABELS, slotsOf } from "@gastonapp/shared/utils/sheet";
import { currentSlotOf } from "@gastonapp/shared/utils/today";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { comfortService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { Packages } from "@/sheet/Packages";
import { useSheet } from "@/sheet/SheetProvider";
import { setFoodPackages } from "@/sheet/useFoods";
import { BottomSheet } from "@/ui/BottomSheet";
import { Chip, Problem, Question } from "@/ui/form";
import { Body, Button, Field } from "@/ui/kit";
import { Strong } from "@/ui/cards";
import { colors, fonts, tones } from "@/ui/theme";

const DEBOUNCE_MS = 250;
const LATER = "Impossible de calculer pour l'instant. Réessayez quand le réseau revient.";

const amount = (row: OpeningRow): string => (row.unit === "g" ? formatGrams(row.quantity) : `${row.quantity}\u00a0${row.unit}`);

interface BoxCalculatorProps {
    /** Repas choisi à l'ouverture ; sinon celui du moment. */
    initialSlot?: MealSlot;
    onClose: () => void;
}

/** Combien de boîtes ou de boudins ouvrir pour un ou plusieurs repas, d'après ce qui est déjà ouvert. */
export const BoxCalculator = ({ initialSlot, onClose }: BoxCalculatorProps) => {
    const { sheet } = useSheet().state;
    const slots = sheet ? slotsOf(sheet.lines) : [];
    const [selected, setSelected] = useState<MealSlot[]>(() => firstSelection(initialSlot ?? (sheet ? currentSlotOf(sheet) : "morning")));
    const [opened, setOpened] = useState<Record<string, string>>({});
    const [drafts, setDrafts] = useState<Record<string, PackagesDraft>>({});
    const [rows, setRows] = useState<OpeningRow[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [attempt, setAttempt] = useState(0);

    const request = useMemo<OpeningRequest>(
        () => ({
            slots: selected,
            opened: Object.entries(opened).map(([key, text]) => ({ key, quantity: parseGrams(text) ?? 0 })),
            packages: Object.entries(drafts).flatMap(([key, draft]) => {
                const packages = packagesOf(draft);
                return packages ? [{ key, ...packages }] : [];
            }),
        }),
        [selected, opened, drafts],
    );

    useEffect(() => {
        let current = true;
        const timer = setTimeout(() => {
            comfortService
                .openingPlan(request)
                .then((next) => {
                    if (!current) return;
                    setRows(next);
                    setError(null);
                })
                .catch((failure) => {
                    if (current) setError(errorText(failure, LATER));
                });
        }, DEBOUNCE_MS);
        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [request, attempt]);

    const several = selected.length > 1;
    const all = slots.length > 0 && slots.every((slot) => selected.includes(slot));

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            const changed = (rows ?? []).flatMap((row) => {
                const packages = drafts[row.key] ? packagesOf(drafts[row.key]) : null;
                return row.food_id && packages ? [setFoodPackages(row.food_id, packages)] : [];
            });
            await Promise.all(changed);
            const leftovers = (rows ?? []).flatMap((row) => (row.plan && (row.packages || row.key in opened) ? [{ food_type: row.food_type, quantity: row.plan.leftover }] : []));
            if (leftovers.length > 0) await comfortService.setOpened(leftovers);
            onClose();
        } catch (failure) {
            setError(errorText(failure, "Impossible d'enregistrer pour l'instant. Réessayez quand le réseau revient."));
            setSaving(false);
        }
    };

    const result = ({ plan, packages }: OpeningRow): string => {
        if (!plan) return "";
        if (plan.missing === 0) return "Rien à ouvrir";
        return packages ? `Sortir ${describeContainers(plan, packages.label)}` : `${formatGrams(plan.missing)} à prendre`;
    };

    return (
        <BottomSheet title={`Quoi sortir pour ${several ? "ces repas" : "ce repas"} ?`} onClose={onClose} testID="box-calculator">
            <Question label="Pour quels repas ?">
                {slots.map((slot) => (
                    <Chip key={slot} label={SLOT_LABELS[slot]} on={selected.includes(slot)} onPress={() => setSelected((current) => toggleSlot(current, slot, slots))} />
                ))}
                {slots.length > 1 && <Chip label="Toute la journée" on={all} onPress={() => setSelected(slots)} />}
            </Question>
            {rows === null && !error && <ActivityIndicator accessibilityLabel="Calcul en cours" color={colors.sauge} />}
            {rows?.length === 0 && <Body muted>Rien à servir pour {several ? "ces repas" : "ce repas"}.</Body>}
            {rows?.map((row) => {
                const draft = drafts[row.key];
                return (
                    <View key={row.key} style={styles.food} testID={`box-${row.key}`}>
                        <View style={styles.line}>
                            <Text style={[styles.name, tones[foodTone(row.food_key)]]}>{row.food_type}</Text>
                            <Text style={styles.need}>besoin {amount(row)}</Text>
                        </View>
                        {!row.plan && <Body muted>Compté en {row.unit} : à servir tel quel.</Body>}
                        {row.plan && (
                            <>
                                <Field
                                    label={`Déjà ouvert, en grammes (${row.food_type.toLowerCase()})`}
                                    value={opened[row.key] ?? (row.opened ? gramsToText(row.opened) : "")}
                                    onChangeText={(text) => setOpened((current) => ({ ...current, [row.key]: digitsOnly(text) }))}
                                    placeholder="0"
                                    placeholderTextColor={colors.muted}
                                    keyboardType="decimal-pad"
                                />
                                <Strong>{result(row)}</Strong>
                                {(row.packages || row.plan.missing === 0) && (
                                    <Body muted>
                                        Restera {formatGrams(row.plan.leftover)} après {several ? "ces repas" : "le repas"}.
                                    </Body>
                                )}
                                {row.food_id !== null && !draft && (
                                    <Button
                                        kind="link"
                                        label={row.packages ? `Changer le conditionnement (${row.food_type.toLowerCase()})` : `Indiquer la taille d'une boîte (${row.food_type.toLowerCase()})`}
                                        onPress={() => setDrafts((current) => ({ ...current, [row.key]: draftOf(row.packages) }))}
                                    />
                                )}
                                {draft && <Packages value={draft} onChange={(next) => setDrafts((current) => ({ ...current, [row.key]: next }))} />}
                            </>
                        )}
                    </View>
                );
            })}
            <Problem>{error}</Problem>
            {error && rows === null && <Button kind="outline" label="Réessayer" onPress={() => setAttempt((count) => count + 1)} />}
            {rows && rows.length > 0 && <Button label="Garder les restes et fermer" onPress={save} disabled={saving} />}
        </BottomSheet>
    );
};

const styles = StyleSheet.create({
    food: { gap: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, padding: 12 },
    line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 6 },
    name: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, borderRadius: 10, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 2 },
    need: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.muted },
});
