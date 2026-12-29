import React from "react";
import { Check, Link } from "@phosphor-icons/react";
import type { SheetMeal } from "@gastonapp/shared/types/sheet";

interface CheckedWithProps {
    meal: SheetMeal;
    label: string;
    className?: string;
    testId?: string;
}

/** La case de ce repas est sur la ligne d'un autre aliment du même animal : ici, on la montre sans la doubler. */
const CheckedWith: React.FC<CheckedWithProps> = ({ meal, label, className = "h-[52px] w-[52px]", testId = "line-check-with" }) => (
    <span
        role="img"
        data-testid={testId}
        data-checked={meal.check ? "true" : "false"}
        title={`Se coche avec ${meal.check_with}`}
        aria-label={`${label}, ${meal.label.toLowerCase()} : se coche avec ${meal.check_with?.toLowerCase()}${meal.check ? ", donné" : ""}`}
        className={`flex flex-shrink-0 items-center justify-center self-center rounded-full border-[3px] border-dashed ${
            meal.check
                ? "border-feuille-sauge bg-feuille-sauge-soft text-feuille-sauge"
                : "border-feuille-line bg-white text-feuille-muted"
        } ${className}`}
    >
        {meal.check ? (
            <Check size={24} weight="bold" aria-hidden="true" />
        ) : (
            <Link size={22} weight="bold" aria-hidden="true" />
        )}
    </span>
);

export default CheckedWith;
