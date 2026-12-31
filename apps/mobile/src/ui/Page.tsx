import type { ComponentRef, ReactNode } from "react";
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRef, useState } from "react";
import { IconButton } from "./form";
import { Icon } from "./Icon";
import { BAR_GROWTH } from "./textSize";
import { colors, fonts } from "./theme";

interface PageProps {
    title: string;
    subtitle?: string;
    /** Bouton à droite du titre. */
    action?: ReactNode;
    /** Page ouverte par-dessus une autre : une flèche ramène à la précédente. */
    onBack?: () => void;
    onRefresh?: () => Promise<unknown>;
    /** Sans barre d'onglets ni flèche : la page garde elle-même la place du bas de l'écran. */
    alone?: boolean;
    /** Sous le titre, sans défiler. */
    under?: ReactNode;
    footer?: ReactNode;
    /** Une conversation : le bas de page reste au-dessus du clavier, et la page suit le dernier message. */
    chat?: { follow: boolean };
    children: ReactNode;
    testID?: string;
}

/** Une page de l'application : titre, contenu qui défile, tirer pour relire. */
export const Page = ({ title, subtitle, action, onBack, onRefresh, alone, under, footer, chat, children, testID }: PageProps) => {
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const [pulling, setPulling] = useState(false);
    const pull = async () => {
        setPulling(true);
        await onRefresh?.();
        setPulling(false);
    };

    return (
        <SafeAreaView edges={onBack || alone ? ["top", "left", "right", "bottom"] : ["top", "left", "right"]} style={styles.screen} testID={testID}>
            <KeyboardAvoidingView enabled={!!chat} behavior="padding" style={styles.column}>
                <View style={styles.header}>
                    {onBack && <IconButton icon="CaretLeft" label="Retour" onPress={onBack} />}
                    <View style={styles.fill}>
                        <Text accessibilityRole="header" maxFontSizeMultiplier={BAR_GROWTH} style={styles.title}>
                            {title}
                        </Text>
                        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
                    </View>
                    {action}
                </View>
                {under}
                <ScrollView
                    style={styles.fill}
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    automaticallyAdjustKeyboardInsets={!chat}
                    ref={scroll}
                    onContentSizeChange={() => chat?.follow && scroll.current?.scrollToEnd({ animated: true })}
                    refreshControl={onRefresh && <RefreshControl refreshing={pulling} onRefresh={pull} tintColor={colors.sauge} />}
                >
                    {children}
                </ScrollView>
                {footer}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export const Offline = ({ children }: { children: ReactNode }) => (
    <View accessibilityRole="alert" style={styles.offline} testID="offline">
        <Icon name="CloudSlash" size={24} color={colors.dur} />
        <Text style={styles.offlineText}>{children}</Text>
    </View>
);

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: "100%", maxWidth: 760, alignSelf: "center" },
    fill: { flex: 1 },
    header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 8 },
    title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, color: colors.ink },
    subtitle: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: colors.muted },
    content: { padding: 12, gap: 8 },
    offline: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 2, borderColor: colors.dur, backgroundColor: colors.durSoft, padding: 10 },
    offlineText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.dur },
});
