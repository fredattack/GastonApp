import { Children, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "@/ui/Icon";
import { colors, fonts } from "@/ui/theme";

/** Ce que la personne vient de dire. */
export const Said = ({ children }: { children: string }) => (
    <View accessible accessibilityLabel={`Vous : ${children}`} style={[styles.bubble, styles.said]} testID="onboarding-said">
        <Text style={[styles.text, styles.saidText]}>{children}</Text>
    </View>
);

/** La question de Gaston. */
export const Asks = ({ children }: { children: ReactNode }) => (
    <View style={[styles.bubble, styles.asks]}>
        <Text accessibilityLiveRegion="polite" style={styles.text} testID="onboarding-question">
            {children}
        </Text>
    </View>
);

type Tone = "ask" | "done" | "danger" | "plain";

/** Ce que Gaston a compris, à confirmer, ou ce qui n'a pas marché. */
export const Panel = ({ tone, children, testID }: { tone: Tone; children: ReactNode; testID?: string }) => (
    <View style={[styles.panel, styles[tone]]} testID={testID}>
        {children}
    </View>
);

export const Rows = ({ children }: { children: ReactNode }) => (
    <View style={styles.rows}>
        {Children.toArray(children).map((child, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <View key={index} style={index > 0 && styles.divided}>
                {child}
            </View>
        ))}
    </View>
);

export const Row = ({ children, onPress, accessibilityLabel }: { children: ReactNode; onPress?: () => void; accessibilityLabel?: string }) =>
    onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            {children}
        </Pressable>
    ) : (
        <View style={styles.row}>{children}</View>
    );

export const WithIcon = ({ icon, color = colors.sauge, children }: { icon: IconName; color?: string; children: ReactNode }) => (
    <View style={styles.withIcon}>
        <View style={styles.fixed}>
            <Icon name={icon} size={24} color={color} />
        </View>
        <Text style={[styles.text, styles.shrink]}>{children}</Text>
    </View>
);

export const Progress = ({ value }: { value: number }) => (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Étape ${value} sur 4`} style={styles.progress}>
        {[1, 2, 3, 4].map((step) => (
            <View key={step} style={[styles.segment, step <= value && styles.segmentOn]} />
        ))}
    </View>
);

const styles = StyleSheet.create({
    shrink: { flexShrink: 1 },
    fixed: { width: 24, flexShrink: 0 },
    text: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25, color: colors.ink },
    bubble: { maxWidth: "88%", borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
    said: { alignSelf: "flex-end", borderColor: colors.sauge, backgroundColor: colors.sauge, borderBottomRightRadius: 6 },
    saidText: { color: colors.white },
    asks: { alignSelf: "flex-start", borderColor: colors.line, backgroundColor: colors.surface, borderBottomLeftRadius: 6 },
    panel: { gap: 12, borderRadius: 20, borderWidth: 2, padding: 14 },
    ask: { borderColor: colors.dur, backgroundColor: colors.durSoft },
    done: { borderColor: colors.sauge, backgroundColor: colors.saugeSoft },
    danger: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
    plain: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
    rows: { borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
    divided: { borderTopWidth: 1, borderTopColor: colors.line },
    row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 12, paddingVertical: 8 },
    pressed: { opacity: 0.6 },
    withIcon: { flexShrink: 1, flexDirection: "row", alignItems: "flex-start", gap: 8 },
    progress: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
    segment: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.line },
    segmentOn: { backgroundColor: colors.sauge },
});
