import React from "react";
import type { MealSlot } from "@gastonapp/shared/types/sheet";
import { SLOT_LABELS } from "@gastonapp/shared/utils/sheet";

interface SlotPickerProps {
    slots: MealSlot[];
    selected: MealSlot[];
    onToggle: (slot: MealSlot) => void;
    onAll: () => void;
}

const chip = (on: boolean): string =>
    `min-h-[44px] flex-1 whitespace-nowrap rounded-xl px-3 text-base font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
        on ? "bg-feuille-sauge text-white shadow-sm" : "text-feuille-ink hover:bg-feuille-sauge-soft"
    }`;

const SlotPicker: React.FC<SlotPickerProps> = ({ slots, selected, onToggle, onAll }) => {
    const all = slots.length > 0 && slots.every((slot) => selected.includes(slot));
    return (
        <div role="group" aria-label="Pour quels repas" data-testid="box-scope" className="flex flex-wrap gap-1 rounded-2xl bg-feuille-bg p-1">
            {slots.map((slot) => {
                const on = selected.includes(slot);
                return (
                    <button
                        key={slot}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        data-testid={`box-scope-${slot}`}
                        onClick={() => onToggle(slot)}
                        className={chip(on)}
                    >
                        {SLOT_LABELS[slot] ?? slot}
                    </button>
                );
            })}
            <button
                type="button"
                role="checkbox"
                aria-checked={all}
                data-testid="box-scope-day"
                onClick={onAll}
                className={chip(all)}
            >
                Toute la journée
            </button>
        </div>
    );
};

export default SlotPicker;
