import { type ReactNode, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { Field } from "./kit";
import { dateToTyped, typeDate, typedToDate } from "./dateText";
import { colors, fonts } from "./theme";

interface ChipProps {
    label: string;
    on: boolean;
    onPress: () => void;
    /** Un seul choix possible dans le groupe : annoncé comme bouton radio. */
    single?: boolean;
    icon?: IconName;
    accessibilityLabel?: string;
}

export const Chip = ({ label, on, onPress, single, icon, accessibilityLabel }: ChipProps) => (
    <Pressable
        accessibilityRole={single ? "radio" : "checkbox"}
        accessibilityState={{ checked: on }}
        accessibilityLabel={accessibilityLabel ?? label}
        onPress={onPress}
        style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
    >
        {icon && <Icon name={icon} size={18} color={on ? colors.white : colors.ink} />}
        <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
);

/** Une question du formulaire, ses choix, et ce qu'il reste à corriger. */
export const Question = ({ label, error, children }: { label: string; error?: string | null; children: ReactNode }) => (
    <View style={styles.question}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.chips}>{children}</View>
        <Problem>{error}</Problem>
    </View>
);

export const Problem = ({ children }: { children?: string | null }) =>
    children ? (
        <Text accessibilityRole="alert" style={styles.problem}>
            {children}
        </Text>
    ) : null;

export const IconButton = ({ icon, label, onPress, disabled, color = colors.ink }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; color?: string }) => (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.icon, (pressed || disabled) && styles.pressed]}
    >
        <Icon name={icon} color={color} />
    </Pressable>
);

interface SmallButtonProps {
    label: string;
    icon?: IconName;
    onPress: () => void;
    disabled?: boolean;
    danger?: boolean;
    /** Une place encore vide, à remplir. */
    vacant?: boolean;
    accessibilityLabel?: string;
}

/** Une action secondaire, posée à côté d'autres sur une même ligne. */
export const SmallButton = ({ label, icon, onPress, disabled, danger, vacant, accessibilityLabel }: SmallButtonProps) => (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.chip, danger && styles.chipDanger, vacant && styles.chipVacant, (pressed || disabled) && styles.pressed]}
    >
        {icon && <Icon name={icon} size={18} color={danger ? colors.danger : colors.ink} />}
        <Text style={[styles.chipText, danger && styles.chipTextDanger, vacant && styles.chipTextVacant]}>{label}</Text>
    </Pressable>
);

interface DateFieldProps {
    label: string;
    /** AAAA-MM-JJ, ou vide. */
    value: string;
    /** Reçoit AAAA-MM-JJ, vide si rien n'est tapé, ou null tant que la date n'est pas complète. */
    onChange: (value: string | null) => void;
}

export const DateField = ({ label, value, onChange }: DateFieldProps) => {
    const [text, setText] = useState(dateToTyped(value));
    return (
        <Field
            label={label}
            value={text}
            onChangeText={(next) => {
                const typed = typeDate(next);
                setText(typed);
                onChange(typedToDate(typed));
            }}
            placeholder="JJ/MM/AAAA"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={10}
        />
    );
};

const styles = StyleSheet.create({
    pressed: { opacity: 0.5 },
    chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 6 },
    chipOn: { borderColor: colors.sauge, backgroundColor: colors.sauge },
    chipText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.ink },
    chipTextOn: { color: colors.white },
    chipDanger: { borderColor: colors.danger },
    chipVacant: { borderStyle: "dashed", borderColor: colors.dur },
    chipTextVacant: { color: colors.dur },
    chipTextDanger: { color: colors.danger },
    question: { gap: 6 },
    label: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    problem: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.danger },
    icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
