import React from "react";
import type { SheetTotals } from "../../types/sheet";
import { foodTone, formatGrams } from "../../utils/sheet";

interface TotalsBarProps {
    totals: SheetTotals;
}

export const TONE_STYLES = {
    dur: "bg-feuille-dur-soft text-feuille-dur",
    mou: "bg-feuille-mou-soft text-feuille-mou",
    autre: "bg-feuille-sauge-soft text-feuille-sauge",
} as const;

const amount = (quantity: number, unit: string): string =>
    unit === "g" ? formatGrams(quantity) : `${quantity}\u00a0${unit}`;

/** Totaux du jour par aliment, calculés à partir des menus et toujours visibles. */
const TotalsBar: React.FC<TotalsBarProps> = ({ totals }) => (
    <div
        data-testid="sheet-totals"
        role="status"
        aria-label={`Total par jour : ${totals.by_food
            .map((total) => `${total.food_type} ${amount(total.quantity, total.unit)}`)
            .join(", ")}`}
        className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 border-t border-feuille-line bg-feuille-surface px-3 py-2"
    >
        <span className="mr-auto text-base font-semibold leading-tight text-feuille-ink">
            Total
            <span className="hidden min-[430px]:inline"> par jour</span>
        </span>
        {totals.by_food.map((total) => (
            <span
                key={total.key}
                className={`rounded-xl px-2 py-1 text-base font-bold tabular-nums ${TONE_STYLES[foodTone(total.key)]}`}
            >
                {total.food_type.toLowerCase()}{" "}
                <span data-testid={`total-${total.key}`}>
                    {amount(total.quantity, total.unit)}
                </span>
            </span>
        ))}
    </div>
);

export default TotalsBar;
