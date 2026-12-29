import React, { useEffect, useState } from "react";
import type { Treatment, TreatmentDraft } from "@gastonapp/shared/types/care";
import type { MealSlot, SheetPet } from "@gastonapp/shared/types/sheet";
import { SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import BottomSheet from "../Sheet/BottomSheet";
import { apiErrorMessage } from "../../services/SheetService";
import {
    careService,
    formatQuantity,
    parseQuantity,
    QUICK_QUANTITIES,
    UNITS,
} from "../../services/CareService";

interface TreatmentEditorProps {
    pets: SheetPet[];
    treatmentId?: number;
    defaultSlot?: MealSlot;
    onClose: () => void;
    onSaved: (message: string) => void;
}

const SLOTS: MealSlot[] = ["morning", "noon", "evening"];

const chip = (selected: boolean): string =>
    `min-h-[44px] rounded-full border-2 px-3 text-base font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
        selected ? "border-feuille-sauge bg-feuille-sauge text-white" : "border-feuille-line bg-white text-feuille-ink"
    }`;

const field =
    "mt-1 min-h-[48px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg focus:border-feuille-sauge focus:outline-none";

const TreatmentEditor: React.FC<TreatmentEditorProps> = ({ pets, treatmentId, defaultSlot, onClose, onSaved }) => {
    const editing = treatmentId !== undefined;
    const [existing, setExisting] = useState<Treatment | null>(null);
    const [petIds, setPetIds] = useState<number[]>(() => (pets.length === 1 ? [pets[0].id] : []));
    const [medication, setMedication] = useState("");
    const [quantity, setQuantity] = useState<number | null>(1);
    const [freeQuantity, setFreeQuantity] = useState("");
    const [unit, setUnit] = useState<string>("comprimé");
    const [slots, setSlots] = useState<MealSlot[]>(() => [defaultSlot ?? "morning"]);
    const [instructions, setInstructions] = useState("");
    const [endsOn, setEndsOn] = useState("");
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!editing) return undefined;
        let current = true;
        careService.list().then((all) => {
            const found = all.find((treatment) => treatment.id === treatmentId) ?? null;
            if (!current || !found) return;
            setExisting(found);
            setPetIds([found.pet_id]);
            setMedication(found.medication);
            setQuantity(found.quantity);
            setFreeQuantity(
                found.quantity !== null && !QUICK_QUANTITIES.some((quick) => quick.value === found.quantity)
                    ? formatQuantity(found.quantity)
                    : "",
            );
            setUnit(found.unit ?? "");
            setSlots(found.meal_slots);
            setInstructions(found.instructions ?? "");
            setEndsOn(found.ends_on ?? "");
        });
        return () => {
            current = false;
        };
    }, [editing, treatmentId]);

    const togglePet = (id: number) =>
        setPetIds((current) => (current.includes(id) ? current.filter((petId) => petId !== id) : [...current, id]));
    const toggleSlot = (slot: MealSlot) =>
        setSlots((current) =>
            current.includes(slot) ? current.filter((item) => item !== slot) : SLOTS.filter((item) => item === slot || current.includes(item)),
        );

    const typedQuantity = freeQuantity.trim() === "" ? null : parseQuantity(freeQuantity);
    const finalQuantity = freeQuantity.trim() === "" ? quantity : typedQuantity;
    const quantityInvalid = freeQuantity.trim() !== "" && typedQuantity === null;
    const preview = `${finalQuantity !== null ? formatQuantity(finalQuantity) : ""} ${unit}`.trim();

    const save = async () => {
        setError(null);
        if (!editing && petIds.length === 0) return setError("Choisissez au moins un animal.");
        if (medication.trim() === "") return setError("Indiquez le médicament.");
        if (slots.length === 0) return setError("Choisissez au moins un repas.");
        if (quantityInvalid) return setError("La quantité doit être un nombre ou une fraction (½, 3/4, 1 1/2).");
        const draft: TreatmentDraft = {
            pet_ids: petIds,
            medication: medication.trim(),
            quantity: finalQuantity,
            unit: unit.trim() || null,
            meal_slots: slots,
            instructions: instructions.trim() || null,
            ends_on: endsOn || null,
        };
        setSaving(true);
        try {
            if (editing && existing) {
                const { pet_ids: _ignored, ...patch } = draft;
                await careService.update(existing.id, patch);
                onSaved(`Le traitement de ${existing.pet_name} est modifié.`);
            } else {
                const created = await careService.create(draft);
                onSaved(`Traitement ajouté pour ${created.map((treatment) => treatment.pet_name).join(", ")}.`);
            }
            onClose();
        } catch (failure) {
            setError(apiErrorMessage(failure, "Le traitement n'a pas pu être enregistré. Réessayez."));
        } finally {
            setSaving(false);
        }
    };

    const suspend = async () => {
        if (!existing) return;
        setSaving(true);
        try {
            await careService.update(existing.id, { is_active: !existing.is_active });
            onSaved(existing.is_active ? `Le traitement de ${existing.pet_name} est suspendu.` : `Le traitement de ${existing.pet_name} reprend.`);
            onClose();
        } catch (failure) {
            setError(apiErrorMessage(failure, "Le traitement n'a pas pu être modifié. Réessayez."));
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        if (!existing) return;
        setSaving(true);
        try {
            await careService.remove(existing.id);
            onSaved(`Le traitement de ${existing.pet_name} est supprimé.`);
            onClose();
        } catch (failure) {
            setError(apiErrorMessage(failure, "Le traitement n'a pas pu être supprimé. Réessayez."));
        } finally {
            setSaving(false);
        }
    };

    return (
        <BottomSheet title={editing ? "Modifier le traitement" : "Ajouter un traitement"} onClose={onClose} testId="treatment-editor">
            <div className="space-y-4 text-feuille-ink">
                {editing ? (
                    <p className="text-lg font-bold" data-testid="treatment-pet">{existing?.pet_name ?? "…"}</p>
                ) : (
                    <fieldset>
                        <legend className="text-base font-bold">Pour quel animal ?</legend>
                        <div className="mt-1 flex flex-wrap gap-2">
                            {pets.map((pet) => (
                                <button
                                    key={pet.id}
                                    type="button"
                                    aria-pressed={petIds.includes(pet.id)}
                                    data-testid={`treatment-pet-${pet.name}`}
                                    onClick={() => togglePet(pet.id)}
                                    className={chip(petIds.includes(pet.id))}
                                >
                                    {pet.name}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                )}

                <label className="block text-base font-bold">
                    Médicament
                    <input
                        type="text"
                        value={medication}
                        maxLength={100}
                        onChange={(event) => setMedication(event.target.value)}
                        data-testid="treatment-medication"
                        placeholder="Cortivet, collyre, sirop…"
                        className={field}
                    />
                </label>

                <fieldset>
                    <legend className="text-base font-bold">Quantité à chaque prise</legend>
                    <div className="mt-1 grid grid-cols-6 gap-1.5">
                        {QUICK_QUANTITIES.map((quick) => {
                            const selected = freeQuantity.trim() === "" && quantity === quick.value;
                            return (
                                <button
                                    key={quick.label}
                                    type="button"
                                    aria-pressed={selected}
                                    aria-label={`Quantité ${quick.label}`}
                                    data-testid={`treatment-quantity-${quick.label}`}
                                    onClick={() => {
                                        setQuantity(quick.value);
                                        setFreeQuantity("");
                                    }}
                                    className={`${chip(selected)} px-0 text-xl tabular-nums`}
                                >
                                    {quick.label}
                                </button>
                            );
                        })}
                    </div>
                    <label className="mt-2 block text-base font-semibold text-feuille-muted">
                        Autre quantité
                        <input
                            type="text"
                            inputMode="decimal"
                            value={freeQuantity}
                            onChange={(event) => setFreeQuantity(event.target.value)}
                            data-testid="treatment-quantity-free"
                            placeholder="1/3, 2 1/2, 0,8…"
                            aria-invalid={quantityInvalid}
                            className={field}
                        />
                    </label>
                </fieldset>

                <fieldset>
                    <legend className="text-base font-bold">Unité</legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                        {UNITS.map((item) => (
                            <button
                                key={item}
                                type="button"
                                aria-pressed={unit === item}
                                data-testid={`treatment-unit-${item}`}
                                onClick={() => setUnit(item)}
                                className={chip(unit === item)}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                    <input
                        type="text"
                        value={UNITS.includes(unit) ? "" : unit}
                        maxLength={30}
                        onChange={(event) => setUnit(event.target.value)}
                        data-testid="treatment-unit-free"
                        placeholder="Autre unité : sachet, mg…"
                        aria-label="Autre unité"
                        className={field}
                    />
                </fieldset>

                <p className="rounded-xl bg-feuille-sauge-soft px-3 py-2 text-lg font-bold text-feuille-sauge" data-testid="treatment-preview">
                    À chaque prise : {preview || "une dose"}
                </p>

                <fieldset>
                    <legend className="text-base font-bold">À quels repas ?</legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                        {SLOTS.map((slot) => (
                            <button
                                key={slot}
                                type="button"
                                aria-pressed={slots.includes(slot)}
                                data-testid={`treatment-slot-${slot}`}
                                onClick={() => toggleSlot(slot)}
                                className={chip(slots.includes(slot))}
                            >
                                {SLOT_LABELS[slot]}
                            </button>
                        ))}
                    </div>
                </fieldset>

                <label className="block text-base font-bold">
                    Consigne (facultatif)
                    <input
                        type="text"
                        value={instructions}
                        maxLength={255}
                        onChange={(event) => setInstructions(event.target.value)}
                        data-testid="treatment-instructions"
                        placeholder="Dans la pâtée, dans l'œil gauche…"
                        className={field}
                    />
                </label>

                <label className="block text-base font-bold">
                    Dernier jour du traitement (facultatif)
                    <input
                        type="date"
                        value={endsOn}
                        onChange={(event) => setEndsOn(event.target.value)}
                        data-testid="treatment-ends-on"
                        className={field}
                    />
                    <span className="mt-1 block text-base font-normal text-feuille-muted">
                        Le soin disparaît seul de la feuille après ce jour.
                    </span>
                </label>

                {error && (
                    <p role="alert" data-testid="treatment-error" className="text-base font-semibold text-feuille-danger">
                        {error}
                    </p>
                )}

                <button
                    type="button"
                    disabled={saving}
                    onClick={save}
                    data-testid="treatment-save"
                    className="min-h-[52px] w-full rounded-full bg-feuille-sauge px-4 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50"
                >
                    {editing ? "Enregistrer" : "Ajouter le traitement"}
                </button>

                {editing && existing && (
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={suspend}
                            data-testid="treatment-suspend"
                            className="min-h-[48px] rounded-full border-2 border-feuille-line bg-white px-2 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                        >
                            {existing.is_active ? "Suspendre" : "Reprendre"}
                        </button>
                        {confirmDelete ? (
                            <button
                                type="button"
                                disabled={saving}
                                onClick={remove}
                                data-testid="treatment-delete-confirm"
                                className="min-h-[48px] rounded-full bg-feuille-danger px-2 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger"
                            >
                                Oui, supprimer
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => setConfirmDelete(true)}
                                data-testid="treatment-delete"
                                className="min-h-[48px] rounded-full border-2 border-feuille-danger bg-white px-2 text-base font-semibold text-feuille-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger"
                            >
                                Supprimer
                            </button>
                        )}
                    </div>
                )}
                {confirmDelete && (
                    <p className="text-base text-feuille-muted" data-testid="treatment-delete-warning">
                        Les soins déjà cochés de ce traitement partent avec lui.
                    </p>
                )}
            </div>
        </BottomSheet>
    );
};

export default TreatmentEditor;
