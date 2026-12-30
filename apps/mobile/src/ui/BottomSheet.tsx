import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./Icon";
import { colors, fonts } from "./theme";
import { useFieldInView } from "./useFieldInView";

interface BottomSheetProps {
    title: string;
    onClose: () => void;
    children: ReactNode;
    testID?: string;
}

export const BottomSheet = ({ title, onClose, children, testID }: BottomSheetProps) => {
    const { top } = useSafeAreaInsets();
    const { content, scrollProps } = useFieldInView();
    return (
        <Modal transparent animationType="slide" onRequestClose={onClose} supportedOrientations={["portrait", "landscape"]}>
            <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
                <View pointerEvents="box-none" style={[styles.room, { paddingTop: top + 12 }]}>
                    <SafeAreaView edges={["bottom"]} style={styles.panel} testID={testID}>
                        <View style={styles.header}>
                            <Text accessibilityRole="header" style={styles.title}>
                                {title}
                            </Text>
                            <Pressable accessibilityRole="button" accessibilityLabel="Fermer la fenêtre" onPress={onClose} style={styles.close}>
                                <Icon name="X" />
                            </Pressable>
                        </View>
                        <ScrollView key={title} {...scrollProps} keyboardShouldPersistTaps="handled">
                            <View ref={content} collapsable={false} style={styles.content}>
                                {children}
                            </View>
                        </ScrollView>
                    </SafeAreaView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    fill: { flex: 1 },
    /** La place entre le haut de l'écran et le clavier : la fenêtre rétrécit pour y tenir. */
    room: { flex: 1, justifyContent: "flex-end" },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(43,42,39,0.45)" },
    panel: {
        flexShrink: 1,
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
        backgroundColor: colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    header: { flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 8, paddingTop: 8 },
    title: { flex: 1, fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, color: colors.ink },
    close: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
    content: { paddingHorizontal: 20, paddingBottom: 20, gap: 12 },
});
