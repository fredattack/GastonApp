import type { AfterStep } from "@gastonapp/shared/types/onboarding";
import { VET_NOTICE } from "@gastonapp/shared/utils/assistant";
import { KILOS_ERROR } from "@gastonapp/shared/utils/comfort";
import { AFTER_ROWS } from "@gastonapp/shared/utils/onboarding";
import { type OnboardingEngine, type OnboardingState, stockDays, stockProblem } from "@gastonapp/shared/utils/onboardingEngine";
import { formatGrams } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Invite } from "@/household/Invite";
import { usePush } from "@/push/PushProvider";
import { InfoCard, Line, Strong } from "@/ui/cards";
import { Problem } from "@/ui/form";
import { Icon } from "@/ui/Icon";
import { Body, Button, Field } from "@/ui/kit";
import { SwitchRow } from "@/ui/SwitchRow";
import { colors } from "@/ui/theme";
import { Panel, Row, Rows, WithIcon } from "./bits";

const ICONS = { meals: "BowlFood", care: "FirstAidKit", stock: "Package", people: "UsersThree" } as const;

/** Ce qui peut se préparer une fois les fiches créées, dans l'ordre qu'on veut. */
export const AfterRows = ({ done, onOpen }: { done: AfterStep[]; onOpen: (step: keyof typeof AFTER_ROWS) => void }) => (
    <>
        {(Object.keys(AFTER_ROWS) as (keyof typeof AFTER_ROWS)[]).map((step) => (
            <InfoCard key={step} accessibilityLabel={`${AFTER_ROWS[step].title}. ${AFTER_ROWS[step].detail}`} onPress={() => onOpen(step)}>
                <View style={styles.row}>
                    <Icon name={ICONS[step]} size={26} color={colors.sauge} />
                    <View style={styles.fill}>
                        <Strong>{AFTER_ROWS[step].title}</Strong>
                        <Line>{AFTER_ROWS[step].detail}</Line>
                    </View>
                    <Icon name={done.includes(step) ? "CheckCircle" : "CaretRight"} color={colors.sauge} />
                </View>
            </InfoCard>
        ))}
    </>
);

/** Les menus ou les soins compris, avant de les écrire. */
export const ReviewRows = ({ step, state, engine }: { step: "meals" | "care"; state: OnboardingState; engine: OnboardingEngine }) =>
    state.review && (
        <>
            <Panel tone="ask" testID="onboarding-review">
                <Body>{step === "meals" ? "Je note ces menus, par animal ?" : "Je note ces soins ?"}</Body>
                <Rows>
                    {state.review.rows.map((row) => (
                        <Row key={`${row.who}-${row.lines.join()}`}>
                            <View style={styles.fill}>
                                <Strong>{row.who ?? row.lines[0]}</Strong>
                                {(row.who ? row.lines : row.lines.slice(1)).map((line) => (
                                    <Line key={line}>{line}</Line>
                                ))}
                            </View>
                        </Row>
                    ))}
                </Rows>
                <Button label="Confirmer" disabled={state.busy !== null} onPress={engine.confirm} />
            </Panel>
            <Line>{VET_NOTICE}</Line>
        </>
    );

export const Stock = ({ state, engine }: { state: OnboardingState; engine: OnboardingEngine }) => {
    const { stock, draft, busy } = state;
    const [tried, setTried] = useState(false);
    const typed = stock.some((row) => row.kilos.trim() !== "");
    if (stock.length === 0 || (draft.mode === "assistant" && !typed)) {
        return draft.mode === "manual" ? <Body muted>Les réserves se comptent à partir des menus. Notez d&apos;abord les repas, puis revenez dans Plus, puis Réserves.</Body> : null;
    }
    return (
        <>
            <Panel tone="ask" testID="onboarding-stock">
                <Body>{typed ? "Je note ces réserves ?" : "Ce qui reste, en kilos"}</Body>
                {stock.map((row) => {
                    const days = stockDays(row);
                    return (
                        <View key={row.food} style={styles.food}>
                            <Field label={`${row.food}, en kilos`} value={row.kilos} keyboardType="decimal-pad" onChangeText={(kilos) => engine.typeStock(row.food, kilos)} />
                            {row.daily > 0 && (
                                <Line>
                                    {formatGrams(row.daily)} par jour{days !== null && `, environ ${days} jour${days > 1 ? "s" : ""}`}
                                </Line>
                            )}
                        </View>
                    );
                })}
                <Problem>{tried && stockProblem(stock) ? KILOS_ERROR : null}</Problem>
                <Button
                    label="Confirmer"
                    disabled={busy !== null || !typed}
                    onPress={() => {
                        setTried(true);
                        if (!stockProblem(stock)) engine.saveStock();
                    }}
                />
            </Panel>
            {stock.some((row) => row.daily > 0) && <Line>Calculé à partir des menus que vous avez confirmés.</Line>}
        </>
    );
};

export const People = ({ onDone }: { onDone: () => void }) => (
    <>
        <Panel tone="ask">
            <Body>Envoyez-leur ce lien. Le même sert pour tout le monde.</Body>
            <Invite label="Envoyer le lien" intro="Ces personnes verront les mêmes animaux, repas, soins et rendez-vous que vous, et ce qui est déjà fait." />
        </Panel>
        <Panel tone="plain">
            <WithIcon icon="SuitcaseRolling">Vous partez quelques jours ? Un remplaçant peut suivre la journée sans compte, avec un lien qui s&apos;arrête à votre retour.</WithIcon>
        </Panel>
        <Button kind="outline" label="Continuer" onPress={onDone} />
    </>
);

export const Reminders = ({ onDone }: { onDone: () => void }) => {
    const push = usePush();
    const [meals, setMeals] = useState(true);
    const [reminders, setReminders] = useState(true);
    const [busy, setBusy] = useState(false);
    const [refused, setRefused] = useState(push.permission === "denied");
    const [failed, setFailed] = useState(false);

    const turnOn = async () => {
        setBusy(true);
        setFailed(false);
        try {
            if ((await push.turnOn({ meals, reminders })) === "granted") return onDone();
            setRefused(true);
        } catch {
            setFailed(true);
        } finally {
            setBusy(false);
        }
        return undefined;
    };

    return (
        <>
            <Panel tone="plain">
                <SwitchRow label="Un repas ou un soin n'a pas été donné" value={meals} onChange={setMeals} />
                <SwitchRow label="Un rendez-vous approche" value={reminders} onChange={setReminders} />
            </Panel>
            <Line>Rien d&apos;autre. Vous changez ces choix quand vous voulez, dans Plus, puis Notifications.</Line>
            {refused ? (
                <>
                    <Problem>Les notifications de Gaston sont bloquées dans les réglages du téléphone.</Problem>
                    <Button label="Ouvrir les réglages" onPress={() => Linking.openSettings()} />
                    <Button kind="outline" label="Continuer sans rappels" onPress={onDone} />
                </>
            ) : (
                <>
                    <Problem>{failed ? "Les rappels n'ont pas pu être activés. Réessayez." : null}</Problem>
                    <Button label="Activer ces rappels" disabled={busy || (!meals && !reminders)} onPress={turnOn} />
                    <Button
                        kind="outline"
                        label="Non merci"
                        disabled={busy}
                        onPress={() => {
                            push.decline();
                            onDone();
                        }}
                    />
                </>
            )}
        </>
    );
};

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: 12 }, fill: { flex: 1 }, food: { gap: 4 } });
