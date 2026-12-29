import type { CalendarEntry } from "@gastonapp/shared/types/calendar";
import { entryKey, eventsOn, isInSeries, kindLabel } from "@gastonapp/shared/utils/calendar";
import { houseToday } from "@gastonapp/shared/utils/care";
import { namesText } from "@gastonapp/shared/utils/health";
import { clockOf } from "@gastonapp/shared/utils/reminders";
import { formatLongDate } from "@gastonapp/shared/utils/sheet";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { EventDialog } from "@/calendar/EventDialog";
import { MonthGrid } from "@/calendar/MonthGrid";
import { useCalendar } from "@/calendar/useCalendar";
import { usePets } from "@/pets/usePets";
import { usePush } from "@/push/PushProvider";
import { useSheetEngine } from "@/sheet/SheetProvider";
import { Heading, InfoCard, Line, Strong } from "@/ui/cards";
import { Icon } from "@/ui/Icon";
import { Button, Notice } from "@/ui/kit";
import { Page } from "@/ui/Page";
import { colors } from "@/ui/theme";
import { useGoHome } from "@/ui/useGoHome";

const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

const clockText = (entry: CalendarEntry, day: string): string => {
    if (entry.is_full_day || entry.start_date.slice(0, 10) !== day) return "Toute la journée";
    return clockOf(entry.start_date);
};

/** Rendez-vous, vaccins, toilettage, rappels : ce qui est prévu, jour par jour. */
const CalendarScreen = () => {
    const goBack = useGoHome();
    const { jour } = useLocalSearchParams<{ jour?: string }>();
    const today = houseToday();
    const [day, setDay] = useState(() => (isDay(jour) ? jour : today));
    const [month, setMonth] = useState(() => day.slice(0, 7));
    const [opened, setOpened] = useState<{ entry?: CalendarEntry } | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const { entries, error, reload } = useCalendar(month);
    const { pets, error: petsError, reload: reloadPets } = usePets();
    const push = usePush();
    const engine = useSheetEngine();
    const events = eventsOn(entries ?? [], day);
    const problem = error ?? petsError;

    const showMonth = (next: string) => {
        setMonth(next);
        setDay(next === today.slice(0, 7) ? today : `${next}-01`);
    };
    const showDay = (next: string) => {
        setDay(next);
        setMonth(next.slice(0, 7));
    };
    const changed = (text: string) => {
        setMessage(text);
        reload();
        push.calendarChanged();
        // Un rappel fait ou déplacé se voit aussi sur la feuille.
        engine.load();
    };

    return (
        <Page title="Calendrier" onBack={goBack} onRefresh={() => Promise.all([reload(), reloadPets()])} testID="calendar-screen">
            {message && <Notice>{message}</Notice>}
            {problem && (
                <>
                    <Notice tone="danger">{problem}</Notice>
                    <Button
                        label="Réessayer"
                        onPress={() => {
                            reload();
                            reloadPets();
                        }}
                    />
                </>
            )}
            <MonthGrid month={month} day={day} today={today} entries={entries ?? []} onMonth={showMonth} onDay={showDay} />
            <Heading>{day === today ? `Aujourd'hui, ${formatLongDate(day)}` : formatLongDate(day)}</Heading>
            {!entries && !error && <ActivityIndicator accessibilityLabel="Chargement du calendrier" size="large" color={colors.sauge} />}
            {entries && events.length === 0 && (
                <InfoCard>
                    <Line>Rien de noté ce jour-là.</Line>
                </InfoCard>
            )}
            {events.map((entry) => {
                const names = (pets ?? []).filter((pet) => entry.petId?.includes(pet.id)).map((pet) => pet.name);
                return (
                    <InfoCard key={entryKey(entry)} tone={entry.is_done ? "done" : "plain"} onPress={() => setOpened({ entry })} testID={`event-${entry.id ?? entry.master_id}`}>
                        <View style={styles.line}>
                            <View style={styles.fill}>
                                <Strong>
                                    {clockText(entry, day)} · {entry.title}
                                </Strong>
                                <Line>{[entry.is_done ? "Fait" : null, kindLabel(entry.type), namesText(names)].filter(Boolean).join(" · ")}</Line>
                            </View>
                            {isInSeries(entry) && <Icon name="ArrowsClockwise" size={18} color={colors.muted} />}
                            {entry.is_done && <Icon name="Check" color={colors.sauge} />}
                        </View>
                    </InfoCard>
                );
            })}
            {pets && pets.length > 0 && <Button label="Ajouter au calendrier" onPress={() => setOpened({})} />}
            {pets?.length === 0 && <Line>Ajoutez d&apos;abord un animal pour noter ses rendez-vous.</Line>}
            {opened && pets && <EventDialog entry={opened.entry} day={day < today ? today : day} pets={pets} onClose={() => setOpened(null)} onChanged={changed} />}
        </Page>
    );
};

const styles = StyleSheet.create({ line: { flexDirection: "row", alignItems: "center", gap: 8 }, fill: { flex: 1 } });

export default CalendarScreen;
