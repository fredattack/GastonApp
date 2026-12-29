import type { Treatment } from "@gastonapp/shared/types/care";
import type { MealSlot, SheetPet } from "@gastonapp/shared/types/sheet";
import { dosePreview, emptyTreatmentForm, type TreatmentForm, treatmentDraftOf, treatmentFormError, treatmentFormOf } from "@gastonapp/shared/utils/care";
import { QUICK_QUANTITIES, UNITS } from "@gastonapp/shared/utils/quantity";
import { MEAL_SLOTS, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { careService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { BottomSheet } from "@/ui/BottomSheet";
import { Chip, DateField, Problem, Question } from "@/ui/form";
import { Body, Button, Field, Notice, Title } from "@/ui/kit";

interface TreatmentEditorProps {
    pets: Pick<SheetPet, "id" | "name">[];
    /** Le traitement à modifier ; absent pour en ajouter un. */
    treatment?: Treatment;
    defaultSlot?: MealSlot;
    onClose: () => void;
    onSaved: (message: string) => void;
}

const toggled = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

export const TreatmentEditor = ({ pets, treatment, defaultSlot, onClose, onSaved }: TreatmentEditorProps) => {
    const [form, setForm] = useState<TreatmentForm>(() =>
        treatment ? treatmentFormOf(treatment) : emptyTreatmentForm(pets.length === 1 ? [pets[0].id] : [], defaultSlot),
    );
    const [endsOn, setEndsOn] = useState<string | null>(form.endsOn);
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const change = (patch: Partial<TreatmentForm>) => setForm((current) => ({ ...current, ...patch }));

    const run = async (work: () => Promise<string>, fallback: string) => {
        setBusy(true);
        setError(null);
        try {
            onSaved(await work());
            onClose();
        } catch (failure) {
            setError(errorText(failure, fallback));
            setBusy(false);
        }
    };

    const save = () => {
        const problem = treatmentFormError(form) ?? (endsOn === null ? "Le dernier jour doit être une date complète, par exemple 05/12/2026." : null);
        if (problem) {
            setError(problem);
            return;
        }
        const { pet_ids: petIds, ...draft } = treatmentDraftOf({ ...form, endsOn: endsOn ?? "" });
        run(async () => {
            if (treatment) {
                await careService.update(treatment.id, draft);
                return `Le traitement de ${treatment.pet_name} est modifié.`;
            }
            const created = await careService.create({ ...draft, pet_ids: petIds });
            return `Traitement ajouté pour ${created.map((item) => item.pet_name).join(", ")}.`;
        }, "Le traitement n'a pas pu être enregistré. Réessayez.");
    };

    return (
        <BottomSheet title={treatment ? "Modifier le traitement" : "Ajouter un traitement"} onClose={onClose} testID="treatment-editor">
            {treatment ? (
                <Title>{treatment.pet_name}</Title>
            ) : (
                <Question label="Pour quel animal ?">
                    {pets.map((pet) => (
                        <Chip key={pet.id} label={pet.name} on={form.petIds.includes(pet.id)} onPress={() => change({ petIds: toggled(form.petIds, pet.id) })} />
                    ))}
                </Question>
            )}
            <Field label="Médicament" value={form.medication} maxLength={100} onChangeText={(medication) => change({ medication })} placeholder="Cortivet, collyre, sirop…" />
            <Question label="Quantité à chaque prise">
                {QUICK_QUANTITIES.map((quick) => (
                    <Chip
                        key={quick.label}
                        single
                        label={quick.label}
                        accessibilityLabel={`Quantité ${quick.label}`}
                        on={form.freeQuantity.trim() === "" && form.quantity === quick.value}
                        onPress={() => change({ quantity: quick.value, freeQuantity: "" })}
                    />
                ))}
            </Question>
            <Field label="Autre quantité" value={form.freeQuantity} onChangeText={(freeQuantity) => change({ freeQuantity })} placeholder="1/3, 2 1/2, 0,8…" keyboardType="numbers-and-punctuation" />
            <Question label="Unité">
                {UNITS.map((unit) => (
                    <Chip key={unit} single label={unit} on={form.unit === unit} onPress={() => change({ unit })} />
                ))}
            </Question>
            <Field label="Autre unité" value={UNITS.includes(form.unit) ? "" : form.unit} maxLength={30} onChangeText={(unit) => change({ unit })} placeholder="Sachet, mg…" />
            <Notice>{`À chaque prise : ${dosePreview(form)}`}</Notice>
            <Question label="À quels repas ?">
                {MEAL_SLOTS.map((slot) => (
                    <Chip key={slot} label={SLOT_LABELS[slot]} on={form.slots.includes(slot)} onPress={() => change({ slots: toggled(form.slots, slot) })} />
                ))}
            </Question>
            <Field label="Consigne (facultatif)" value={form.instructions} maxLength={255} onChangeText={(instructions) => change({ instructions })} placeholder="Dans la pâtée, dans l'œil gauche…" />
            <DateField label="Dernier jour du traitement (facultatif)" value={form.endsOn} onChange={setEndsOn} />
            <Body muted>Le soin disparaît seul de la feuille après ce jour.</Body>
            <Problem>{error}</Problem>
            <Button label={treatment ? "Enregistrer" : "Ajouter le traitement"} onPress={save} disabled={busy} />
            {treatment && !confirming && (
                <>
                    <Button
                        kind="outline"
                        label={treatment.is_active ? "Suspendre" : "Reprendre"}
                        disabled={busy}
                        onPress={() =>
                            run(async () => {
                                await careService.update(treatment.id, { is_active: !treatment.is_active });
                                return treatment.is_active ? `Le traitement de ${treatment.pet_name} est suspendu.` : `Le traitement de ${treatment.pet_name} reprend.`;
                            }, "Le traitement n'a pas pu être modifié. Réessayez.")
                        }
                    />
                    <Button kind="dangerOutline" label="Supprimer" onPress={() => setConfirming(true)} disabled={busy} />
                </>
            )}
            {treatment && confirming && (
                <>
                    <Body>Supprimer ce traitement ? Les soins déjà cochés partent avec lui.</Body>
                    <Button
                        kind="danger"
                        label="Oui, supprimer"
                        disabled={busy}
                        onPress={() =>
                            run(async () => {
                                await careService.remove(treatment.id);
                                return `Le traitement de ${treatment.pet_name} est supprimé.`;
                            }, "Le traitement n'a pas pu être supprimé. Réessayez.")
                        }
                    />
                    <Button kind="link" label="Annuler" onPress={() => setConfirming(false)} disabled={busy} />
                </>
            )}
        </BottomSheet>
    );
};
