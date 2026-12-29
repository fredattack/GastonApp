import React, { useCallback, useEffect, useState } from "react";
import { CaretDown, FirstAidKit, PencilSimple, Plus, StopCircle } from "@phosphor-icons/react";
import type { Treatment } from "@gastonapp/shared/types/care";
import type { SheetPet } from "@gastonapp/shared/types/sheet";
import { formatShortDate, HOUSE_TIMEZONE, MEAL_SLOTS, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import TreatmentEditor from "../Care/TreatmentEditor";
import { careService } from "../../services/CareService";
import { apiErrorMessage } from "../../services/SheetService";

interface PetCareTabProps {
    pet: SheetPet;
    openEditorOnMount?: boolean;
}

type Editing = { mode: "add" } | { mode: "edit"; id: number } | null;

export const houseToday = (now: Date = new Date()): string =>
    new Intl.DateTimeFormat("fr-CA", { timeZone: HOUSE_TIMEZONE }).format(now);

export const isFinished = (treatment: Treatment, today: string = houseToday()): boolean =>
    treatment.is_over || (!treatment.is_active && treatment.ends_on !== null && treatment.ends_on <= today);

export const mealsText = (treatment: Treatment): string =>
    MEAL_SLOTS.filter((slot) => treatment.meal_slots.includes(slot))
        .map((slot) => SLOT_LABELS[slot].toLowerCase())
        .join(", ");

export const periodText = (treatment: Treatment): string => {
    const since = `depuis le ${formatShortDate(treatment.starts_on)}`;
    return treatment.ends_on ? `${since}, jusqu'au ${formatShortDate(treatment.ends_on)}` : `${since}, en continu`;
};

const PetCareTab: React.FC<PetCareTabProps> = ({ pet, openEditorOnMount = false }) => {
    const [treatments, setTreatments] = useState<Treatment[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [editing, setEditing] = useState<Editing>(openEditorOnMount ? { mode: "add" } : null);
    const [confirmStop, setConfirmStop] = useState<number | null>(null);
    const [busy, setBusy] = useState<number | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [showFinished, setShowFinished] = useState(false);

    const load = useCallback(async () => {
        try {
            const all = await careService.list();
            setTreatments(all.filter((treatment) => treatment.pet_id === pet.id));
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, [pet.id]);

    useEffect(() => {
        load();
    }, [load]);

    const stop = async (treatment: Treatment) => {
        setBusy(treatment.id);
        setError(null);
        try {
            await careService.update(treatment.id, { ends_on: houseToday(), is_active: false });
            setMessage(`Le traitement ${treatment.medication} de ${pet.name} est arrêté.`);
            setConfirmStop(null);
            await load();
        } catch (failure) {
            setError(apiErrorMessage(failure, "Le traitement n'a pas pu être arrêté. Réessayez."));
        } finally {
            setBusy(null);
        }
    };

    const today = houseToday();
    const current = (treatments ?? []).filter((treatment) => !isFinished(treatment, today));
    const finished = (treatments ?? []).filter((treatment) => isFinished(treatment, today));

    const row = (treatment: Treatment, ended: boolean) => (
        <li
            key={treatment.id}
            data-testid={`pet-treatment-${treatment.medication}`}
            data-state={ended ? "finished" : treatment.is_active ? "active" : "suspended"}
            className="rounded-xl bg-feuille-surface py-2 pl-3 pr-1.5"
        >
            <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-[1.1em] font-bold">
                        {treatment.medication}
                        {!ended && !treatment.is_active && (
                            <span className="ml-2 rounded-full bg-feuille-mou-soft px-2 text-base font-semibold text-feuille-mou">
                                suspendu
                            </span>
                        )}
                    </p>
                    <p className="text-[1em]">
                        <span className="font-semibold tabular-nums" data-testid="pet-treatment-dose">
                            {treatment.dose || "une dose"}
                        </span>
                        <span data-testid="pet-treatment-meals"> · {mealsText(treatment)}</span>
                    </p>
                    {treatment.instructions && <p className="text-feuille-muted">{treatment.instructions}</p>}
                    <p className="text-feuille-muted" data-testid="pet-treatment-period">
                        {periodText(treatment)}
                    </p>
                </div>
                <button
                    type="button"
                    data-testid="pet-treatment-edit"
                    onClick={() => setEditing({ mode: "edit", id: treatment.id })}
                    aria-label={`Modifier le traitement ${treatment.medication}`}
                    className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-feuille-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                >
                    <PencilSimple size={22} aria-hidden="true" />
                </button>
            </div>
            {!ended && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {confirmStop === treatment.id ? (
                        <>
                            <button
                                type="button"
                                disabled={busy === treatment.id}
                                onClick={() => stop(treatment)}
                                data-testid="pet-treatment-stop-confirm"
                                className="min-h-[44px] rounded-full bg-feuille-danger px-4 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger disabled:opacity-50"
                            >
                                Oui, arrêter aujourd'hui
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirmStop(null)}
                                data-testid="pet-treatment-stop-cancel"
                                className="min-h-[44px] rounded-full border-2 border-feuille-line bg-white px-4 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                            >
                                Non
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setConfirmStop(treatment.id)}
                            data-testid="pet-treatment-stop"
                            className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-feuille-danger bg-white px-3 text-base font-semibold text-feuille-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger"
                        >
                            <StopCircle size={20} weight="bold" aria-hidden="true" />
                            Arrêter
                        </button>
                    )}
                </div>
            )}
        </li>
    );

    return (
        <div className="space-y-4 text-feuille-ink" data-testid="pet-care-tab">
            <button
                type="button"
                onClick={() => setEditing({ mode: "add" })}
                data-testid="pet-add-treatment"
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-feuille-sauge px-4 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
            >
                <Plus size={22} weight="bold" aria-hidden="true" />
                Ajouter un traitement
            </button>

            {message && (
                <p role="status" data-testid="pet-care-message" className="rounded-xl bg-feuille-sauge-soft px-3 py-2 text-base font-semibold text-feuille-sauge">
                    {message}
                </p>
            )}
            {error && (
                <p role="alert" data-testid="pet-care-error" className="text-base font-semibold text-feuille-danger">
                    {error}
                </p>
            )}

            {failed && (
                <p role="alert" className="text-base font-semibold text-feuille-danger" data-testid="pet-care-failed">
                    Les traitements n'ont pas pu être chargés.{" "}
                    <button type="button" onClick={load} className="underline">
                        Réessayer
                    </button>
                </p>
            )}

            {treatments === null && !failed && <p className="text-feuille-muted">Chargement des traitements…</p>}

            {treatments !== null && (
                <section
                    aria-label="Traitements en cours"
                    data-testid="pet-care-current"
                    className="rounded-2xl border-2 border-feuille-dur bg-feuille-dur-soft p-2"
                >
                    <h2 className="flex items-center gap-2 px-1 text-[1.1em] font-bold text-feuille-dur">
                        <FirstAidKit size={24} weight="bold" aria-hidden="true" />
                        Traitements en cours
                    </h2>
                    {current.length === 0 ? (
                        <p className="px-1 py-2 text-base" data-testid="pet-care-empty">
                            Aucun traitement en cours pour {pet.name}.
                        </p>
                    ) : (
                        <ul className="mt-1 space-y-1.5">{current.map((treatment) => row(treatment, false))}</ul>
                    )}
                </section>
            )}

            {finished.length > 0 && (
                <section aria-label="Traitements finis" data-testid="pet-care-finished" className="rounded-2xl border-2 border-feuille-line bg-white p-2">
                    <button
                        type="button"
                        aria-expanded={showFinished}
                        onClick={() => setShowFinished((open) => !open)}
                        data-testid="pet-care-finished-toggle"
                        className="flex min-h-[44px] w-full items-center justify-between px-1 text-[1.1em] font-bold text-feuille-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                    >
                        Traitements finis ({finished.length})
                        <CaretDown size={20} weight="bold" aria-hidden="true" className={showFinished ? "rotate-180" : ""} />
                    </button>
                    {showFinished && <ul className="mt-1 space-y-1.5">{finished.map((treatment) => row(treatment, true))}</ul>}
                </section>
            )}

            {editing && (
                <TreatmentEditor
                    pets={[pet]}
                    treatmentId={editing.mode === "edit" ? editing.id : undefined}
                    onClose={() => setEditing(null)}
                    onSaved={(saved) => {
                        setMessage(saved);
                        load();
                    }}
                />
            )}
        </div>
    );
};

export default PetCareTab;
