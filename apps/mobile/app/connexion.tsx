import { useRouter } from "expo-router";
import { useState } from "react";
import { errorText } from "@/api/errorText";
import { useAuth } from "@/auth/AuthContext";
import { Brand, Button, Card, Field, Notice, Screen, Title } from "@/ui/kit";

const LoginScreen = () => {
    const router = useRouter();
    const { login } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async () => {
        setError(null);
        setBusy(true);
        try {
            // Une fois connecté, `Stack.Protected` ferme cet écran : l'invitation restée dessous, sinon l'accueil, prend sa place.
            // Naviguer en plus ouvrirait l'accueil deux fois, et iOS garderait à l'écran celui qui vient d'être fermé.
            await login({ email: email.trim(), password });
        } catch (err) {
            setError(errorText(err, "La connexion n'a pas abouti."));
            setBusy(false);
        }
    };

    return (
        <Screen testID="login-screen">
            <Card>
                <Brand />
                <Title>Se connecter</Title>
                {error && <Notice tone="danger">{error}</Notice>}
                <Field label="Adresse e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username" />
                <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" onSubmitEditing={submit} />
                <Button label="Se connecter" onPress={submit} disabled={busy} />
                <Button kind="link" label="Mot de passe oublié" onPress={() => router.push("/mot-de-passe-oublie")} />
                <Button kind="link" label="Créer mon foyer" onPress={() => router.push("/inscription")} />
                <Button kind="link" label="J'ai reçu un lien pour rejoindre un foyer" onPress={() => router.push("/rejoindre")} />
            </Card>
        </Screen>
    );
};

export default LoginScreen;
