import { useState } from "react";
import { errorText } from "@/api/errorText";
import { Button, Field, Notice } from "@/ui/kit";
import { useAuth } from "./AuthContext";

interface Props {
    submitLabel: string;
    joinToken?: string;
    onDone?: () => void;
}

/** Trois champs, pour créer un foyer ou en rejoindre un. */
export const RegisterForm = ({ submitLabel, joinToken, onDone }: Props) => {
    const { register } = useAuth();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [visible, setVisible] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const problem = (): string | null => {
        if (name.trim() === "") return "Indiquez votre prénom.";
        if (email.trim() === "") return "Indiquez votre adresse e-mail.";
        if (password.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
        return null;
    };

    const submit = async () => {
        const found = problem();
        setError(found);
        if (found) return;
        setBusy(true);
        try {
            await register({
                name: name.trim(),
                email: email.trim(),
                password,
                password_confirmation: password,
                ...(joinToken ? { join_token: joinToken } : {}),
            });
            onDone?.();
        } catch (err) {
            setError(errorText(err, "L'inscription n'a pas abouti. Vérifiez les champs."));
            setBusy(false);
        }
    };

    return (
        <>
            {error && <Notice tone="danger">{error}</Notice>}
            <Field label="Votre prénom" value={name} onChangeText={setName} autoComplete="given-name" textContentType="givenName" />
            <Field label="Votre adresse e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username" />
            <Field label="Un mot de passe (8 caractères au moins)" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" onSubmitEditing={submit} />
            <Button kind="link" label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"} onPress={() => setVisible(!visible)} />
            <Button label={submitLabel} onPress={submit} disabled={busy} />
        </>
    );
};
