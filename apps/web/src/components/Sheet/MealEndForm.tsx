import React, { useState } from "react";
import { Check, CheckCircle, HourglassMedium } from "@phosphor-icons/react";
import type { LeftoverProposal } from "@gastonapp/shared/types/sheet";
import BottomSheet from "./BottomSheet";
import ReminderProposal from "./ReminderProposal";
import { leftoverService } from "../../services/LeftoverService";
import { apiErrorMessage } from "../../services/SheetService";

export interface MealEndPet {
    schedule_id: number;
    name: string;
    unfinished: boolean;
}

interface MealEndFormProps {
    mealLabel: string;
    pets: MealEndPet[];
    onClose: () => void;
    onSaved: () => void;
}

type Step =
    | { kind: "choosing" }
    | { kind: "saving" }
    | { kind: "done"; proposal: LeftoverProposal | null };

const MealEndForm: React.FC<MealEndFormProps> = ({ mealLabel, pets, onClose, onSaved }) => {
    const [unfinished, setUnfinished] = useState<Set<number>>(
        () => new Set(pets.filter((pet) => pet.unfinished).map((pet) => pet.schedule_id)),
    );
    const [step, setStep] = useState<Step>({ kind: "choosing" });
    const [error, setError] = useState<string | null>(null);

    const toggle = (scheduleId: number) =>
        setUnfinished((current) => {
            const next = new Set(current);
            if (next.has(scheduleId)) next.delete(scheduleId);
            else next.add(scheduleId);
            return next;
        });

    const save = async () => {
        setStep({ kind: "saving" });
        setError(null);
        try {
            const proposal = await leftoverService.markUnfinished({
                schedule_ids: [...unfinished],
                eaten_schedule_ids: pets.map((pet) => pet.schedule_id),
            });
            setStep({ kind: "done", proposal });
            onSaved();
        } catch (failure) {
            setStep({ kind: "choosing" });
            setError(apiErrorMessage(failure, "Le repas n'a pas pu être enregistré. Réessayez."));
        }
    };

    const eatenCount = pets.length - unfinished.size;

    return (
        <BottomSheet title={`Fin du repas du ${mealLabel.toLowerCase()}`} onClose={onClose} testId="meal-end">
            {step.kind !== "done" ? (
                <>
                    <p className="text-base text-feuille-muted">
                        Touchez les animaux qui n'ont pas tout fini. Les autres sont notés « mangé ».
                    </p>
                    <ul className="mt-3 space-y-1.5" data-testid="meal-end-pets">
                        {pets.map((pet) => {
                            const left = unfinished.has(pet.schedule_id);
                            return (
                                <li key={pet.schedule_id}>
                                    <button
                                        type="button"
                                        aria-pressed={left}
                                        data-testid={`meal-end-pet-${pet.name}`}
                                        data-state={left ? "unfinished" : "eaten"}
                                        onClick={() => toggle(pet.schedule_id)}
                                        className={`flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border-2 px-3 text-left text-lg font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                                            left
                                                ? "border-feuille-mou bg-feuille-mou-soft text-feuille-mou"
                                                : "border-feuille-line bg-feuille-surface text-feuille-ink"
                                        }`}
                                    >
                                        <span className="min-w-0 truncate">{pet.name}</span>
                                        <span className="flex flex-shrink-0 items-center gap-1 text-base">
                                            {left ? (
                                                <>
                                                    <HourglassMedium size={20} weight="bold" aria-hidden="true" />
                                                    Pas fini
                                                </>
                                            ) : (
                                                <>
                                                    <Check size={20} weight="bold" className="text-feuille-sauge" aria-hidden="true" />
                                                    Mangé
                                                </>
                                            )}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    {error && (
                        <p role="alert" data-testid="meal-end-error" className="mt-2 text-base font-semibold text-feuille-danger">
                            {error}
                        </p>
                    )}
                    <button
                        type="button"
                        data-testid="meal-end-save"
                        disabled={step.kind === "saving" || pets.length === 0}
                        onClick={save}
                        className="mt-3 min-h-[52px] w-full rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50"
                    >
                        {unfinished.size === 0
                            ? "Tous ont mangé"
                            : `Enregistrer : ${eatenCount} mangé${eatenCount > 1 ? "s" : ""}, ${unfinished.size} pas fini${unfinished.size > 1 ? "s" : ""}`}
                    </button>
                </>
            ) : (
                <>
                    <p
                        role="status"
                        data-testid="meal-end-done"
                        className="flex items-start gap-2 rounded-2xl border-2 border-feuille-sauge bg-feuille-sauge-soft p-3 text-lg font-semibold"
                    >
                        <CheckCircle size={26} weight="fill" className="mt-0.5 flex-shrink-0 text-feuille-sauge" aria-hidden="true" />
                        <span>
                            Repas du {mealLabel.toLowerCase()} noté
                            {step.proposal ? `, sauf ${step.proposal.pet_names.join(" et ")} : pas fini.` : " : tous ont mangé."}
                        </span>
                    </p>
                    {step.proposal && <ReminderProposal proposal={step.proposal} onSaved={onSaved} />}
                    <button
                        type="button"
                        data-testid="meal-end-close"
                        onClick={onClose}
                        className="mt-3 min-h-[48px] w-full rounded-full border-2 border-feuille-line bg-white text-lg font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                    >
                        Fermer
                    </button>
                </>
            )}
        </BottomSheet>
    );
};

export default MealEndForm;
