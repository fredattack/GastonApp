import type { SheetLine } from "@gastonapp/shared/types/sheet";
import { defaultSlotOf, foodTone, formatGrams, formatLongDate, formatRation, formatTime, mealForSlot, SLOT_LABELS, slotsOf, sortLines } from "@gastonapp/shared/utils/sheet";
import { useKeepAwake } from "expo-keep-awake";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useSheet } from "@/sheet/SheetProvider";
import { IconButton } from "@/ui/form";
import { Icon } from "@/ui/Icon";
import { colors, fonts, tones } from "@/ui/theme";
import { useGoBack } from "@/ui/useGoHome";

const CLOCK_MS = 20_000;
/** Titre, totaux et marges, hors des lignes. */
const AROUND = 132;
const MIN_ROW = 56;
const WIDE = 600;

interface WallLineProps {
    line: SheetLine;
    meal: ReturnType<typeof mealForSlot>;
    ration: string;
    size: number;
    height: number;
    wide: boolean;
    onToggle: () => void;
}

const WallLine = ({ line, meal, ration, size, height, wide, onToggle }: WallLineProps) => {
    const tone = tones[foodTone(line.food_key)];
    const text = { fontSize: size, lineHeight: size * 1.2 };
    const circle = { width: Math.max(48, size * 1.5), height: Math.max(48, size * 1.5), borderRadius: Math.max(48, size * 1.5) / 2 };
    const check = meal?.check;
    return (
        <View style={[styles.line, { minHeight: height }, check && styles.lineDone]} testID={`wall-${line.id}`}>
            <View style={styles.fill}>
                <Text allowFontScaling={false} numberOfLines={1} style={[styles.bold, text]}>
                    {line.label}
                </Text>
            </View>
            {wide && check && (
                <Text allowFontScaling={false} numberOfLines={1} style={[styles.by, { fontSize: Math.max(16, size * 0.5) }]}>
                    {check.by}, {formatTime(check.at)}
                </Text>
            )}
            {wide ? (
                <Text allowFontScaling={false} numberOfLines={1} style={[styles.food, { fontSize: Math.max(16, size * 0.7) }, tone]}>
                    {line.food_type.toLowerCase()}
                </Text>
            ) : (
                <View accessible accessibilityLabel={line.food_type.toLowerCase()} style={[styles.dot, { backgroundColor: tone.color }]} />
            )}
            <Text allowFontScaling={false} style={[styles.bold, text]}>
                {ration}
            </Text>
            {!meal && (
                <Text allowFontScaling={false} style={[styles.other, { width: circle.width }]}>
                    {line.meals.map((item) => SLOT_LABELS[item.slot].toLowerCase()).join(" ")}
                </Text>
            )}
            {meal?.check_with && (
                <View accessible accessibilityLabel={`${line.label} : se coche avec ${meal.check_with.toLowerCase()}${check ? ", donné" : ""}`} style={[styles.check, styles.linked, circle]}>
                    <Icon name={check ? "Check" : "Link"} size={circle.width * 0.5} color={check ? colors.sauge : colors.muted} />
                </View>
            )}
            {meal && !meal.check_with && (
                <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: !!check }}
                    accessibilityLabel={check ? `${line.label} : donné par ${check.by}, annuler` : `${line.label} : marquer comme donné`}
                    onPress={onToggle}
                    style={({ pressed }) => [styles.check, circle, check && styles.checked, pressed && styles.pressed]}
                >
                    {check && <Icon name="Check" size={circle.width * 0.6} color={colors.white} />}
                </Pressable>
            )}
        </View>
    );
};

