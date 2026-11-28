import React from "react";

export interface SegmentOption<T extends string | number> {
    value: T;
    label: string;
    testId?: string;
}

interface SegmentedProps<T extends string | number> {
    label: string;
    options: SegmentOption<T>[];
    value: T;
    onChange: (value: T) => void;
    testId?: string;
}

/** Choix unique parmi quelques valeurs, en gros boutons côte à côte. */
function Segmented<T extends string | number>({
    label,
    options,
    value,
    onChange,
    testId,
}: SegmentedProps<T>) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            data-testid={testId}
            className="flex gap-1 rounded-2xl bg-feuille-bg p-1"
        >
            {options.map((option) => {
                const selected = option.value === value;
                return (
                    <button
                        key={String(option.value)}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={option.testId}
                        onClick={() => onChange(option.value)}
                        className={`min-h-[44px] flex-1 rounded-xl px-2 text-base font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                            selected
                                ? "bg-feuille-sauge text-white shadow-sm"
                                : "text-feuille-ink hover:bg-feuille-sauge-soft"
                        }`}
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}

export default Segmented;
