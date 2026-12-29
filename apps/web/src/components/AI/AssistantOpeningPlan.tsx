import React from "react";
import type { AssistantOpeningFood } from "@gastonapp/shared/types/assistant";
import { openingPlanIn } from "@gastonapp/shared/utils/assistant";
import { formatGrams } from "@gastonapp/shared/utils/sheet";
import { TONE_STYLES } from "../Sheet/TotalsBar";

const amount = (food: AssistantOpeningFood, grams: number): string =>
    food.unit === "g" ? formatGrams(grams) : `${grams}\u00a0${food.unit}`;

const AssistantOpeningPlan: React.FC<{ source: unknown }> = ({ source }) => {
    const opening = openingPlanIn(source);
    if (!opening || opening.foods.length === 0) return null;
    const restLabel = opening.scope === "day" ? "Reste ce soir" : `Reste après ${opening.after}`;

    return (
        <div className="mt-3 space-y-2" data-testid="assistant-opening">
            {opening.foods.map((food) => (
                <table
                    key={food.key}
                    data-testid={`assistant-opening-${food.key}`}
                    className="w-full overflow-hidden rounded-2xl border-2 border-feuille-line bg-white text-left text-base text-feuille-ink"
                >
                    <caption className="px-1 pb-1 text-left">
                        <span className={`inline-block rounded-lg px-2 py-0.5 text-lg font-bold ${TONE_STYLES[food.kind ?? "autre"]}`}>
                            {food.food_type}
                            {food.kind && <span className="font-semibold"> ({food.kind})</span>}
                        </span>
                    </caption>
                    <tbody className="divide-y divide-feuille-line">
                        <tr>
                            <th scope="row" className="whitespace-nowrap px-2 py-1.5 font-semibold text-feuille-muted">Besoin</th>
                            <td className="px-2 py-1.5 text-right font-bold tabular-nums" data-testid={`assistant-opening-need-${food.key}`}>{amount(food, food.need)}</td>
                        </tr>
                        {food.plan && (
                            <tr>
                                <th scope="row" className="whitespace-nowrap px-2 py-1.5 font-semibold text-feuille-muted">Déjà ouvert</th>
                                <td className="px-2 py-1.5 text-right tabular-nums" data-testid={`assistant-opening-opened-${food.key}`}>{formatGrams(food.plan.opened)}</td>
                            </tr>
                        )}
                        <tr className="bg-feuille-sauge-soft">
                            <th scope="row" className="whitespace-nowrap px-2 py-1.5 font-semibold">À sortir</th>
                            <td className="px-2 py-1.5 text-right font-bold" data-testid={`assistant-opening-take-${food.key}`}>{food.take.replace(/^Sortir /, "")}</td>
                        </tr>
                        {food.plan && (food.packages || food.plan.missing === 0) && (
                            <tr>
                                <th scope="row" className="whitespace-nowrap px-2 py-1.5 font-semibold text-feuille-muted">{restLabel}</th>
                                <td className="px-2 py-1.5 text-right tabular-nums" data-testid={`assistant-opening-rest-${food.key}`}>{formatGrams(food.plan.leftover)}</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            ))}
            {opening.saved && (
                <p className="text-base font-semibold text-feuille-sauge" data-testid="assistant-opening-saved">
                    Tailles et restes gardés pour la prochaine fois.
                </p>
            )}
        </div>
    );
};

export default AssistantOpeningPlan;
