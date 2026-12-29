import React from "react";
import { Check, ClockCountdown, HourglassMedium, NotePencil } from "@phosphor-icons/react";
import type { MealSlot, SheetLine, SheetMeal, SheetPet } from "@gastonapp/shared/types/sheet";
import {
    foodTone,
    formatGrams,
    formatRation,
    formatTime,
    mealForSlot,
    SLOT_LABELS,
} from "@gastonapp/shared/utils/sheet";
import PetAvatar from "../Pets/PetAvatar";
import { TONE_STYLES } from "./TotalsBar";
import CheckedWith from "./CheckedWith";
import LineLeftover, { type LineLeftoverState } from "./LineLeftover";

interface SheetRowProps {
    line: SheetLine;
    photos?: SheetPet[];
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
    menu?: React.ReactNode;
    leftover?: LineLeftoverState | null;
    onLeftoverSaved?: () => void;
}

/** Une ligne de la feuille : qui mange, combien, quoi, et si c'est fait. */
const SheetRow: React.FC<SheetRowProps> = ({
    line,
    photos = [],
    slot,
    perMeal = false,
    showChecks,
    readOnly = false,
    pending,
    onQuantity,
    onEdit,
    onToggle,
    menu,
    leftover = null,
    onLeftoverSaved,
}) => {
    const meal = mealForSlot(line, slot);
    const check = meal?.check ?? null;
    const waitingCheck = meal ? pending.has(`check:${line.id}:${meal.slot}`) : false;
    const waitingLine = pending.has(`line:${line.id}`);
    const ration = perMeal
        ? formatGrams(meal?.quantity ?? 0)
        : formatRation(line, slot);
    const partly = !!meal && !check && meal.done > 0;
    const unfinished = (meal?.pets ?? []).filter((pet) => pet.unfinished).map((pet) => pet.name);
    const marked = unfinished.length > 0 && showChecks;
    const elsewhere = !meal
        ? line.meals.map((item) => SLOT_LABELS[item.slot].toLowerCase()).join(" et ")
        : null;

    return (
        <li
            data-testid={`line-${line.id}`}
            data-label={line.label}
            data-unfinished={marked ? "true" : undefined}
            className={`rounded-2xl py-1.5 pl-3 ${menu ? "pr-0.5" : "pr-2"} ${
                marked
                    ? "border-2 border-feuille-mou bg-feuille-mou-soft"
                    : "border border-feuille-line bg-feuille-surface"
            }`}
        >
            <div className="flex items-stretch gap-2">
            {photos.length > 0 && (
                <span className="flex flex-shrink-0 items-center" data-testid="line-photos">
                    {photos.slice(0, 2).map((pet, index) => (
                        <PetAvatar
                            key={pet.id}
                            name={pet.name}
                            species={pet.species}
                            src={pet.photo_url}
                            size={40}
                            className={index > 0 ? "-ml-4" : ""}
                            testId="line-photo"
                        />
                    ))}
                </span>
            )}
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
                <span className={`mt-0.5 flex w-full min-w-0 items-center gap-x-1.5 gap-y-1 text-[1em] leading-tight ${marked ? "flex-wrap" : ""}`}>
                    <span
                        className={`max-w-[9em] flex-shrink-0 truncate rounded-md px-1.5 py-0.5 font-bold ${TONE_STYLES[foodTone(line.food_key)]} ${
                            check && showChecks
                                ? "max-[429px]:h-[1em] max-[429px]:w-[1em] max-[429px]:overflow-hidden max-[429px]:rounded-full max-[429px]:p-0 max-[429px]:text-transparent"
                                : ""
                        }`}
                        data-testid="line-type"
                        title={line.food_type}
                    >
                        {line.food_type.toLowerCase()}
                    </span>
                    {line.quantity_per_pet !== null && !check && !partly && !line.note && (
                        <span
                            className="hidden min-w-0 truncate text-feuille-muted min-[430px]:inline"
                            data-testid="line-per-pet"
                        >
                            {formatGrams(line.quantity_per_pet, 2)} chacun
                        </span>
                    )}
                    {partly && showChecks && (
                        <span
                            className="min-w-0 truncate font-semibold text-feuille-dur"
                            data-testid="line-partly"
                        >
                            {meal.done} sur {meal.total} donnés
                        </span>
                    )}
                    {meal?.check_with && showChecks && !check && !line.note && (
                        <span
                            className="min-w-0 truncate text-feuille-muted"
                            data-testid="line-checked-with"
                        >
                            avec {meal.check_with.toLowerCase()}
                        </span>
                    )}
                    {elsewhere && showChecks && !line.note && (
                        <span
                            className="min-w-0 truncate text-feuille-muted"
                            data-testid="line-elsewhere"
                        >
                            le {elsewhere}
                        </span>
                    )}
                    {unfinished.length > 0 && showChecks && (
                        <span
                            className={`inline-flex items-center gap-1 rounded-full bg-feuille-mou px-2 py-0.5 font-bold text-white ${line.pet_ids.length > 1 ? "min-w-0 truncate" : "flex-shrink-0 whitespace-nowrap"}`}
                            data-testid="line-unfinished"
                        >
                            <HourglassMedium size={16} weight="bold" className="flex-shrink-0" aria-hidden="true" />
                            <span className="min-w-0 truncate">
                                {line.pet_ids.length > 1 ? `${unfinished.join(", ")} : pas fini` : "pas fini"}
                            </span>
                        </span>
                    )}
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
                                    en attente
                                </>
                            ) : (
                                <>
                                    {check.by}, {formatTime(check.at)}
                                </>
                            )}
                        </span>
                    ) : (
                        line.note &&
                        !partly && (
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
                (meal?.check_with ? (
                    <CheckedWith meal={meal} label={line.label} />
                ) : meal ? (
                    <button
                        type="button"
                        onClick={() => onToggle(line, meal)}
                        disabled={readOnly}
                        aria-pressed={!!check}
                        data-testid="line-check"
                        aria-label={
                            check
                                ? `${line.label}, ${meal.label.toLowerCase()} : donné par ${check.by} à ${formatTime(check.at)}${marked ? `, ${unfinished.join(", ")} pas fini` : ""}. Annuler`
                                : `${line.label}, ${meal.label.toLowerCase()} : pas encore donné. Marquer comme donné`
                        }
                        className={`flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center self-center rounded-full border-[3px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 ${
                            check && marked
                                ? "border-feuille-mou bg-feuille-mou text-white"
                                : check
                                  ? "border-feuille-sauge bg-feuille-sauge text-white"
                                  : "border-feuille-sauge bg-white text-transparent"
                        } ${waitingCheck ? "border-dashed" : ""}`}
                    >
                        {check && marked ? (
                            <HourglassMedium size={28} weight="bold" aria-hidden="true" data-testid="line-check-unfinished" />
                        ) : (
                            <Check size={28} weight="bold" aria-hidden="true" />
                        )}
                    </button>
                ) : (
                    <span
                        className="h-[52px] w-[52px] flex-shrink-0 self-center"
                        aria-hidden="true"
                    />
                ))}
            {menu}
            </div>
            {marked && leftover && (
                <LineLeftover leftover={leftover} readOnly={readOnly} onSaved={onLeftoverSaved} />
            )}
        </li>
    );
};

export default SheetRow;
