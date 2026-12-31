import { CONSENT_TEXTS, RECEIVER_TEXTS, RECEIVER_TITLE, VET_NOTICE } from "@gastonapp/shared/utils/assistant";
import { openBrowserAsync } from "expo-web-browser";
import { useState } from "react";
import { SITE_URL } from "@/api/client";
import { BottomSheet } from "@/ui/BottomSheet";
import { Body, Button, Card, Title } from "@/ui/kit";

interface AskConsentProps {
    onAccept: () => void;
    onRefuse: () => void;
    refuseLabel?: string;
    /** Le titre est déjà celui de la page. */
    untitled?: boolean;
}

/** Avant la première phrase : Apple demande un accord explicite, qui dit à qui elle part. Refuser ne ferme rien d'autre. */
export const AskConsent = ({ onAccept, onRefuse, refuseLabel = "Non merci", untitled }: AskConsentProps) => {
    const [who, setWho] = useState(false);
    return (
        <>
            <Card>
                {!untitled && <Title>Avant de commencer</Title>}
                {CONSENT_TEXTS.map((text) => (
                    <Body key={text}>{text}</Body>
                ))}
            </Card>
            <Body muted>{VET_NOTICE}</Body>
            <Button kind="link" label={RECEIVER_TITLE} onPress={() => setWho(true)} />
            <Button label="J'accepte" onPress={onAccept} />
            <Button kind="outline" label={refuseLabel} onPress={onRefuse} />
            {who && (
                <BottomSheet title={RECEIVER_TITLE} onClose={() => setWho(false)}>
                    {RECEIVER_TEXTS.map((text) => (
                        <Body key={text}>{text}</Body>
                    ))}
                    <Button kind="link" label="Confidentialité" onPress={() => openBrowserAsync(`${SITE_URL}/privacy`)} />
                </BottomSheet>
            )}
        </>
    );
};
