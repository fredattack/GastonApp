import React from "react";
import type { Sheet } from "@gastonapp/shared/types/sheet";
import { namesText, unfinishedMeals } from "@gastonapp/shared/utils/health";
import { foodKey, foodTone, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import { clockOf } from "../../services/LeftoverService";

const TONES = {
    dur: "bg-feuille-dur-soft text-feuille-dur",
    mou: "bg-feuille-mou-soft text-feuille-mou",
    autre: "bg-feuille-sauge-soft text-feuille-sauge",
};

interface UnfinishedMealsProps {
    sheet: Sheet;
    emptyText?: string | null;
}

const UnfinishedMeals: React.FC<UnfinishedMealsProps> = ({ sheet, emptyText = null }) => {
    const meals = unfinishedMeals(sheet);
    if (meals.length === 0) {
        return emptyText ? (
            <p data-testid="unfinished-empty" className="rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2.5 text-base">
                {emptyText}
            </p>
        ) : null;
    }
    return (
        <ul className="space-y-1.5" data-testid="unfinished-meals">
            {meals.map((meal) => (
                <li
                    key={meal.key}
                    data-testid={`unfinished-${meal.key}`}
                    className="rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2 leading-tight"
                >
                    <p className="text-[1.1em] font-bold">
                        {namesText(meal.pet_names)}{" "}
                        <span className={`ml-1 rounded-md px-1.5 text-base font-semibold ${TONES[foodTone(foodKey(meal.food))]}`}>
                            {meal.food}
                        </span>
                    </p>
                    <p className="text-base text-feuille-muted">
                        {SLOT_LABELS[meal.slot]} · reste à donner
                        {meal.reminder && (
                            <>
                                {" "}· rappel <span className="tabular-nums">{clockOf(meal.reminder.at)}</span>
                            </>
                        )}
                    </p>
                </li>
            ))}
        </ul>
    );
};

export default UnfinishedMeals;
