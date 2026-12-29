import type { SheetPet } from "@gastonapp/shared/types/sheet";
import { useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import { IconButton } from "@/ui/form";
import { Body, Button } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";

export const PetOrder = ({ pets, onClose, onSave }: { pets: SheetPet[]; onClose: () => void; onSave: (petIds: number[]) => void }) => {
    const [order, setOrder] = useState(pets);

    const shift = (index: number, step: -1 | 1) => {
        const next = [...order];
        [next[index], next[index + step]] = [next[index + step], next[index]];
        setOrder(next);
        AccessibilityInfo.announceForAccessibility(`${order[index].name} : place ${index + step + 1} sur ${order.length}.`);
    };

    return (
        <>
            <Body muted>Cet ordre vaut pour tout le foyer, partout où la feuille s&apos;affiche.</Body>
            {order.map((pet, index) => (
                <View key={pet.id} style={styles.row}>
                    <Text style={styles.rank}>{index + 1}</Text>
                    <Text style={styles.name}>{pet.name}</Text>
                    <IconButton icon="ArrowUp" label={`Monter ${pet.name}`} disabled={index === 0} onPress={() => shift(index, -1)} />
                    <IconButton icon="ArrowDown" label={`Descendre ${pet.name}`} disabled={index === order.length - 1} onPress={() => shift(index, 1)} />
                </View>
            ))}
            <Button
                label="Enregistrer cet ordre"
                onPress={() => {
                    onSave(order.map((pet) => pet.id));
                    onClose();
                }}
            />
        </>
    );
};

const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingLeft: 12, paddingRight: 4 },
    rank: { width: 26, textAlign: "right", fontFamily: fonts.semibold, fontSize: 16, color: colors.muted, fontVariant: ["tabular-nums"] },
    name: { flex: 1, fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.ink },
});
