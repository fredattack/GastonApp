import type { HistoryDay } from "@gastonapp/shared/api/comfort";
import { HISTORY_LABELS, historyDetails, historyTitle } from "@gastonapp/shared/utils/comfort";
import { StyleSheet, Text, View } from "react-native";
import { comfortService } from "@/api/client";
import { useLoaded } from "@/api/useLoaded";
import { InfoCard } from "@/ui/cards";
import { Icon } from "@/ui/Icon";
import { Body } from "@/ui/kit";
import { Loaded } from "@/ui/Loaded";
import { Page } from "@/ui/Page";
import { colors, fonts } from "@/ui/theme";
import { useGoHome } from "@/ui/useGoHome";

const MARKS = {
    all: { icon: "CheckCircle", color: colors.sauge },
    partial: { icon: "CircleHalf", color: colors.dur },
    none: { icon: "Circle", color: colors.muted },
} as const;

const readHistory = () => comfortService.history(30);

const Day = ({ day }: { day: HistoryDay }) => {
    const mark = MARKS[day.status];
    const title = historyTitle(day.date);
    return (
        <InfoCard testID={`history-${day.date}`}>
            <View style={styles.line}>
                <Icon name={mark.icon} size={30} color={mark.color} />
                <View style={styles.fill}>
                    <Text style={styles.title}>{title.charAt(0).toUpperCase() + title.slice(1)}</Text>
                    <Text style={styles.details}>
                        <Text style={[styles.status, { color: mark.color }]}>{HISTORY_LABELS[day.status]}</Text>
                        {historyDetails(day)}
                    </Text>
                </View>
            </View>
        </InfoCard>
    );
};

/** Les 30 derniers jours : nourri ou non, et par qui. */
const HistoryScreen = () => {
    const goBack = useGoHome();
    const { data: days, error, reload } = useLoaded(readHistory, "L'historique n'a pas pu être chargé. Réessayez.");

    return (
        <Page title="Historique" onBack={goBack} onRefresh={reload} testID="history-screen">
            <Body muted>Les 30 derniers jours, du plus récent au plus ancien.</Body>
            <Loaded waiting={!days} error={error} label="Chargement de l'historique" onRetry={reload} />
            {days?.map((day) => <Day key={day.date} day={day} />)}
        </Page>
    );
};

const styles = StyleSheet.create({
    line: { flexDirection: "row", alignItems: "center", gap: 10 },
    fill: { flex: 1 },
    title: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, color: colors.ink },
    details: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: colors.muted },
    status: { fontFamily: fonts.semibold },
});

export default HistoryScreen;
