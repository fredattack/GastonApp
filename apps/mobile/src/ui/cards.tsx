import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "./theme";

type Tone = "plain" | "danger" | "done";

interface InfoCardProps {
    children: ReactNode;
    tone?: Tone;
    onPress?: () => void;
    accessibilityLabel?: string;
    testID?: string;
}

/** Une information de la journée ; elle s'ouvre si elle mène quelque part. */
export const InfoCard = ({ children, tone = "plain", onPress, accessibilityLabel, testID }: InfoCardProps) => {
    const style = [styles.card, tone === "danger" && styles.danger, tone === "done" && styles.done];
    if (!onPress) {
        return (
            <View style={style} testID={testID}>
                {children}
            </View>
        );
    }
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} testID={testID} style={({ pressed }) => [...style, pressed && styles.pressed]}>
            {children}
        </Pressable>
    );
};

export const Heading = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" style={styles.heading}>
        {children}
    </Text>
);

export const Strong = ({ children, danger }: { children: ReactNode; danger?: boolean }) => <Text style={[styles.strong, danger && styles.dangerText]}>{children}</Text>;

export const Line = ({ children }: { children: ReactNode }) => <Text style={styles.line}>{children}</Text>;

const styles = StyleSheet.create({
    card: { borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 10, gap: 2, minHeight: 44, justifyContent: "center" },
    danger: { borderWidth: 2, borderColor: colors.danger, backgroundColor: colors.dangerSoft },
    done: { borderColor: colors.sauge, backgroundColor: colors.saugeSoft },
    pressed: { opacity: 0.6 },
    heading: { marginTop: 10, paddingHorizontal: 4, fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.ink },
    strong: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, color: colors.ink },
    dangerText: { color: colors.danger },
    line: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: colors.muted },
});
