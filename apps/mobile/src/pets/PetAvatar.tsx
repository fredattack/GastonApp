import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { photoUri } from "@/api/client";
import { Icon } from "@/ui/Icon";
import { colors } from "@/ui/theme";

interface PetAvatarProps {
    name: string;
    species?: string | null;
    src?: string | null;
    size?: number;
}

export const PetAvatar = ({ name, species, src, size = 56 }: PetAvatarProps) => {
    const uri = photoUri(src);
    const [broken, setBroken] = useState<string | null>(null);
    const box = { width: size, height: size, borderRadius: size / 2 };
    if (uri && broken !== uri) return <Image source={{ uri }} accessibilityLabel={`Photo de ${name}`} onError={() => setBroken(uri)} style={[box, styles.photo]} />;
    return (
        <View style={[box, styles.empty]}>
            <Icon name={species === "dog" ? "Dog" : species === "cat" ? "Cat" : "PawPrint"} size={Math.round(size / 2)} color={colors.sauge} />
        </View>
    );
};

const styles = StyleSheet.create({
    photo: { backgroundColor: colors.line },
    empty: { alignItems: "center", justifyContent: "center", backgroundColor: colors.saugeSoft },
});
