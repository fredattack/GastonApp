import type { CalendarEntry } from "@gastonapp/shared/types/calendar";
import { addMonths, eventsOn, monthTitle, monthWeeks } from "@gastonapp/shared/utils/calendar";
import { formatLongDate } from "@gastonapp/shared/utils/sheet";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { IconButton } from "@/ui/form";
import { colors, fonts } from "@/ui/theme";

const DAYS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const MAX_DOTS = 3;

interface MonthGridProps {
    month: string;
    day: string;
    today: string;
    entries: CalendarEntry[];
    onMonth: (month: string) => void;
    onDay: (day: string) => void;
}

const describe = (day: string, entries: CalendarEntry[]): string => {
    const count = entries.length === 0 ? "rien de noté" : entries.length === 1 ? "1 événement" : `${entries.length} événements`;
    return `${formatLongDate(day)}, ${count}`;
};

/** Le mois en un coup d'œil : un point par événement, creux quand il est fait. */
export const MonthGrid = ({ month, day, today, entries, onMonth, onDay }: MonthGridProps) => (
    <View style={styles.box}>
        <View style={styles.header}>
            <IconButton icon="CaretLeft" label="Mois précédent" onPress={() => onMonth(addMonths(month, -1))} />
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.month} testID="calendar-month">
                {monthTitle(month)}
            </Text>
            <IconButton icon="CaretRight" label="Mois suivant" onPress={() => onMonth(addMonths(month, 1))} />
        </View>
        <View style={styles.week} aria-hidden>
            {DAYS.map((name) => (
                <Text key={name} style={styles.name}>
                    {name}
                </Text>
            ))}
        </View>
        {monthWeeks(month).map((week) => (
            <View key={week[0]} style={styles.week}>
                {week.map((item) => {
                    const events = eventsOn(entries, item);
                    const chosen = item === day;
                    return (
                        <Pressable
                            key={item}
                            accessibilityRole="button"
                            accessibilityLabel={describe(item, events)}
                            accessibilityState={{ selected: chosen }}
                            onPress={() => onDay(item)}
                            style={({ pressed }) => [styles.day, item === today && styles.today, chosen && styles.chosen, pressed && styles.pressed]}
                            testID={`day-${item}`}
                        >
                            <Text style={[styles.number, item.slice(0, 7) !== month && styles.outside, chosen && styles.onChosen]}>{Number(item.slice(8))}</Text>
                            <View style={styles.dots}>
                                {events.slice(0, MAX_DOTS).map((event, index) => (
                                    <View key={index} style={[styles.dot, chosen && styles.dotChosen, event.is_done && styles.dotDone]} />
                                ))}
                            </View>
                        </Pressable>
                    );
                })}
            </View>
        ))}
    </View>
);

const styles = StyleSheet.create({
    box: { borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 8, gap: 2 },
    header: { flexDirection: "row", alignItems: "center" },
    month: { flex: 1, textAlign: "center", textTransform: "capitalize", fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.ink },
    week: { flexDirection: "row", gap: 2 },
    name: { flex: 1, textAlign: "center", fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.muted },
    day: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 2, borderColor: "transparent" },
    today: { borderColor: colors.sauge },
    chosen: { borderColor: colors.sauge, backgroundColor: colors.sauge },
    pressed: { opacity: 0.6 },
    number: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.ink },
    outside: { fontFamily: fonts.regular, color: colors.muted },
    onChosen: { color: colors.white },
    dots: { flexDirection: "row", gap: 3, height: 8, alignItems: "center" },
    dot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: colors.mou, backgroundColor: colors.mou },
    dotChosen: { borderColor: colors.white, backgroundColor: colors.white },
    dotDone: { backgroundColor: "transparent" },
});
