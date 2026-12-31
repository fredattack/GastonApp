import { useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SmallButton } from "@/ui/form";
import { Icon } from "@/ui/Icon";
import { colors, fonts } from "@/ui/theme";
import { useDictation } from "@/voice/useDictation";

const MAX_LENGTH = 2000;

interface ComposerProps {
    text: string;
    onText: (text: string) => void;
    onSend: (text: string) => void;
    thinking: boolean;
    /** Noms des animaux et des aliments : le téléphone les reconnaît mieux s'il les connaît. */
    names: string[];
    /** Ce qui peut se dire ici, tant que rien d'autre n'est à signaler. */
    idle?: string;
}

/** Parler ou écrire. */
export const Composer = ({ text, onText, onSend, thinking, names, idle }: ComposerProps) => {
    const [dictated, setDictated] = useState(false);
    /** Ce qui était écrit à la main avant de parler : la dictée le complète. */
    const written = useRef("");
    const complete = (heard: string) => [written.current, heard].filter(Boolean).join(" ");
    const { supported, listening, problem, start, stop } = useDictation({
        onText: (heard) => {
            setDictated(true);
            onText(complete(heard));
        },
        onDone: (heard) => {
            setDictated(false);
            onSend(complete(heard));
        },
    });
    const empty = text.trim() === "";
    const send = () => {
        setDictated(false);
        onSend(text);
    };

    const hint = () => {
        if (listening) return "Je vous écoute. Touchez le carré pour envoyer.";
        if (problem) return problem.text;
        if (dictated && !empty) return "Vérifiez la phrase, puis envoyez-la.";
        if (idle) return idle;
        return supported ? null : "Pour dicter, touchez le micro du clavier.";
    };
    const shown = hint();

    return (
        <View style={styles.box}>
            {shown && (
                <Text accessibilityLiveRegion="polite" accessibilityRole={problem && !listening ? "alert" : undefined} style={styles.hint} testID="voice-hint">
                    {shown}
                </Text>
            )}
            {problem?.settings && !listening && (
                <View style={styles.row}>
                    <SmallButton label="Ouvrir les réglages" onPress={() => Linking.openSettings()} />
                </View>
            )}
            <View style={styles.row}>
                {supported && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={listening ? "Arrêter et envoyer" : "Parler"}
                        accessibilityState={{ disabled: thinking }}
                        disabled={thinking}
                        onPress={() => {
                            if (listening) return stop();
                            written.current = dictated ? "" : text.trim();
                            start(names);
                        }}
                        style={({ pressed }) => [styles.round, listening && styles.stop, (pressed || thinking) && styles.dimmed]}
                    >
                        <Icon name={listening ? "Stop" : "Microphone"} size={28} color={colors.white} />
                    </Pressable>
                )}
                <TextInput
                    accessibilityLabel="Votre phrase"
                    value={text}
                    onChangeText={(next) => {
                        setDictated(false);
                        onText(next);
                    }}
                    editable={!listening}
                    multiline
                    maxLength={MAX_LENGTH}
                    placeholder={supported ? "Ou écrivez ici" : "Écrivez ici"}
                    placeholderTextColor={colors.muted}
                    style={styles.input}
                />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Envoyer"
                    accessibilityState={{ disabled: empty || thinking || listening }}
                    disabled={empty || thinking || listening}
                    onPress={send}
                    style={({ pressed }) => [styles.round, (pressed || empty || thinking || listening) && styles.dimmed]}
                >
                    <Icon name="PaperPlaneRight" size={24} color={colors.white} />
                </Pressable>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    box: { gap: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface, padding: 12 },
    hint: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.muted },
    row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
    round: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.sauge },
    stop: { backgroundColor: colors.danger },
    dimmed: { opacity: 0.5 },
    input: {
        flex: 1,
        minHeight: 52,
        maxHeight: 140,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: colors.line,
        backgroundColor: colors.white,
        paddingHorizontal: 12,
        paddingVertical: 12,
        fontFamily: fonts.regular,
        fontSize: 18,
        color: colors.ink,
    },
});
