import { useRouter } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import { Icon } from "@/ui/Icon";
import { colors } from "@/ui/theme";

/** Ouvre l'assistant : dire ce qui a été donné, ou ce qui change. */
export const TalkButton = () => {
    const router = useRouter();
    return (
        <Pressable accessibilityRole="button" accessibilityLabel="Assistant : dire ce qui a été donné ou ce qui change" onPress={() => router.push("/assistant")} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Icon name="Microphone" color={colors.white} />
        </Pressable>
    );
};

const styles = StyleSheet.create({
    button: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.sauge },
    pressed: { opacity: 0.6 },
});
