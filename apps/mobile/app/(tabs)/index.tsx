import type { MealSlot, SheetLine } from "@gastonapp/shared/types/sheet";
import {
    DEFAULT_SETTINGS,
    defaultSlotOf,
    foodTone,
    formatDay,
    formatGrams,
    formatRation,
    formatShortDate,
    formatTime,
    groupLines,
    rowKeys,
    SLOT_LABELS,
    slotProgressOf,
    slotsOf,
    sortLines,
    yesterdayOf,
} from "@gastonapp/shared/utils/sheet";
import { clockOf } from "@gastonapp/shared/utils/reminders";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { leftoverService } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { MealEnd } from "@/sheet/MealEnd";
import { QuantityPad } from "@/sheet/QuantityPad";
import { type LineLeftover, SheetRow } from "@/sheet/SheetRow";
import { useSheet } from "@/sheet/useSheet";
import { Icon } from "@/ui/Icon";
import { Body, Button, Card, Title } from "@/ui/kit";
import { colors, fonts, tones } from "@/ui/theme";

const SCALES = { normal: 1, large: 1.15, xlarge: 1.3 };
const NOTICE_MS = 8000;

type Dialog = { kind: "quantity"; lineId: string } | { kind: "meal-end" } | null;

/** La feuille de nourrissage : qui mange quoi, combien, et est-ce déjà fait. */
const MealsScreen = () => {
    const { user } = useAuth();
    const [viewDate, setViewDate] = useState<string | undefined>(undefined);
    const { state, engine } = useSheet(user, viewDate);
    const { sheet, status, offline, shownSince, pending, pendingCount, notice } = state;
    const [chosenSlot, setChosenSlot] = useState<MealSlot | null>(null);
    const [dialog, setDialog] = useState<Dialog>(null);
    const [pulling, setPulling] = useState(false);

    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(engine.dismissNotice, NOTICE_MS);
        return () => clearTimeout(timer);
    }, [engine, notice]);

    const pull = async () => {
        setPulling(true);
        await engine.load();
        setPulling(false);
    };

    const settings = sheet?.settings ?? DEFAULT_SETTINGS;
    const lines = sheet?.lines ?? [];
    const slots = slotsOf(lines);
    const slot = chosenSlot && slots.includes(chosenSlot) ? chosenSlot : defaultSlotOf(sheet?.current_slot, slots);
    const byMeal = settings.group_by === "meal";
    const readOnly = !!viewDate;
    const active = lines.filter((line) => line.is_active);
    const suspended = sortLines(lines.filter((line) => !line.is_active), "manual");
    const progress = slotProgressOf(lines, slot);
    const slotPets = sortLines(active, "manual")
        .flatMap((line) => line.meals.find((meal) => meal.slot === slot)?.pets ?? [])
        .filter((pet, index, all) => all.findIndex((other) => other.pet_id === pet.pet_id) === index);
    const care = byMeal ? Object.values(sheet?.care ?? {}).flat() : (sheet?.care?.[slot] ?? []);
    const reminders = readOnly ? [] : (sheet?.leftover_reminders ?? []).filter((reminder) => !reminder.is_done);
    const quantityLine = dialog?.kind === "quantity" ? lines.find((line) => line.id === dialog.lineId) : undefined;
    const showSlots = active.length > 0 && settings.show_checks && !byMeal;

    const setActive = (line: SheetLine, isActive: boolean) =>
        engine.updateLine(line.id, { is_active: isActive }, (after) =>
            isActive ? `${after.label} est de retour sur la feuille.` : `${after.label} est suspendu, hors des totaux.`,
        );

    const leftoverOf = (line: SheetLine, mealSlot: MealSlot): LineLeftover | null => {
        const left = (line.meals.find((meal) => meal.slot === mealSlot)?.pets ?? []).filter((pet) => pet.unfinished);
        if (left.length === 0) return null;
        return {
            reminder: sheet?.leftover_reminders?.find((item) => left.some((pet) => pet.reminder_id === item.id)) ?? null,
            proposal: sheet?.leftover_proposals?.find((item) => left.some((pet) => !!pet.log_id && item.feeding_log_ids?.includes(pet.log_id))) ?? null,
        };
    };

    const given = async (id: number) => {
        await leftoverService.update(id, { is_done: true }).catch(() => undefined);
        engine.load();
    };

    return (
        <SafeAreaView edges={["top", "left", "right"]} style={styles.screen} testID="meals-screen">
            <View style={styles.column}>
                <View style={styles.header}>
                    <View style={styles.fill}>
                        <Text accessibilityRole="header" style={styles.title}>
                            Les repas
                        </Text>
                        <Text style={styles.date}>{sheet ? `${readOnly ? "Hier, " : ""}${formatShortDate(sheet.date)}` : " "}</Text>
                    </View>
                    {(sheet || readOnly) && (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => setViewDate(readOnly || !sheet ? undefined : yesterdayOf(sheet.date))}
                            style={({ pressed }) => [styles.day, pressed && styles.pressed]}
                        >
                            <Icon name="CalendarBlank" />
                            <Text style={styles.dayText}>{readOnly ? "Aujourd'hui" : "Hier"}</Text>
                        </Pressable>
                    )}
                </View>

                {sheet && offline && (
                    <View accessibilityRole="alert" style={styles.offline} testID="offline">
                        <Icon name="CloudSlash" size={24} color={colors.dur} />
                        <Text style={styles.offlineText}>
                            Pas de réseau. Feuille enregistrée {formatDay(shownSince ?? sheet.generated_at)} à {formatTime(shownSince ?? sheet.generated_at)}.
                            {pendingCount > 0 && ` ${pendingCount} changement${pendingCount > 1 ? "s" : ""} en attente d'envoi.`}
                        </Text>
                    </View>
                )}

                {reminders.map((reminder) => (
                    <View key={reminder.id} style={styles.reminder}>
                        <Icon name="BellRinging" size={24} color={colors.mou} />
                        <Text style={styles.reminderText}>
                            {clockOf(reminder.at)} · {reminder.title}
                        </Text>
                        <Pressable accessibilityRole="button" accessibilityLabel={`${reminder.title} : c'est donné`} onPress={() => given(reminder.id)} style={styles.given}>
                            <Text style={styles.givenText}>Donné</Text>
                        </Pressable>
                    </View>
                ))}

                {showSlots && (
                    <View style={styles.slotBar}>
                        {slots.length > 1 && (
                            <View accessibilityRole="tablist" style={styles.tabs}>
                                {slots.map((item) => (
                                    <Pressable
                                        key={item}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected: item === slot }}
                                        onPress={() => setChosenSlot(item)}
                                        style={[styles.tab, item === slot && styles.tabOn]}
                                    >
                                        <Text style={[styles.tabText, item === slot && styles.tabTextOn]}>{SLOT_LABELS[item]}</Text>
                                    </Pressable>
                                ))}
                            </View>
                        )}
                        <Text accessibilityLabel={`${progress.done} repas donnés sur ${progress.total}`} style={styles.progress} testID="progress">
                            {progress.done}/{progress.total}
                        </Text>
                        {!readOnly && progress.done < progress.total && (
                            <Pressable accessibilityRole="button" onPress={() => engine.checkSlot(slot)} style={({ pressed }) => [styles.all, pressed && styles.pressed]}>
                                <Icon name="Checks" color={colors.white} />
                                <Text style={styles.allText}>Tout est donné</Text>
                            </Pressable>
                        )}
                    </View>
                )}

                <ScrollView
                    style={styles.fill}
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={colors.sauge} />}
                >
                    {status === "loading" && <ActivityIndicator accessibilityLabel="Chargement de la feuille" size="large" color={colors.sauge} style={styles.loading} />}

                    {status === "error" && (
                        <Card>
                            <Title>{offline ? "Pas de réseau" : "La feuille n'a pas pu être chargée"}</Title>
                            <Body>
                                {offline
                                    ? "Impossible de joindre Gaston pour l'instant. Votre feuille n'a pas disparu : elle reviendra avec le réseau."
                                    : "Un problème est survenu de notre côté. Votre feuille n'a pas disparu."}
                            </Body>
                            <Button label="Réessayer" onPress={engine.load} />
                        </Card>
                    )}

                    {status === "ready" && lines.length === 0 && (
                        <Card>
                            <Title>Votre feuille est vide</Title>
                            <Body muted>Ajoutez vos premiers menus sur gaston.pet : ils apparaîtront ici tout seuls.</Body>
                        </Card>
                    )}

                    {status === "ready" &&
                        groupLines(lines, settings).map((group) => {
                            const keys = rowKeys(group.lines);
                            const groupSlot = group.slot ?? slot;
                            return (
                                <View key={group.key} style={styles.group}>
                                    {group.title && group.lines.length > 0 && (
                                        <Text accessibilityRole="header" style={styles.groupTitle}>
                                            {group.title}
                                        </Text>
                                    )}
                                    {group.lines.map((line) => (
                                        <SheetRow
                                            key={keys.get(line.id)}
                                            line={line}
                                            slot={groupSlot}
                                            perMeal={byMeal}
                                            showChecks={settings.show_checks}
                                            readOnly={readOnly}
                                            pending={offline ? pending : NOTHING}
                                            scale={SCALES[settings.text_size]}
                                            leftover={leftoverOf(line, groupSlot)}
                                            onQuantity={() => setDialog({ kind: "quantity", lineId: line.id })}
                                            onToggle={() => engine.toggleCheck(line.id, groupSlot)}
                                            onLeftoverSaved={engine.load}
                                        />
                                    ))}
                                </View>
                            );
                        })}

                    {showSlots && !readOnly && slotPets.length > 0 && (
                        <Button kind="outline" label="Quelqu'un n'a pas tout fini ?" onPress={() => setDialog({ kind: "meal-end" })} />
                    )}

                    {care.length > 0 && (
                        <View style={styles.care}>
                            <View style={styles.careTitle}>
                                <Icon name="FirstAidKit" size={24} color={colors.dur} />
                                <Text style={styles.careTitleText}>Traitements</Text>
                            </View>
                            {care.map((item) => (
                                <Body key={`${item.treatment_id}-${item.meal_slot}`}>
                                    {`${item.pet_name} : ${item.medication}, ${item.dose}${byMeal ? `, ${SLOT_LABELS[item.meal_slot].toLowerCase()}` : ""}. ${
                                        item.not_taken ? "Pas pris." : item.done ? `Donné${item.given_by ? ` par ${item.given_by}` : ""}.` : "Pas encore donné."
                                    }`}
                                </Body>
                            ))}
                            <Body muted>À cocher sur gaston.pet pour l&apos;instant.</Body>
                        </View>
                    )}

                    {suspended.length > 0 && !readOnly && (
                        <Button
                            kind="link"
                            label={
                                settings.show_suspended
                                    ? "Masquer les menus suspendus"
                                    : suspended.length === 1
                                      ? "Afficher le menu suspendu"
                                      : `Afficher les ${suspended.length} menus suspendus`
                            }
                            onPress={() => engine.updateSettings({ show_suspended: !settings.show_suspended })}
                        />
                    )}
                    {settings.show_suspended &&
                        suspended.map((line) => (
                            <View key={line.id} style={styles.suspended}>
                                <Text style={styles.suspendedText}>
                                    {line.label}, {formatRation(line)} de {line.food_type.toLowerCase()}
                                </Text>
                                {!readOnly && (
                                    <Pressable accessibilityRole="button" accessibilityLabel={`Reprendre ${line.label}`} onPress={() => setActive(line, true)} style={styles.day}>
                                        <Text style={styles.dayText}>Reprendre</Text>
                                    </Pressable>
                                )}
                            </View>
                        ))}

                    {sheet?.last_change && (
                        <Text style={styles.lastChange}>
                            Dernière modification{sheet.last_change.by ? ` par ${sheet.last_change.by}` : ""}, {formatDay(sheet.last_change.at)} à {formatTime(sheet.last_change.at)}.
                        </Text>
                    )}
                </ScrollView>

                {notice && (
                    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, notice.tone === "error" && styles.noticeError]}>
                        <Text style={styles.noticeText}>{notice.message}</Text>
                        {notice.undo && (
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => {
                                    notice.undo?.();
                                    engine.dismissNotice();
                                }}
                                style={styles.undo}
                            >
                                <Text style={styles.undoText}>Annuler</Text>
                            </Pressable>
                        )}
                        <Pressable accessibilityRole="button" accessibilityLabel="Fermer le message" onPress={engine.dismissNotice} style={styles.dismiss}>
                            <Icon name="X" size={20} color={colors.white} />
                        </Pressable>
                    </View>
                )}

                {sheet && settings.show_totals && active.length > 0 && (
                    <View style={styles.totals} testID="totals">
                        <Text style={styles.totalsLabel}>Total par jour</Text>
                        {sheet.totals.by_food.map((total) => (
                            <Text key={total.key} style={[styles.total, tones[foodTone(total.key)]]}>
                                {total.food_type.toLowerCase()} {total.unit === "g" ? formatGrams(total.quantity) : `${total.quantity} ${total.unit}`}
                            </Text>
                        ))}
                    </View>
                )}
            </View>

            {quantityLine && (
                <QuantityPad
                    line={quantityLine}
                    onClose={() => setDialog(null)}
                    onSave={(patch) => engine.updateLine(quantityLine.id, patch)}
                    onSuspend={() => setActive(quantityLine, false)}
                />
            )}
            {dialog?.kind === "meal-end" && <MealEnd mealLabel={SLOT_LABELS[slot]} pets={slotPets} onClose={() => setDialog(null)} onSaved={engine.load} />}
        </SafeAreaView>
    );
};

