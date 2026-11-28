import React from "react";
import { Check, ClockCountdown, NotePencil } from "@phosphor-icons/react";
import type { MealSlot, SheetLine, SheetMeal } from "../../types/sheet";
import {
    FOOD_LABELS,
    formatGrams,
    formatRation,
    formatTime,
    mealForSlot,
} from "../../utils/sheet";

interface SheetRowProps {
    line: SheetLine;
    /** Moment de la journée dont on montre la coche. */
    slot: MealSlot;
    /** Vrai quand la feuille est rangée par repas : la quantité affichée est celle d'un repas. */
    perMeal?: boolean;
    showChecks: boolean;
    readOnly?: boolean;
    pending: Set<string>;
    onQuantity: (line: SheetLine) => void;
    onEdit: (line: SheetLine) => void;
    onToggle: (line: SheetLine, meal: SheetMeal) => void;
}

const TYPE_STYLES = {
    dur: "bg-feuille-dur-soft text-feuille-dur",
    mou: "bg-feuille-mou-soft text-feuille-mou",
} as const;

/** Une ligne de la feuille : qui mange, combien, quoi, et si c'est fait. */
const SheetRow: React.FC<SheetRowProps> = ({
    line,
    slot,
    perMeal = false,
    showChecks,
    readOnly = false,
    pending,
    onQuantity,
    onEdit,
    onToggle,
}) => {
    const meal = mealForSlot(line, slot);
    const check = meal?.check ?? null;
    const waitingCheck = meal ? pending.has(`check:${line.id}:${meal.meal}`) : false;
    const waitingLine = pending.has(`line:${line.id}`);
    const ration = perMeal
        ? formatGrams(line.quantity_per_meal)
        : formatRation(line);

    return (
        <li
            data-testid={`line-${line.id}`}
            data-label={line.label}
            className="flex items-stretch gap-2 rounded-2xl border border-feuille-line bg-feuille-surface py-1.5 pl-3 pr-2"
        >
            <button
                type="button"
                onClick={() => onEdit(line)}
                disabled={readOnly}
                data-testid="line-open"
                aria-label={`${line.label} : modifier la ligne`}
                className="flex min-h-[52px] min-w-0 flex-1 flex-col justify-center rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
            >
                <span
                    className="block w-full truncate text-[1.15em] font-bold leading-tight text-feuille-ink"
                    data-testid="line-label"
                >
                    {line.label}
                </span>
                <span className="mt-0.5 flex w-full min-w-0 items-center gap-1.5 text-[1em] leading-tight">
                    <span
                        className={`flex-shrink-0 rounded-md px-1.5 py-0.5 font-bold ${TYPE_STYLES[line.food_type]}`}
                        data-testid="line-type"
                        title={FOOD_LABELS[line.food_type].long}
                    >
                        {FOOD_LABELS[line.food_type].short}
                    </span>
                    {check && showChecks ? (
                        <span
                            className="min-w-0 truncate font-semibold text-feuille-sauge"
                            data-testid="line-done"
                        >
                            {waitingCheck ? (
                                <>
                                    <ClockCountdown
                                        size={16}
                                        weight="bold"
                                        className="mr-1 inline -translate-y-px"
                                        aria-hidden="true"
                                    />
                                    {check.by}, en attente d&apos;envoi
                                </>
                            ) : (
                                <>
                                    {check.by}, {formatTime(check.at)}
                                </>
                            )}
                        </span>
                    ) : (
                        line.note && (
                            <span
                                className="min-w-0 truncate text-feuille-muted"
                                data-testid="line-note"
                            >
                                <NotePencil
                                    size={16}
                                    className="mr-1 inline -translate-y-px"
                                    aria-hidden="true"
                                />
                                {line.note}
                            </span>
                        )
                    )}
                </span>
            </button>

            <button
                type="button"
                onClick={() => onQuantity(line)}
                disabled={readOnly}
                data-testid="line-quantity"
                aria-label={`${line.label} : ${ration}${perMeal ? " pour ce repas" : " par jour"}. Changer la quantité`}
                className={`flex min-h-[52px] flex-shrink-0 flex-col items-center justify-center self-center rounded-xl border-2 px-2.5 text-[1.15em] font-bold tabular-nums leading-tight text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                    waitingLine
                        ? "border-dashed border-feuille-dur bg-feuille-dur-soft"
                        : "border-feuille-line bg-white"
                }`}
            >
                <span className="whitespace-nowrap">{ration}</span>
                {waitingLine && (
                    <span
                        className="whitespace-nowrap text-[0.87em] font-semibold text-feuille-dur"
                        data-testid="line-waiting"
                    >
                        en attente
                    </span>
                )}
            </button>

            {showChecks &&
                (meal ? (
                    <button
                        type="button"
                        onClick={() => onToggle(line, meal)}
                        disabled={readOnly}
                        aria-pressed={!!check}
                        data-testid="line-check"
                        aria-label={
                            check
                                ? `${line.label}, ${meal.label.toLowerCase()} : donné par ${check.by} à ${formatTime(check.at)}. Annuler`
                                : `${line.label}, ${meal.label.toLowerCase()} : pas encore donné. Marquer comme donné`
                        }
                        className={`flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center self-center rounded-full border-[3px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 ${
                            check
                                ? "border-feuille-sauge bg-feuille-sauge text-white"
                                : "border-feuille-sauge bg-white text-transparent"
                        } ${waitingCheck ? "border-dashed" : ""}`}
                    >
                        <Check size={28} weight="bold" aria-hidden="true" />
                    </button>
                ) : (
                    <span
                        className="h-[52px] w-[52px] flex-shrink-0 self-center"
                        aria-hidden="true"
                    />
                ))}
        </li>
    );
};

export default SheetRow;
