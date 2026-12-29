import { useRouter } from "expo-router";
import { useState } from "react";
import { authService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { Body, Brand, Button, Card, Field, Notice, Screen, Title } from "@/ui/kit";

const ForgotPasswordScreen = () => {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [sent, setSent] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async () => {
        setError(null);
        setSent(null);
        setBusy(true);
        try {
            setSent(await authService.forgotPassword(email.trim()));
        } catch (err) {
            setError(errorText(err, "La demande n'a pas abouti. Réessayez dans un moment."));
        }
        setBusy(false);
    };

    return (
        <Screen testID="forgot-screen">
            <Card>
                <Brand />
                <Title>Mot de passe oublié</Title>
                <Body muted>Nous vous envoyons un lien pour en choisir un nouveau.</Body>
                {sent && <Notice>{sent}</Notice>}
                {error && <Notice tone="danger">{error}</Notice>}
                <Field label="Adresse e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" onSubmitEditing={submit} />
                <Button label="Recevoir le lien" onPress={submit} disabled={busy} />
                <Button kind="link" label="Revenir à la connexion" onPress={() => router.replace("/connexion")} />
            </Card>
        </Screen>
    );
};

export default ForgotPasswordScreen;
