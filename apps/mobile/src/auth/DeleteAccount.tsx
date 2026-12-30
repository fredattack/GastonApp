import { DELETION_KEEPS_PAYING } from "@gastonapp/shared/utils/subscription";
import { useState } from "react";
import { authService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { BottomSheet } from "@/ui/BottomSheet";
import { Body, Button, Field, Notice } from "@/ui/kit";
import { useAuth } from "./AuthContext";

/** Suppression du compte, toujours confirmée par le mot de passe. */
export const DeleteAccount = ({ paying = false }: { paying?: boolean }) => {
    const { forget } = useAuth();
    const [open, setOpen] = useState(false);
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const close = () => {
        setOpen(false);
        setPassword("");
        setError(null);
    };

    const confirm = async () => {
        setBusy(true);
        setError(null);
        try {
            await authService.deleteAccount(password);
            close();
            await forget();
        } catch (err) {
            setError(errorText(err, "La suppression n'a pas abouti. Rien n'a été supprimé."));
            setBusy(false);
        }
    };

    if (!open) return <Button kind="dangerOutline" label="Supprimer mon compte" onPress={() => setOpen(true)} />;

    return (
        <BottomSheet title="Supprimer mon compte" onClose={close}>
            <Body>
                Votre compte sera supprimé pour de bon. Si vous êtes la seule personne du foyer, la feuille sera supprimée aussi. Cette action ne peut pas être annulée.
            </Body>
            {paying && <Notice tone="danger">{DELETION_KEEPS_PAYING}</Notice>}
            {error && <Notice tone="danger">{error}</Notice>}
            <Field label="Votre mot de passe, pour confirmer" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
            <Button kind="outline" label="Ne rien supprimer" onPress={close} />
            <Button kind="danger" label="Supprimer pour de bon" onPress={confirm} disabled={busy} />
        </BottomSheet>
    );
};
