import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputProps, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "./theme";

interface ScreenProps {
    children: ReactNode;
    /** Au-dessus de la barre d'onglets, qui garde déjà la place du bas de l'écran. */
    aboveTabs?: boolean;
    testID?: string;
}

export const Screen = ({ children, aboveTabs, testID }: ScreenProps) => (
    <SafeAreaView edges={aboveTabs ? ["top", "left", "right"] : ["top", "left", "right", "bottom"]} style={styles.screen} testID={testID}>
        <ScrollView style={styles.fill} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
            <View style={styles.column}>{children}</View>
        </ScrollView>
    </SafeAreaView>
);

export const Card = ({ children }: { children: ReactNode }) => <View style={styles.card}>{children}</View>;

export const Brand = () => <Text style={styles.brand}>Gaston</Text>;

export const Title = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" style={styles.title}>
        {children}
    </Text>
);

export const Body = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
    <Text style={[styles.body, muted && styles.muted]}>{children}</Text>
);

export const Notice = ({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "danger" }) => (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, tone === "danger" && styles.noticeDanger]}>
        <Text style={[styles.noticeText, tone === "danger" && styles.noticeTextDanger]}>{children}</Text>
    </View>
);

export const Field = ({ label, ...input }: { label: string } & TextInputProps) => (
    <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput accessibilityLabel={label} style={styles.input} placeholderTextColor={colors.muted} {...input} />
    </View>
);

interface ButtonProps {
    label: string;
    onPress: () => void;
    kind?: "primary" | "outline" | "danger" | "dangerOutline" | "link";
    disabled?: boolean;
}

export const Button = ({ label, onPress, kind = "primary", disabled }: ButtonProps) => (
    <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.button, buttons[kind], (pressed || disabled) && styles.dimmed]}
    >
        <Text style={[styles.buttonText, texts[kind]]}>{label}</Text>
    </Pressable>
);

const styles = StyleSheet.create({
    fill: { flex: 1 },
    screen: { flex: 1, backgroundColor: colors.bg },
    scroll: { flexGrow: 1, padding: 16 },
    column: { width: "100%", maxWidth: 480, alignSelf: "center", gap: 12 },
    card: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 24, padding: 20, gap: 12 },
    brand: { fontFamily: fonts.bold, fontSize: 20, color: colors.sauge },
    title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, color: colors.ink },
    body: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 25, color: colors.ink },
    muted: { color: colors.muted },
    notice: { backgroundColor: colors.saugeSoft, borderRadius: 12, padding: 12 },
    noticeDanger: { backgroundColor: colors.dangerSoft, borderWidth: 2, borderColor: colors.danger },
    noticeText: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25, color: colors.sauge },
    noticeTextDanger: { color: colors.danger },
    field: { gap: 4 },
    label: { fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
    input: {
        minHeight: 52,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: colors.line,
        backgroundColor: colors.white,
        paddingHorizontal: 12,
        fontFamily: fonts.regular,
        fontSize: 18,
        color: colors.ink,
    },
    button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
    buttonText: { fontFamily: fonts.bold, fontSize: 18, textAlign: "center" },
    dimmed: { opacity: 0.6 },
});

const buttons = StyleSheet.create({
    primary: { backgroundColor: colors.sauge },
    outline: { borderWidth: 2, borderColor: colors.sauge },
    danger: { backgroundColor: colors.danger },
    dangerOutline: { borderWidth: 2, borderColor: colors.danger },
    link: { minHeight: 48, paddingVertical: 8 },
});

const texts = StyleSheet.create({
    primary: { color: colors.white },
    outline: { color: colors.sauge },
    danger: { color: colors.white },
    dangerOutline: { color: colors.danger },
    link: { color: colors.sauge, textDecorationLine: "underline", fontFamily: fonts.semibold },
});
