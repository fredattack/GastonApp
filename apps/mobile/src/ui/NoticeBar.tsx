import type { SheetNotice } from "@gastonapp/shared/utils/sheetEngine";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "./Icon";
import { colors, fonts } from "./theme";

const NOTICE_MS = 8000;

export const NoticeBar = ({ notice, onDismiss }: { notice: SheetNotice | null; onDismiss: () => void }) => {
    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(onDismiss, NOTICE_MS);
        return () => clearTimeout(timer);
    }, [notice, onDismiss]);

    if (!notice) return null;
    return (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, notice.tone === "error" && styles.error]}>
            <Text style={styles.text}>{notice.message}</Text>
            {notice.undo && (
                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        notice.undo?.();
                        onDismiss();
                    }}
                    style={styles.undo}
                >
                    <Text style={styles.undoText}>Annuler</Text>
                </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer le message" onPress={onDismiss} style={styles.dismiss}>
                <Icon name="X" size={20} color={colors.white} />
            </Pressable>
        </View>
    );
};

const styles = StyleSheet.create({
    notice: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.ink, paddingLeft: 14, paddingVertical: 6 },
    error: { backgroundColor: colors.danger },
    text: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.white },
    undo: { minHeight: 44, justifyContent: "center", borderRadius: 22, backgroundColor: colors.white, paddingHorizontal: 16 },
    undoText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
    dismiss: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
