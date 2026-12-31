import { StyleSheet, Text, View } from "react-native";
import { PetAvatar } from "@/pets/PetAvatar";
import { Button } from "@/ui/kit";
import { colors, fonts } from "@/ui/theme";
import { Row, Rows, WithIcon } from "./bits";

/** Le premier écran d'une personne qui n'a encore aucun animal. */
export const Welcome = ({ name, onStart, onManual }: { name: string; onStart: () => void; onManual: () => void }) => (
    <View style={styles.page}>
        <View style={styles.pair}>
            <PetAvatar name="" species="dog" size={88} />
            <PetAvatar name="" species="cat" size={88} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
            Bonjour{name && ` ${name}`}, je suis Gaston
        </Text>
        <Text style={styles.intro}>
            Parlez-moi de vos animaux, comme à quelqu&apos;un qui viendrait vous aider. Je remplis les fiches à votre place.
        </Text>
        <Rows>
            <Row>
                <WithIcon icon="Microphone">Vous parlez ou vous écrivez</WithIcon>
            </Row>
            <Row>
                <WithIcon icon="CheckCircle">Vous vérifiez avant que je note</WithIcon>
            </Row>
            <Row>
                <WithIcon icon="ClockCounterClockwise">Vous arrêtez et reprenez quand vous voulez</WithIcon>
            </Row>
        </Rows>
        <Button label="Commencer avec Gaston" onPress={onStart} />
        <Button kind="link" label="Remplir moi-même" onPress={onManual} />
    </View>
);

const styles = StyleSheet.create({
    page: { gap: 16, paddingVertical: 12 },
    pair: { flexDirection: "row", justifyContent: "center", gap: 8 },
    title: { textAlign: "center", fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, color: colors.ink },
    intro: { textAlign: "center", fontFamily: fonts.regular, fontSize: 18, lineHeight: 25, color: colors.ink },
});
