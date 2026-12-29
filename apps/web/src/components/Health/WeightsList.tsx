import React from "react";
import type { HealthWeight } from "@gastonapp/shared/types/health";
import { formatShortDate } from "@gastonapp/shared/utils/sheet";
import { weightChangeText, weightText } from "@gastonapp/shared/utils/health";

const WeightsList: React.FC<{ weights: HealthWeight[] }> = ({ weights }) => (
    <ul className="space-y-1.5" data-testid="weights">
        {weights.map((weight) => {
            const change = weightChangeText(weight);
            return (
                <li
                    key={weight.pet_id}
                    data-testid={`weight-${weight.pet_name}`}
                    className="rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2 leading-tight"
                >
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[1.1em] font-bold">
                        {weight.pet_name} <span className="tabular-nums">{weightText(weight)}</span>
                        {change && weight.previous_measured_at && (
                            <span className="rounded-md bg-feuille-dur-soft px-1.5 text-base font-semibold text-feuille-dur">
                                {change} depuis le {formatShortDate(weight.previous_measured_at)}
                            </span>
                        )}
                    </p>
                    <p className="mt-0.5 text-base text-feuille-muted">pesé le {formatShortDate(weight.measured_at)}</p>
                </li>
            );
        })}
    </ul>
);

export default WeightsList;
