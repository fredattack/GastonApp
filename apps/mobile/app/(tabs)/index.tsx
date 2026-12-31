import { missedCareText, namesText } from "@gastonapp/shared/utils/health";
import { clockOf } from "@gastonapp/shared/utils/reminders";
import { foodTone, formatDay, formatShortDate, formatTime, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import { FOR_SLOT, mealsToGiveText, nextSlotText, OF_SLOT, pendingCareText, takeOutText, todayView } from "@gastonapp/shared/utils/today";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { TalkButton } from "@/assistant/TalkButton";
import { CompleteCard, ResumeCard } from "@/onboarding/TodayCards";
import { useOnboardingRecord } from "@/onboarding/useOnboardingRecord";
import { usePush } from "@/push/PushProvider";
import { useSheet } from "@/sheet/SheetProvider";
import { BoxCalculator } from "@/stock/BoxCalculator";
import { useDayExtras } from "@/today/useDayExtras";
import { Heading, InfoCard, Line, Strong } from "@/ui/cards";
import { SmallButton } from "@/ui/form";
import { Body, Button, Card, Title } from "@/ui/kit";
import { Offline, Page } from "@/ui/Page";
import { colors, fonts, tones } from "@/ui/theme";

const Counter = ({ value, label, done, onPress, stacked }: { value: string; label: string; done?: boolean; onPress?: () => void; stacked: boolean }) => (
    <Pressable
        accessibilityRole={onPress ? "button" : undefined}
        accessible
        accessibilityLabel={`${value.replace("/", " sur ")} ${label}`}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [styles.counter, !stacked && styles.column, done && styles.counterDone, pressed && styles.pressed]}
    >
        <Text style={styles.counterValue}>{value}</Text>
        <Text style={styles.counterLabel}>{label}</Text>
    </Pressable>
);

