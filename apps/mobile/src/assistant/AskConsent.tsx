import { AI_COMPANY } from "@gastonapp/shared/utils/assistant";
import { openBrowserAsync } from "expo-web-browser";
import { SITE_URL } from "@/api/client";
import { Body, Button, Card, Title } from "@/ui/kit";

/** Avant la première phrase : à qui elle est envoyée. Apple demande un accord explicite, et refuser ne ferme rien d'autre. */
export const AskConsent = ({ onAccept, onRefuse }: { onAccept: () => void; onRefuse: () => void }) => (
    <Card>
        <Title>Avant de commencer</Title>
        <Body>
            Pour vous comprendre, Gaston envoie vos phrases à {AI_COMPANY}, une société d&apos;intelligence artificielle, avec ce qu&apos;il faut savoir de vos animaux : nom, espèce, race, âge et sexe.
        </Body>
        <Body>Votre nom et votre adresse e-mail ne sont pas envoyés. Évitez de les dire dans vos phrases.</Body>
        <Body>Tout le reste de Gaston marche sans l&apos;assistant.</Body>
        <Button label="J'accepte" onPress={onAccept} />
        <Button kind="outline" label="Non merci" onPress={onRefuse} />
        <Button kind="link" label="Confidentialité" onPress={() => openBrowserAsync(`${SITE_URL}/privacy`)} />
    </Card>
);