/** Mode mur : la feuille en plein écran sur une tablette, lisible de loin, qui reste allumée et à jour. */
const WallScreen = () => {
    useKeepAwake();
    const leave = useGoBack();
    const { state, engine } = useSheet();
    const { sheet, status, offline, shownSince } = state;
    const [now, setNow] = useState(() => new Date());
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const wide = width >= WIDE;

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), CLOCK_MS);
        return () => clearInterval(timer);
    }, []);

    const lines = sortLines((sheet?.lines ?? []).filter((line) => line.is_active), "manual");
    const slot = defaultSlotOf(sheet?.current_slot, slotsOf(lines));
    // Le texte suit la hauteur de l'écran et le nombre de lignes : tout tient sans défiler, tant que cela reste lisible.
    const row = Math.min(160, Math.max(MIN_ROW, (height - insets.top - insets.bottom - AROUND) / Math.max(lines.length, 4) - 6));
    const size = Math.max(18, Math.min(width * 0.05, row * 0.42));

    return (
        <SafeAreaView style={styles.screen} testID="wall-screen">
            <StatusBar hidden />
            <View style={styles.header}>
                <Text accessibilityRole="header" allowFontScaling={false} numberOfLines={1} style={[styles.title, styles.fill, wide && styles.titleWide]}>
                    {sheet ? `${SLOT_LABELS[slot]}${wide ? `, ${formatLongDate(sheet.date)}` : ""}` : "La feuille"}
                </Text>
                <Text allowFontScaling={false} style={[styles.title, styles.clock, wide && styles.titleWide]} testID="wall-clock">
                    {formatTime(now.toISOString())}
                </Text>
                <IconButton icon="X" label="Quitter le mode mur" onPress={leave} />
            </View>
            {sheet && offline && (
                <Text accessibilityRole="alert" style={styles.offline}>
                    Pas de réseau : cette feuille date de {formatTime(shownSince ?? sheet.generated_at)}.
                </Text>
            )}
            {status === "loading" && !sheet && <ActivityIndicator accessibilityLabel="Chargement de la feuille" size="large" color={colors.sauge} />}
            {status === "error" && <Text style={styles.message}>La feuille n&apos;a pas pu être chargée. Nouvel essai dans quelques secondes.</Text>}
            {status === "ready" && lines.length === 0 && <Text style={styles.message}>Aucun menu pour l&apos;instant. Ajoutez-les depuis l&apos;écran des repas.</Text>}
            <ScrollView contentContainerStyle={styles.lines}>
                {lines.map((line) => (
                    <WallLine
                        key={line.id}
                        line={line}
                        meal={mealForSlot(line, slot)}
                        ration={formatRation(line, slot)}
                        size={size}
                        height={row}
                        wide={wide}
                        onToggle={() => engine.toggleCheck(line.id, slot)}
                    />
                ))}
            </ScrollView>
            {sheet && lines.length > 0 && (
                <View style={styles.totals}>
                    <Text allowFontScaling={false} style={styles.totalLabel}>
                        Total par jour
                    </Text>
                    {sheet.totals.by_food.map((total) => (
                        <Text key={total.key} allowFontScaling={false} style={[styles.total, wide && styles.totalWide, tones[foodTone(total.key)]]}>
                            {total.food_type.toLowerCase()} {total.unit === "g" ? formatGrams(total.quantity) : `${total.quantity} ${total.unit}`}
                        </Text>
                    ))}
                </View>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    fill: { flex: 1 },
    pressed: { opacity: 0.6 },
    header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, minHeight: 56 },
    title: { fontFamily: fonts.bold, fontSize: 26, color: colors.ink },
    titleWide: { fontSize: 34 },
    clock: { color: colors.muted, fontVariant: ["tabular-nums"] },
    offline: { marginHorizontal: 16, borderRadius: 12, borderWidth: 2, borderColor: colors.dur, backgroundColor: colors.durSoft, padding: 8, fontFamily: fonts.semibold, fontSize: 18, color: colors.dur },
    message: { padding: 16, fontFamily: fonts.semibold, fontSize: 24, lineHeight: 32, color: colors.ink },
    lines: { flexGrow: 1, gap: 6, paddingHorizontal: 16, paddingVertical: 4 },
    line: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14 },
    lineDone: { borderColor: colors.sauge, backgroundColor: colors.saugeSoft },
    bold: { fontFamily: fonts.bold, color: colors.ink, fontVariant: ["tabular-nums"] },
    by: { fontFamily: fonts.semibold, color: colors.sauge },
    food: { flexShrink: 1, fontFamily: fonts.bold, borderRadius: 10, overflow: "hidden", paddingHorizontal: 10, paddingVertical: 2 },
    dot: { width: 14, height: 14, borderRadius: 7 },
    check: { alignItems: "center", justifyContent: "center", borderWidth: 4, borderColor: colors.sauge, backgroundColor: colors.white },
    other: { textAlign: "center", fontFamily: fonts.semibold, fontSize: 16, lineHeight: 20, color: colors.muted },
    linked: { borderWidth: 2, borderColor: colors.line, borderStyle: "dashed" },
    checked: { backgroundColor: colors.sauge },
    totals: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
    totalLabel: { marginRight: "auto", fontFamily: fonts.bold, fontSize: 18, color: colors.muted },
    total: { fontFamily: fonts.bold, fontSize: 18, borderRadius: 10, overflow: "hidden", paddingHorizontal: 10, paddingVertical: 3 },
    totalWide: { fontSize: 24 },
});

export default WallScreen;
