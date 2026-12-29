import type { MealSlot } from "@gastonapp/shared/types/sheet";
import { DEFAULT_MEAL_TIMES, mealTimesError, typeClock } from "@gastonapp/shared/utils/phoneReminders";
import { MEAL_SLOTS, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, Switch, View } from "react-native";
import { pushService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { usePush } from "@/push/PushProvider";
import { showTrial } from "@/push/phone";
import { useSheet } from "@/sheet/SheetProvider";
import { Problem } from "@/ui/form";
import { Body, Button, Card, Field, Notice, Title } from "@/ui/kit";
import { Page } from "@/ui/Page";
import { colors } from "@/ui/theme";

const Choice = ({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) => (
    <View style={styles.choice}>
        <View style={styles.fill}>
            <Body>{label}</Body>
        </View>
        <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.sauge, false: colors.line }} />
    </View>
);

const ThisPhone = () => {
    const push = usePush();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const run = async (work: () => Promise<unknown>, done: string | null, fallback: string) => {
        setBusy(true);
        setError(null);
        setMessage(null);
        try {
            await work();
            setMessage(done);
        } catch (failure) {
            setError(errorText(failure, fallback));
        } finally {
            setBusy(false);
        }
    };

    if (push.permission === "denied") {
        return (
            <Card>
                <Title>Sur ce téléphone</Title>
                <Body>Les notifications de Gaston sont bloquées dans les réglages du téléphone.</Body>
                <Button label="Ouvrir les réglages" onPress={() => Linking.openSettings()} />
            </Card>
        );
    }

    if (!push.on || push.permission !== "granted") {
        return (
            <Card>
                <Title>Sur ce téléphone</Title>
                <Body>Gaston vous prévient quand un repas ou un soin n&apos;est pas encore coché, et à l&apos;heure des rappels.</Body>
                <Problem>{error}</Problem>
                <Button label="Activer les notifications" disabled={busy} onPress={() => run(push.turnOn, null, "Les notifications n'ont pas pu être activées. Réessayez.")} />
            </Card>
        );
    }

    return (
        <Card>
            <Title>Sur ce téléphone</Title>
            <Choice label="Repas et soins pas encore cochés" value={push.meals} onChange={(meals) => push.choose({ meals })} />
            <Choice label="Rappels : donner le reste, redonner un soin" value={push.reminders} onChange={(reminders) => push.choose({ reminders })} />
            {push.alone && (
                <Body muted>
                    Pour l&apos;instant, c&apos;est ce téléphone qui prépare les rappels, pour aujourd&apos;hui et demain. Si quelqu&apos;un d&apos;autre coche un repas, il ne le sait qu&apos;en ouvrant
                    Gaston.
                </Body>
            )}
            {push.unsent && <Notice tone="danger">Pas encore enregistré : Gaston réessaiera à la prochaine ouverture.</Notice>}
            {message && <Notice>{message}</Notice>}
            <Problem>{error}</Problem>
            <Button kind="outline" label="Recevoir un essai" disabled={busy} onPress={() => run(showTrial, "Il arrive dans 5 secondes. Vous pouvez verrouiller le téléphone.", "L'essai n'a pas pu partir.")} />
            <Button kind="link" label="Ne plus en recevoir ici" disabled={busy} onPress={() => run(push.turnOff, null, "Le changement n'a pas pu être enregistré. Réessayez.")} />
        </Card>
    );
};

const MealTimes = ({ current, onSaved }: { current: Record<MealSlot, string>; onSaved: () => void }) => {
    const [times, setTimes] = useState(current);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const save = async () => {
        setMessage(null);
        const problem = mealTimesError(times);
        setError(problem);
        if (problem) return;
        setBusy(true);
        try {
            setTimes(await pushService.saveMealTimes(times));
            setMessage("Les heures du foyer sont enregistrées.");
            onSaved();
        } catch (failure) {
            setError(errorText(failure, "Les heures n'ont pas pu être enregistrées. Réessayez."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Card>
            <Title>Les heures du foyer</Title>
            <Body>Prévenir si le repas n&apos;est pas coché à :</Body>
            {MEAL_SLOTS.map((slot) => (
                <Field
                    key={slot}
                    label={SLOT_LABELS[slot]}
                    value={times[slot]}
                    onChangeText={(text) => setTimes({ ...times, [slot]: typeClock(text) })}
                    keyboardType="number-pad"
                    maxLength={5}
                    placeholder={DEFAULT_MEAL_TIMES[slot]}
                    placeholderTextColor={colors.muted}
                />
            ))}
            <Body muted>Ces heures valent pour toutes les personnes du foyer.</Body>
            {message && <Notice>{message}</Notice>}
            <Problem>{error}</Problem>
            <Button label="Enregistrer les heures" onPress={save} disabled={busy} />
        </Card>
    );
};

const NotificationsScreen = () => {
    const router = useRouter();
    const { state, engine } = useSheet();
    const back = () => (router.canGoBack() ? router.back() : router.replace("/foyer"));

    return (
        <Page title="Notifications" onBack={back} testID="notifications-screen">
            <ThisPhone />
            {state.sheet && <MealTimes current={state.sheet.meal_times ?? DEFAULT_MEAL_TIMES} onSaved={engine.load} />}
        </Page>
    );
};

const styles = StyleSheet.create({
    fill: { flex: 1 },
    choice: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
});

export default NotificationsScreen;
