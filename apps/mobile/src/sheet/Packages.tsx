import { CONTAINERS } from "@gastonapp/shared/utils/boxes";
import { digitsOnly, type PackagesDraft } from "@gastonapp/shared/utils/menuForm";
import { StyleSheet, View } from "react-native";
import { Chip, IconButton, Question, SmallButton } from "@/ui/form";
import { Field } from "@/ui/kit";

const MAX_SIZES = 3;

/** Le contenant d'un aliment, et ses tailles. */
export const Packages = ({ value, onChange }: { value: PackagesDraft; onChange: (next: PackagesDraft) => void }) => (
    <>
        <Question label="Contenant">
            {CONTAINERS.map((label) => (
                <Chip key={label} single label={label} on={value.label === label} onPress={() => onChange({ ...value, label })} />
            ))}
        </Question>
        {value.sizes.map((size, index) => (
            <View key={index} style={styles.size}>
                <View style={styles.fill}>
                    <Field
                        label={index === 0 ? "Taille, en grammes" : `Autre taille ${index + 1}, en grammes`}
                        value={size}
                        keyboardType="decimal-pad"
                        onChangeText={(text) => onChange({ ...value, sizes: value.sizes.map((item, at) => (at === index ? digitsOnly(text) : item)) })}
                    />
                </View>
                {index > 0 && <IconButton icon="X" label="Retirer cette taille" onPress={() => onChange({ ...value, sizes: value.sizes.filter((_, at) => at !== index) })} />}
            </View>
        ))}
        {value.sizes.length < MAX_SIZES && <SmallButton icon="Plus" label="Une autre taille" onPress={() => onChange({ ...value, sizes: [...value.sizes, ""] })} />}
    </>
);

const styles = StyleSheet.create({
    fill: { flex: 1 },
    size: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
});
