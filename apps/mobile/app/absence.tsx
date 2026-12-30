import type { SitterLink } from "@gastonapp/shared/api/sitter";
import { formatLongDate } from "@gastonapp/shared/utils/sheet";
import { EMPTY_SITTER_FORM, SITTER_INTRO, SITTER_TEXT, sitterDraft, type SitterForm } from "@gastonapp/shared/utils/sitter";
import { useState } from "react";
import { Share } from "react-native";
import { sitterService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { useLoaded } from "@/api/useLoaded";
import { LinkForm } from "@/household/LinkForm";
import { LinkText } from "@/household/LinkText";
import { Body, Button, Card, Notice, Title } from "@/ui/kit";
import { Loaded } from "@/ui/Loaded";
import { Page } from "@/ui/Page";
import { useGoBack } from "@/ui/useGoHome";

const readLinks = () => sitterService.links();

/** Les liens à envoyer à la personne qui remplace le foyer : créer, prolonger, couper. */
const AbsenceScreen = () => {
    const goBack = useGoBack();
    const { data: links, error, reload, replace } = useLoaded(readLinks, "La liste des liens n'a pas pu être chargée. Réessayez.");
    const [creating, setCreating] = useState(false);
    const [editing, setEditing] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);
    const formOpen = creating || links?.length === 0;

    const create = async (form: SitterForm) => {
        const link = await sitterService.create(sitterDraft(form));
        replace([link, ...(links ?? [])]);
        setCreating(false);
        setMessage({ text: "Le lien est prêt. Envoyez-le par message." });
    };

    const update = async (id: number, form: SitterForm) => {
        const saved = await sitterService.update(id, sitterDraft(form));
        replace((links ?? []).map((link) => (link.id === id ? saved : link)));
        setEditing(null);
        setMessage({ text: "C'est enregistré. Le lien reste le même." });
    };

    const send = async ({ url }: SitterLink) => {
        setMessage(null);
        try {
            await Share.share({ title: "Gaston", message: `${SITTER_TEXT}\n${url}` });
        } catch {
            setMessage({ text: "L'envoi n'a pas pu s'ouvrir. Copiez le lien avec un appui long.", failed: true });
        }
    };

    const revoke = async (id: number) => {
        setBusy(true);
        setMessage(null);
        try {
            await sitterService.revoke(id);
            replace((links ?? []).filter((link) => link.id !== id));
            setMessage({ text: "Le lien est coupé. Il n'ouvre plus la feuille." });
        } catch (failure) {
            setMessage({ text: errorText(failure, "Le lien n'a pas pu être coupé. Il s'ouvre encore : réessayez."), failed: true });
        } finally {
            setBusy(false);
        }
    };

    return (
        <Page title="En votre absence" onBack={goBack} onRefresh={reload} testID="absence-screen">
            <Body muted>{SITTER_INTRO}</Body>
            <Loaded waiting={!links} error={error} label="Chargement des liens" onRetry={reload} />
            {message && <Notice tone={message.failed ? "danger" : "info"}>{message.text}</Notice>}
            {links?.map((link) => (
                <Card key={link.id}>
                    {editing === link.id ? (
                        <LinkForm
                            start={{ label: link.label, until: link.until, instructions: link.instructions ?? "" }}
                            submit="Enregistrer"
                            onSave={(form) => update(link.id, form)}
                            onCancel={() => setEditing(null)}
                        />
                    ) : (
                        <>
                            <Title>{link.label}</Title>
                            <Body muted>Le lien marche jusqu&apos;au {formatLongDate(link.until)} au soir.</Body>
                            {link.instructions && <Body>{link.instructions}</Body>}
                            <LinkText testID="sitter-link">{link.url}</LinkText>
                            <Button label="Envoyer le lien" onPress={() => send(link)} disabled={busy} />
                            <Button kind="outline" label="Modifier" onPress={() => setEditing(link.id)} disabled={busy} />
                            <Button kind="dangerOutline" label="Couper ce lien" onPress={() => revoke(link.id)} disabled={busy} />
                        </>
                    )}
                </Card>
            ))}
            {links && formOpen && (
                <Card>
                    <Title>Préparer un lien</Title>
                    <LinkForm start={EMPTY_SITTER_FORM} submit="Créer le lien" onSave={create} onCancel={creating ? () => setCreating(false) : undefined} />
                </Card>
            )}
            {links && !formOpen && <Button kind="outline" label="Préparer un autre lien" onPress={() => setCreating(true)} />}
        </Page>
    );
};

export default AbsenceScreen;
