import type { OnboardingRecord } from "@gastonapp/shared/types/onboarding";
import { incompleteTitle, missingText, resumeLines } from "@gastonapp/shared/utils/onboarding";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Heading, InfoCard, Line, Strong } from "@/ui/cards";
import { Icon } from "@/ui/Icon";
import { Body, Button } from "@/ui/kit";
import { colors } from "@/ui/theme";
import { Panel, Row, Rows } from "./bits";

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Le parcours a été arrêté en route : il reprend au même endroit. */
export const ResumeCard = ({ record, onLater }: { record: OnboardingRecord; onLater: () => void }) => {
    const router = useRouter();
    const lines = record.draft ? resumeLines(record.draft) : [];
    return (
        <>
            <Panel tone="ask" testID="onboarding-resume">
                <Body>{lines.length > 0 ? "On reprend où vous en étiez ?" : "Je prépare les fiches de vos animaux avec vous ?"}</Body>
                {lines.length > 0 && (
                    <Rows>
                        {lines.map((line) => (
                            <Row key={line.label}>
                                <Icon name={line.detail.endsWith("à dire") ? "Circle" : "CheckCircle"} color={line.detail.endsWith("à dire") ? colors.dur : colors.sauge} />
                                <View style={styles.fill}>
                                    <Strong>{line.label}</Strong>
                                    <Line>{line.detail}</Line>
                                </View>
                            </Row>
                        ))}
                    </Rows>
                )}
                <Button label={lines.length > 0 ? "Continuer avec Gaston" : "Commencer avec Gaston"} onPress={() => router.push("/bienvenue")} />
                <Button kind="outline" label="Plus tard" onPress={onLater} />
            </Panel>
            {lines.length > 0 && !lines.some((line) => line.detail.startsWith("fiche")) && <Line>Vos réponses sont gardées. Aucune fiche n&apos;est créée tant que vous n&apos;avez pas confirmé.</Line>}
        </>
    );
};

/** Les âges et les sexes qui manquent encore, sans presser personne. */
export const CompleteCard = ({ record }: { record: OnboardingRecord }) => {
    const router = useRouter();
    const missing = missingText(record.incomplete ?? []);
    if (!missing) return null;
    return (
        <>
            <Heading>Pour finir les fiches</Heading>
            <InfoCard tone="done" onPress={() => router.push({ pathname: "/bienvenue", params: { completer: "1" } })} testID="onboarding-complete">
                <Strong>{incompleteTitle(record.incomplete.length)}</Strong>
                <Line>{capital(missing)}. Quand vous voulez.</Line>
            </InfoCard>
        </>
    );
};

const styles = StyleSheet.create({ fill: { flex: 1 } });
