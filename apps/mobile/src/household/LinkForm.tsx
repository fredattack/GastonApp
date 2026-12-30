import { type SitterForm, sitterProblem } from "@gastonapp/shared/utils/sitter";
import { useState } from "react";
import { Keyboard } from "react-native";
import { errorText } from "@/api/errorText";
import { DateField, Problem } from "@/ui/form";
import { Button, Field } from "@/ui/kit";

interface LinkFormProps {
    start: SitterForm;
    submit: string;
    onSave: (form: SitterForm) => Promise<void>;
    onCancel?: () => void;
}

/** Pour qui est le lien, jusqu'à quand il s'ouvre, et ce que la personne doit savoir. */
export const LinkForm = ({ start, submit, onSave, onCancel }: LinkFormProps) => {
    const [form, setForm] = useState(start);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const save = async () => {
        const problem = sitterProblem(form);
        setError(problem);
        if (problem) return;
        Keyboard.dismiss();
        setBusy(true);
        try {
            await onSave(form);
        } catch (failure) {
            setError(errorText(failure, "Le lien n'a pas pu être enregistré. Réessayez dans un moment."));
            setBusy(false);
        }
    };

    return (
        <>
            <Field label="Pour qui ?" value={form.label} onChangeText={(label) => setForm({ ...form, label })} placeholder="La voisine, Mamie…" maxLength={60} />
            <DateField label="Jour de votre retour" value={start.until ?? ""} onChange={(until) => setForm({ ...form, until })} />
            <Field
                label="Consignes (facultatif)"
                value={form.instructions}
                onChangeText={(instructions) => setForm({ ...form, instructions })}
                placeholder="Où sont les croquettes, qui appeler…"
                maxLength={2000}
                multiline
            />
            <Problem>{error}</Problem>
            <Button label={submit} onPress={save} disabled={busy} />
            {onCancel && <Button kind="link" label="Annuler" onPress={onCancel} disabled={busy} />}
        </>
    );
};
