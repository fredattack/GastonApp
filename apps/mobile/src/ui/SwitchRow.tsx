import { StyleSheet, Switch, View } from "react-native";
import { Body } from "./kit";
import { colors } from "./theme";

/** Un réglage qu'on allume ou qu'on éteint. */
export const SwitchRow = ({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) => (
    <View style={styles.row}>
        <View style={styles.fill}>
            <Body>{label}</Body>
        </View>
        <Switch accessibilityLabel={label} value={value} onValueChange={onChange} style={styles.switch} trackColor={{ true: colors.sauge, false: colors.line }} />
    </View>
);

const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
    fill: { flex: 1 },
    switch: { alignSelf: "center" },
});
