import { AI_COMPANY, EXAMPLES, petExamples } from "@gastonapp/shared/utils/assistant";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { AskConsent } from "@/assistant/AskConsent";
import { Bubble } from "@/assistant/Bubble";
import { Composer } from "@/assistant/Composer";
import { useAssistantConsent } from "@/assistant/consent";
import { History } from "@/assistant/History";
import { useAssistant } from "@/assistant/useAssistant";
import { usePush } from "@/push/PushProvider";
import { useSheet } from "@/sheet/SheetProvider";
import { Line } from "@/ui/cards";
import { IconButton } from "@/ui/form";
import { Body, Button, Title } from "@/ui/kit";
import { Page } from "@/ui/Page";
import { colors, fonts } from "@/ui/theme";
import { useGoHome } from "@/ui/useGoHome";

/** Dire ou écrire ce qui a été donné, ce qui change, ou poser une question. */
const AssistantScreen = () => {
    const router = useRouter();
    const goHome = useGoHome();
    const { animal } = useLocalSearchParams<{ animal?: string }>();
    const { state, engine } = useSheet();
    const push = usePush();
    const [text, setText] = useState("");
    const [history, setHistory] = useState(false);
    const reread = () => {
        engine.load();
        push.calendarChanged();
    };
    const { turns, thinking, conversationId, send, confirm, refuse, open } = useAssistant(reread);
    const consent = useAssistantConsent();
    const back = () => (router.canGoBack() ? router.back() : goHome());
    const names = useMemo(() => [...new Set([...(state.sheet?.pets ?? []).map((pet) => pet.name), ...(state.sheet?.lines ?? []).map((line) => line.food_type)])], [state.sheet]);

    const submit = async (phrase: string) => {
        setText("");
        await send(phrase);
    };

    return (
        <Page
            chat={{ follow: turns.length > 0 }}
            title="Assistant"
            onBack={back}
            action={
                <View style={styles.actions}>
                    {turns.length > 0 && <IconButton icon="Plus" label="Nouvelle conversation" disabled={thinking} onPress={() => open(null)} />}
                    <IconButton icon="ClockCounterClockwise" label="Conversations gardées" disabled={thinking} onPress={() => setHistory(true)} />
                </View>
            }
            footer={consent.accepted ? <Composer text={text} onText={setText} onSend={submit} thinking={thinking} names={names} /> : undefined}
            testID="assistant-screen"
        >
            <Line>Gaston utilise l&apos;intelligence artificielle. Ses conseils ne remplacent pas l&apos;avis d&apos;un vétérinaire.</Line>
            {!consent.accepted && <AskConsent onAccept={consent.accept} onRefuse={back} />}
            {consent.accepted && turns.length === 0 && (
                <>
                    <Body>Dites ce qui a été donné, ce qui change dans un menu, ou un soin, un rendez-vous, un poids à noter.</Body>
                    <Title>Par exemple</Title>
                    {(animal ? petExamples(animal) : EXAMPLES).map((example) => (
                        <Pressable key={example} accessibilityRole="button" onPress={() => setText(example)} style={({ pressed }) => [styles.example, pressed && styles.pressed]}>
                            <Text style={styles.exampleText}>« {example} »</Text>
                        </Pressable>
                    ))}
                    <Button kind="link" label={`Ne plus envoyer mes phrases à ${AI_COMPANY}`} onPress={consent.withdraw} />
                </>
            )}
            {turns.map((turn) => (
                <Bubble key={turn.id} turn={turn} busy={thinking} onConfirm={() => confirm(turn)} onRefuse={() => refuse(turn.id)} onReminder={reread} />
            ))}
            {thinking && (
                <View style={styles.thinking}>
                    <ActivityIndicator accessibilityLabel="L'assistant réfléchit" color={colors.sauge} />
                    <Line>L&apos;assistant réfléchit</Line>
                </View>
            )}
            {history && (
                <History
                    onClose={() => setHistory(false)}
                    onOpen={(conversation) => {
                        open(conversation);
                        setHistory(false);
                    }}
                    onRemoved={(id) => id === conversationId() && open(null)}
                />
            )}
        </Page>
    );
};

const styles = StyleSheet.create({
    actions: { flexDirection: "row" },
    example: { minHeight: 48, justifyContent: "center", borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 8 },
    exampleText: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 23, color: colors.ink },
    pressed: { opacity: 0.6 },
    thinking: { flexDirection: "row", alignItems: "center", gap: 8 },
});

export default AssistantScreen;
