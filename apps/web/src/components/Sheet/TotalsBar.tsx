import React from "react";
import type { SheetTotals } from "../../types/sheet";
import { formatGrams } from "../../utils/sheet";

interface TotalsBarProps {
    totals: SheetTotals;
}

/** Totaux du jour par type, calculés seuls et toujours visibles. */
const TotalsBar: React.FC<TotalsBarProps> = ({ totals }) => (
    <div
        data-testid="sheet-totals"
        role="status"
        aria-label={`Total par jour : dur ${formatGrams(totals.dur)}, mou ${formatGrams(totals.mou)}`}
        className="flex items-center gap-2 border-t border-feuille-line bg-feuille-surface px-3 py-2"
    >
        <span className="mr-auto text-base font-semibold leading-tight text-feuille-ink">
            Total
            <span className="hidden min-[360px]:inline"> par jour</span>
        </span>
        <span className="rounded-xl bg-feuille-dur-soft px-2.5 py-1 text-lg font-bold tabular-nums text-feuille-dur">
            dur <span data-testid="total-dur">{formatGrams(totals.dur)}</span>
        </span>
        <span className="rounded-xl bg-feuille-mou-soft px-2.5 py-1 text-lg font-bold tabular-nums text-feuille-mou">
            mou <span data-testid="total-mou">{formatGrams(totals.mou)}</span>
        </span>
    </div>
);

export default TotalsBar;
