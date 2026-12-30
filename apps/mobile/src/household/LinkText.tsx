import { StyleSheet, Text } from "react-native";
import { colors, fonts } from "@/ui/theme";

/** Un lien à envoyer, écrit en entier : il se copie d'un appui long. */
export const LinkText = ({ children, testID }: { children: string; testID?: string }) => (
    <Text selectable testID={testID} style={styles.link}>
        {children}
    </Text>
);

const styles = StyleSheet.create({
    link: {
        borderRadius: 12,
        borderWidth: 2,
        borderColor: colors.line,
        backgroundColor: colors.white,
        padding: 12,
        fontFamily: fonts.semibold,
        fontSize: 16,
        lineHeight: 22,
        color: colors.ink,
    },
});
