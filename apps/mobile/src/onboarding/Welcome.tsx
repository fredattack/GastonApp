import { StyleSheet, View } from "react-native";
import { PetAvatar } from "@/pets/PetAvatar";
import { Body, Button, Title } from "@/ui/kit";
import { Row, Rows, WithIcon } from "./bits";

/** Le premier écran d'une personne qui n'a encore aucun animal. */
export const Welcome = ({ name, onStart, onManual }: { name: string; onStart: () => void; onManual: () => void }) => (
    <View style={styles.page}>
        <View style={styles.pair}>
            <PetAvatar name="" species="dog" size={88} />
            <PetAvatar name="" species="cat" size={88} />
        </View>
        <Title>Bonjour{name && ` ${name}`}, je suis Gaston</Title>
        <Body>Parlez-moi de vos animaux, comme à quelqu&apos;un qui viendrait vous aider. Je remplis les fiches à votre place.</Body>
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

const styles = StyleSheet.create({ page: { flexGrow: 1, justifyContent: "center", gap: 16, paddingVertical: 12 }, pair: { flexDirection: "row", justifyContent: "center", gap: 8 } });