const NOTHING = new Set<string>();

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: "100%", maxWidth: 760, alignSelf: "center" },
    fill: { flex: 1 },
    pressed: { opacity: 0.6 },
    header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 8 },
    title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, color: colors.ink },
    date: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: colors.muted },
    day: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14 },
    dayText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
    offline: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 12, marginTop: 8, borderRadius: 12, borderWidth: 2, borderColor: colors.dur, backgroundColor: colors.durSoft, padding: 10 },
    offlineText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.dur },
    reminder: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 12, marginTop: 8, borderRadius: 12, borderWidth: 2, borderColor: colors.mou, backgroundColor: colors.mouSoft, paddingLeft: 10, padding: 4 },
    reminderText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.mou },
    given: { minHeight: 44, justifyContent: "center", borderRadius: 22, backgroundColor: colors.mou, paddingHorizontal: 14 },
    givenText: { fontFamily: fonts.bold, fontSize: 16, color: colors.white },
    slotBar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 8 },
    tabs: { flexDirection: "row", gap: 2, borderRadius: 16, backgroundColor: colors.line, padding: 4 },
    tab: { minHeight: 44, justifyContent: "center", borderRadius: 12, paddingHorizontal: 11 },
    tabOn: { backgroundColor: colors.surface },
    tabText: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
    tabTextOn: { color: colors.ink },
    progress: { marginLeft: "auto", fontFamily: fonts.bold, fontSize: 16, color: colors.muted, fontVariant: ["tabular-nums"] },
    all: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, borderRadius: 22, backgroundColor: colors.sauge, paddingHorizontal: 12 },
    allText: { fontFamily: fonts.bold, fontSize: 16, color: colors.white },
    content: { padding: 12, gap: 10 },
    loading: { marginTop: 48 },
    group: { gap: 6 },
    groupTitle: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.ink, paddingHorizontal: 4 },
    care: { gap: 6, borderRadius: 18, borderWidth: 1, borderColor: colors.dur, backgroundColor: colors.durSoft, padding: 12 },
    careTitle: { flexDirection: "row", alignItems: "center", gap: 8 },
    careTitleText: { fontFamily: fonts.bold, fontSize: 18, color: colors.dur },
    suspended: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 18, borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, padding: 8, paddingLeft: 12 },
    suspendedText: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, color: colors.muted },
    lastChange: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: colors.muted, paddingHorizontal: 4 },
    notice: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.ink, paddingLeft: 14, paddingVertical: 6 },
    noticeError: { backgroundColor: colors.danger },
    noticeText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.white },
    undo: { minHeight: 44, justifyContent: "center", borderRadius: 22, backgroundColor: colors.white, paddingHorizontal: 16 },
    undoText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
    dismiss: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    totals: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 8 },
    totalsLabel: { marginRight: "auto", fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
    total: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, borderRadius: 10, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 3, fontVariant: ["tabular-nums"] },
});

export default MealsScreen;
