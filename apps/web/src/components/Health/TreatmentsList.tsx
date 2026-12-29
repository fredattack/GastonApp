import React from "react";
import { Link } from "react-router-dom";
import type { Treatment } from "@gastonapp/shared/types/care";
import { daysLeft } from "@gastonapp/shared/utils/health";
import { formatShortDate } from "@gastonapp/shared/utils/sheet";
import { houseToday, isFinished, mealsText } from "../Pets/PetCareTab";
import { EmptyCard } from "./HealthSection";

interface TreatmentGroup {
    key: string;
    first: Treatment;
    pets: { id: number; name: string }[];
}

export const groupTreatments = (treatments: Treatment[], today: string = houseToday()): TreatmentGroup[] => {
    const groups = new Map<string, TreatmentGroup>();
    treatments
        .filter((treatment) => !isFinished(treatment, today))
        .forEach((treatment) => {
            const key = [treatment.medication, treatment.dose, treatment.meal_slots.join("+"), treatment.ends_on ?? "", treatment.is_active].join("|");
            const group = groups.get(key) ?? { key, first: treatment, pets: [] };
            group.pets.push({ id: treatment.pet_id, name: treatment.pet_name });
            groups.set(key, group);
        });
    return [...groups.values()];
};

const progress = (treatment: Treatment, today: string): number | null => {
    if (!treatment.ends_on) return null;
    const total = daysLeft(treatment.ends_on, treatment.starts_on);
    if (total <= 0) return 100;
    return Math.min(100, Math.max(0, Math.round((daysLeft(today, treatment.starts_on) / total) * 100)));
};

const endText = (treatment: Treatment, today: string): string => {
    if (!treatment.ends_on) return "en continu";
    const left = daysLeft(treatment.ends_on, today);
    const remaining = left <= 0 ? "dernier jour" : `${left} jour${left > 1 ? "s" : ""}`;
    return `jusqu'au ${formatShortDate(treatment.ends_on)} (${remaining})`;
};

const TreatmentsList: React.FC<{ treatments: Treatment[]; emptyText: string }> = ({ treatments, emptyText }) => {
    const today = houseToday();
    const groups = groupTreatments(treatments, today);
    if (groups.length === 0) return <EmptyCard testId="treatments-empty">{emptyText}</EmptyCard>;
    return (
        <ul className="space-y-1.5" data-testid="treatments-current">
            {groups.map(({ key, first, pets }) => {
                const done = progress(first, today);
                return (
                    <li
                        key={key}
                        data-testid={`treatment-${first.medication}`}
                        className="rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2 leading-tight"
                    >
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[1.1em] font-bold">
                            {first.medication}
                            {pets.map((pet) => (
                                <Link
                                    key={pet.id}
                                    to={`/content/pets/${pet.id}?onglet=soins`}
                                    className="rounded-md bg-feuille-sauge-soft px-1.5 text-base font-semibold text-feuille-sauge underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                >
                                    {pet.name}
                                </Link>
                            ))}
                            {!first.is_active && (
                                <span className="rounded-md bg-feuille-mou-soft px-1.5 text-base font-semibold text-feuille-mou">suspendu</span>
                            )}
                        </p>
                        <p className="mt-0.5 text-base">
                            <span className="font-semibold tabular-nums">{first.dose || "une dose"}</span> · {mealsText(first)} ·{" "}
                            <span data-testid="treatment-end">{endText(first, today)}</span>
                        </p>
                        {done !== null && (
                            <div
                                role="progressbar"
                                aria-label={`Avancement du traitement ${first.medication}`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={done}
                                className="mt-1.5 h-2 overflow-hidden rounded-full bg-feuille-line/70"
                            >
                                <div className="h-full rounded-full bg-feuille-sauge" style={{ width: `${done}%` }} />
                            </div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
};

export default TreatmentsList;
