import { isNetworkError } from "@gastonapp/shared/api/errors";
import type { JoinPreview } from "@gastonapp/shared/api/household";
import { leavingWarning } from "@gastonapp/shared/utils/household";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { householdService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { useAuth } from "@/auth/AuthContext";
import { RegisterForm } from "@/auth/RegisterForm";
import { forgetSheet } from "@/sheet/store";
import { Body, Brand, Button, Card, Notice, Screen, Title } from "@/ui/kit";
import { useGoHome } from "@/ui/useGoHome";

type State = "loading" | "ready" | "invalid" | "offline";

const JoinScreen = () => {
    const router = useRouter();
    const enter = useGoHome();
    const { token } = useLocalSearchParams<{ token: string }>();
    const { user, refresh } = useAuth();
    const [state, setState] = useState<State>("loading");
    const [preview, setPreview] = useState<JoinPreview | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    /** Ce que la personne perdrait en changeant de foyer ; undefined tant qu'on ne le sait pas. */
    const [warning, setWarning] = useState<string | null | undefined>(undefined);
    const userId = user?.id;

    useEffect(() => {
        let alive = true;
        householdService
            .preview(token)
            .then((data) => {
                if (!alive) return;
                setPreview(data);
                setState("ready");
            })
            .catch((err) => alive && setState(isNetworkError(err) ? "offline" : "invalid"));
        return () => {
            alive = false;
        };
    }, [token]);

    useEffect(() => {
        if (userId === undefined) return undefined;
        let alive = true;
        householdService
            .leaving()
            .catch(() => null)
            .then((leaving) => alive && setWarning(leavingWarning(leaving)));
        return () => {
            alive = false;
        };
    }, [userId]);

    const join = async () => {
        setBusy(true);
        setError(null);
        try {
            await householdService.join(token);
        } catch (err) {
            setError(errorText(err, "Impossible de rejoindre ce foyer pour l'instant."));
            setBusy(false);
            return;
        }
        forgetSheet();
        await refresh().catch(() => undefined);
        enter();
    };

    const family = preview?.family_name ?? "ce foyer";

    return (
        <Screen testID="join-screen">
            <Card>
                <Brand />
                {state === "loading" && <Body>Ouverture de l&apos;invitation…</Body>}
                {state === "invalid" && (
                    <>
                        <Title>Ce lien n&apos;est plus valable</Title>
                        <Body>Demandez un nouveau lien à la personne qui vous l&apos;a envoyé.</Body>
                    </>
                )}
                {state === "offline" && (
                    <>
                        <Title>Pas de réseau</Title>
                        <Body>Impossible d&apos;ouvrir l&apos;invitation pour l&apos;instant. Réessayez dans un moment.</Body>
                    </>
                )}
                {state === "ready" && (
                    <>
                        <Title>{preview?.invited_by ? `${preview.invited_by} vous invite à rejoindre « ${family} »` : `Rejoindre « ${family} »`}</Title>
                        <Body muted>Vous verrez les repas, les soins et le calendrier des animaux, et pourrez dire quand c&apos;est fait.</Body>
                        {error && <Notice tone="danger">{error}</Notice>}
                        {user && preview?.already_in && (
                            <>
                                <Notice>Vous faites déjà partie de ce foyer.</Notice>
                                <Button label="Ouvrir Gaston" onPress={enter} />
                            </>
                        )}
                        {user && !preview?.already_in && (
                            <>
                                <Body>Vous êtes connecté en tant que {user.name}.</Body>
                                {warning && <Notice tone="danger">{warning}</Notice>}
                                {warning && <Button label="Garder mon foyer" onPress={enter} disabled={busy} />}
                                <Button
                                    kind={warning ? "dangerOutline" : "primary"}
                                    label={warning ? "Quitter mon foyer et rejoindre celui-ci" : "Rejoindre ce foyer"}
                                    onPress={join}
                                    disabled={busy || warning === undefined}
                                />
                                {!warning && <Button kind="link" label="Non merci" onPress={enter} disabled={busy} />}
                            </>
                        )}
                        {!user && (
                            <>
                                <RegisterForm submitLabel="Rejoindre le foyer" joinToken={token} onDone={enter} />
                                <Button kind="link" label="J'ai déjà un compte" onPress={() => router.push("/connexion")} />
                            </>
                        )}
                    </>
                )}
                {(state === "invalid" || state === "offline") && <Button kind="link" label="Revenir" onPress={enter} />}
            </Card>
        </Screen>
    );
};

export default JoinScreen;
