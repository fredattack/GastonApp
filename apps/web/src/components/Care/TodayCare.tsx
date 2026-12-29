import React from "react";
import { WarningCircle } from "@phosphor-icons/react";
import type { Sheet } from "@gastonapp/shared/types/sheet";
import { careSlots, missedCare, missedCareText } from "@gastonapp/shared/utils/health";
import SheetCare from "./SheetCare";

interface TodayCareProps {
    sheet: Sheet;
    onChanged: () => void;
    onOpen?: (treatmentId: number) => void;
    emptyText?: string;
}

export const MissedCareAlert: React.FC<{ sheet: Sheet }> = ({ sheet }) => {
    const missed = missedCare(sheet);
    if (missed.length === 0) return null;
    return (
        <ul role="alert" data-testid="missed-care" className="space-y-1.5">
            {missed.map((entry) => (
                <li
                    key={`${entry.item.treatment_id}-${entry.item.meal_slot}`}
                    className="flex items-center gap-2 rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft px-3 py-2 text-base font-semibold leading-tight text-feuille-danger"
                >
                    <WarningCircle size={24} weight="bold" className="flex-shrink-0" aria-hidden="true" />
                    <span>{missedCareText(entry)}</span>
                </li>
            ))}
        </ul>
    );
};

const TodayCare: React.FC<TodayCareProps> = ({ sheet, onChanged, onOpen, emptyText = "Aucun soin à donner aujourd'hui." }) => {
    const slots = careSlots(sheet);
    if (slots.length === 0) {
        return (
            <p data-testid="today-care-empty" className="rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2.5 text-base">
                {emptyText}
            </p>
        );
    }
    return (
        <div className="space-y-2" data-testid="today-care">
            {slots.map((slot) => (
                <SheetCare
                    key={slot}
                    slot={slot}
                    items={sheet.care?.[slot] ?? []}
                    readOnly={!sheet.is_today}
                    onChanged={onChanged}
                    onOpen={onOpen}
                />
            ))}
        </div>
    );
};

export default TodayCare;