/** La journée d'un coup d'œil : ce qui est fait, ce qui presse, ce qu'il faut préparer. */
const TodayScreen = () => {
    const router = useRouter();
    const { state, engine } = useSheet();
    const { sheet, status, offline, shownSince } = state;
    const { extras, reload } = useDayExtras(sheet);
    const view = useMemo(() => sheet && todayView({ sheet, ...extras }), [sheet, extras]);
    const push = usePush();
    const onboarding = useOnboardingRecord();
    const toMeals = () => router.navigate("/repas");
    const toHealth = () => router.navigate("/sante");
    const toDay = (date: string) => router.push({ pathname: "/calendrier", params: { jour: date.slice(0, 10) } });
    const [calculating, setCalculating] = useState(false);
    // En très grands caractères, trois colonnes couperaient les mots.
    const stacked = useWindowDimensions().fontScale > 1.3;

    const body = () => {
        if (status === "error") {
            return (
                <Card>
                    <Title>{offline ? "Pas de réseau" : "La journée n'a pas pu être chargée"}</Title>
                    <Body muted>Rien n&apos;est perdu : elle reviendra dès que Gaston répond.</Body>
                    <Button label="Réessayer" onPress={engine.load} />
                </Card>
            );
        }
        if (!sheet || !view) return <ActivityIndicator accessibilityLabel="Chargement de la journée" size="large" color={colors.sauge} style={styles.loading} />;
        if (view.isEmpty && onboarding.resuming) return null;
        if (view.isEmpty) {
            return (
                <Card>
                    <Title>Rien de prévu pour l&apos;instant</Title>
                    <Body muted>Ajoutez un menu, un traitement ou un rendez-vous : la journée s&apos;affichera ici.</Body>
                    <Button label="Ouvrir les repas" onPress={toMeals} />
                </Card>
            );
        }
        const { slot, next, meals, care, nextMeals, unchecked, yesterday } = view;
        return (
            <>
                {view.hasMeals && (
                    <View style={[styles.counters, stacked && styles.stacked]}>
                        <Counter stacked={stacked} value={`${meals.done}/${meals.total}`} label={`repas ${OF_SLOT[slot]}`} done={meals.total > 0 && meals.done === meals.total} onPress={toMeals} />
                        <Counter
                            stacked={stacked}
                            value={care.total > 0 ? `${care.done}/${care.total}` : "0"}
                            label={`${care.total > 1 ? "soins" : "soin"} ${OF_SLOT[slot]}`}
                            done={care.total > 0 && care.done === care.total}
                            onPress={toHealth}
                        />
                        {next && nextMeals ? (
                            <Counter stacked={stacked} value={`${nextMeals.done}/${nextMeals.total}`} label={`repas ${OF_SLOT[next.slot]}`} onPress={toMeals} />
                        ) : (
                            <Counter stacked={stacked} value="✓" label="dernier repas du jour" />
                        )}
                    </View>
                )}

                <Heading>À faire maintenant</Heading>
                {!view.todo && (
                    <InfoCard tone="done">
                        <Strong>Tout est à jour pour {FOR_SLOT[slot]}.</Strong>
                    </InfoCard>
                )}
                {unchecked.length > 0 && (
                    <InfoCard tone="danger" onPress={toMeals} testID="today-unchecked">
                        <Strong danger>
                            {mealsToGiveText(
                                slot,
                                unchecked.map((line) => line.label),
                            )}
                        </Strong>
                    </InfoCard>
                )}
                {view.pendingCare.length > 0 && (
                    <InfoCard tone="danger" onPress={toHealth} testID="today-pending-care">
                        <Strong danger>{pendingCareText(view.pendingCare)}</Strong>
                    </InfoCard>
                )}
                {view.overdue.map((appointment) => (
                    <InfoCard key={`${appointment.id ?? appointment.title}-${appointment.start_date}`} tone="danger" onPress={() => toDay(appointment.start_date)}>
                        <Strong danger>
                            En retard depuis le {formatShortDate(appointment.start_date)} · {appointment.title}
                        </Strong>
                    </InfoCard>
                ))}
                {view.notTaken.map((entry) => (
                    <InfoCard key={`${entry.item.treatment_id}-${entry.item.meal_slot}`} tone="danger" onPress={toHealth}>
                        <Strong danger>{missedCareText(entry)}</Strong>
                    </InfoCard>
                ))}
                {view.unfinished.map((meal) => (
                    <InfoCard key={meal.key} onPress={toMeals}>
                        <Strong>
                            {namesText(meal.pet_names)} · {meal.food.toLowerCase()}
                        </Strong>
                        <Line>
                            {SLOT_LABELS[meal.slot]} · reste à donner{meal.reminder ? ` · rappel ${clockOf(meal.reminder.at)}` : ""}
                        </Line>
                    </InfoCard>
                ))}

                {push.on === null && (
                    <InfoCard testID="today-notifications">
                        <Strong>Être prévenu si un repas ou un soin n&apos;a pas été donné ?</Strong>
                        <View style={styles.offer}>
                            <SmallButton icon="BellRinging" label="Choisir" accessibilityLabel="Choisir les notifications" onPress={() => router.push("/notifications")} />
                            <SmallButton label="Non merci" onPress={push.decline} />
                        </View>
                    </InfoCard>
                )}

                {next && view.takeOut.length > 0 && <Heading>Quoi sortir pour {nextSlotText(next)}</Heading>}
                {view.takeOut.map((item) => {
                    const { what, after } = takeOutText(item);
                    return (
                        <InfoCard key={item.need.key} testID={`takeout-${item.need.key}`}>
                            <View style={styles.takeOut}>
                                <Text style={[styles.food, tones[foodTone(item.need.food_key)]]}>{item.need.food_type.toLowerCase()}</Text>
                                <Strong>{what}</Strong>
                            </View>
                            {after && <Line>{after}</Line>}
                        </InfoCard>
                    );
                })}

                {next && view.takeOut.length > 0 && <Button kind="link" label="Calculer les boîtes à ouvrir" onPress={() => setCalculating(true)} />}
                {next && calculating && (
                    <BoxCalculator
                        initialSlot={next.slot}
                        onClose={() => {
                            setCalculating(false);
                            reload();
                        }}
                    />
                )}

                {view.week.length > 0 && <Heading>Cette semaine</Heading>}
                {view.week.map((item) => (
                    <InfoCard key={item.key} onPress={() => (item.kind === "event" ? toDay(item.date) : toHealth())}>
                        <Strong>{formatShortDate(item.date)}</Strong>
                        <Line>{item.title}</Line>
                    </InfoCard>
                ))}

                {yesterday && yesterday.meals.total > 0 && (
                    <>
                        <Heading>Hier</Heading>
                        <InfoCard tone={yesterday.meals.done === yesterday.meals.total ? "done" : "plain"} testID="today-yesterday">
                            <Strong>
                                {yesterday.meals.done === yesterday.meals.total ? "Tous les repas donnés" : "Repas donnés"} : {yesterday.meals.done}/{yesterday.meals.total}
                                {yesterday.care.total > 0 && ` · soins ${yesterday.care.done}/${yesterday.care.total}`}
                            </Strong>
                        </InfoCard>
                    </>
                )}
            </>
        );
    };

    return (
        <Page
            title="Aujourd'hui"
            subtitle={sheet && view ? `${formatShortDate(sheet.date)} · ${FOR_SLOT[view.slot].replace(/^le /, "")}` : " "}
            action={sheet && <TalkButton />}
            onRefresh={() => Promise.all([engine.load(), reload(), onboarding.reload()])}
            testID="today-screen"
        >
            {sheet && offline && (
                <Offline>
                    Pas de réseau. Journée enregistrée {formatDay(shownSince ?? sheet.generated_at)} à {formatTime(shownSince ?? sheet.generated_at)}.
                </Offline>
            )}
            {onboarding.record && onboarding.resuming && <ResumeCard record={onboarding.record} onLater={onboarding.later} />}
            {body()}
            {onboarding.record && !onboarding.resuming && <CompleteCard record={onboarding.record} />}
        </Page>
    );
};

const styles = StyleSheet.create({
    loading: { marginTop: 48 },
    pressed: { opacity: 0.6 },
    counters: { flexDirection: "row", gap: 8 },
    stacked: { flexDirection: "column" },
    column: { flex: 1 },
    counter: { minHeight: 92, alignItems: "center", justifyContent: "center", borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 8 },
    counterDone: { borderColor: colors.sauge, backgroundColor: colors.saugeSoft },
    counterValue: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, color: colors.ink, fontVariant: ["tabular-nums"] },
    counterLabel: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 20, color: colors.ink, textAlign: "center" },
    offer: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingVertical: 6 },
    takeOut: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 2 },
    food: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, borderRadius: 6, overflow: "hidden", paddingHorizontal: 6 },
});

export default TodayScreen;
