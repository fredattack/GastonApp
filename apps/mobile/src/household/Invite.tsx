import type { JoinLink } from "@gastonapp/shared/api/household";
import { INVITATION_TEXT } from "@gastonapp/shared/utils/household";
import { formatLongDate } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { Share } from "react-native";
import { householdService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { LinkText } from "@/household/LinkText";
import { Problem } from "@/ui/form";
import { Body, Button, Notice } from "@/ui/kit";

interface InviteProps {
    label?: string;
    intro?: string;
}

/** Le lien à envoyer pour que quelqu'un d'autre voie les mêmes animaux. */
export const Invite = ({ label = "Inviter quelqu'un", intro = "La personne invitée verra les mêmes animaux, repas, soins et rendez-vous que vous." }: InviteProps) => {
    const [link, setLink] = useState<JoinLink | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const run = async (work: () => Promise<void>) => {
        setBusy(true);
        setMessage(null);
        setError(null);
        try {
            await work();
        } catch (failure) {
            setError(errorText(failure, "Le lien n'est pas disponible pour l'instant. Réessayez."));
        } finally {
            setBusy(false);
        }
    };

    // Le lien reste affiché : s'il ne peut pas s'envoyer d'ici, il se copie d'un appui long.
    const send = (url: string) =>
        Share.share({ title: "Gaston", message: `${INVITATION_TEXT}\n${url}` }).catch(() => setError("L'envoi n'a pas pu s'ouvrir. Copiez le lien avec un appui long."));

    const invite = () =>
        run(async () => {
            const created = await householdService.joinLink();
            setLink(created);
            await send(created.url);
        });

    const revoke = () =>
        run(async () => {
            await householdService.revokeJoinLink();
            setLink(null);
            setMessage("Le lien est coupé. Il ne permet plus de rejoindre le foyer.");
        });

    return (
        <>
            <Body muted>{intro}</Body>
            {link ? (
                <>
                    <LinkText testID="invite-link">{link.url}</LinkText>
                    <Body muted>Valable jusqu&apos;au {formatLongDate(link.expires_at)}.</Body>
                    <Button label="Envoyer le lien" onPress={() => send(link.url)} disabled={busy} />
                    <Button kind="dangerOutline" label="Couper ce lien" onPress={revoke} disabled={busy} />
                </>
            ) : (
                <Button label={label} onPress={invite} disabled={busy} />
            )}
            {message && <Notice>{message}</Notice>}
            <Problem>{error}</Problem>
        </>
    );
};
