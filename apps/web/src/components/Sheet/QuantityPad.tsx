import React, { useCallback, useEffect, useState } from "react";
import { Backspace } from "@phosphor-icons/react";
import type { MealSlot, SheetLine } from "@gastonapp/shared/types/sheet";
import {
    MEAL_SLOTS,
    SLOT_LABELS,
    formatDay,
    formatGrams,
    gramsToText,
    parseGrams,
    pressKey,
    stepGrams,
} from "@gastonapp/shared/utils/sheet";
import BottomSheet from "./BottomSheet";

interface QuantityPadProps {
    line: SheetLine;
    onClose: () => void;
    onSave: (patch: { quantity_per_meal: number; meal_slots: MealSlot[] }) => void;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "back"];
const STEPS = [-10, -5, 5, 10];

/**
 * Changer une ration en trois touchers : la quantité, un pas (ou des chiffres), valider.
 * Pavé numérique intégré, sans clavier du téléphone.
 */
const QuantityPad: React.FC<QuantityPadProps> = ({ line, onClose, onSave }) => {
    const [text, setText] = useState(
        gramsToText(line.quantity_per_meal ?? line.meals[0]?.quantity ?? 0),
    );
    const [fresh, setFresh] = useState(true);
    const [slots, setSlots] = useState<MealSlot[]>(
        line.meals.map((meal) => meal.slot),
    );
    const toggleSlot = (slot: MealSlot) =>
        setSlots((current) =>
            current.includes(slot)
                ? current.filter((item) => item !== slot)
                : MEAL_SLOTS.filter((item) => item === slot || current.includes(item)),
        );

    const value = parseGrams(text);
    const valid = value !== null && slots.length > 0;

    const press = useCallback(
        (key: string) => {
            setText((current) => pressKey(current, key, fresh));
            setFresh(false);
        },
        [fresh],
    );

    const step = (amount: number) => {
        setText((current) => stepGrams(current, amount));
        setFresh(true);
    };

    const save = useCallback(() => {
        if (value === null || slots.length === 0) return;
        onSave({ quantity_per_meal: value, meal_slots: slots });
        onClose();
    }, [slots, onClose, onSave, value]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (/^[0-9]$/.test(event.key)) press(event.key);
            else if (event.key === "," || event.key === ".") press(",");
            else if (event.key === "Backspace") press("back");
            else if (event.key === "Enter") {
                event.preventDefault();
                save();
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [press, save]);

    return (
        <BottomSheet title={line.label} onClose={onClose} testId="quantity-pad">
            {line.previous_quantity && (
                <p className="text-base text-feuille-muted" data-testid="pad-previous">
                    Était {formatGrams(line.previous_quantity.value)}, changé par{" "}
                    {line.previous_quantity.changed_by}{" "}
                    {formatDay(line.previous_quantity.changed_at)}.
                </p>
            )}

            {line.quantity_per_meal === null && (
                <p className="text-base text-feuille-muted" data-testid="pad-uneven">
                    Les repas de cette ligne n'ont pas la même quantité. La
                    nouvelle quantité vaudra pour chaque repas choisi.
                </p>
            )}

            <div
                className="mt-3 flex gap-1 rounded-2xl bg-feuille-bg p-1"
                role="group"
                aria-label="Repas concernés"
                data-testid="pad-meals"
            >
                {MEAL_SLOTS.map((slot) => (
                    <button
                        key={slot}
                        type="button"
                        aria-pressed={slots.includes(slot)}
                        data-testid={`pad-slot-${slot}`}
                        onClick={() => toggleSlot(slot)}
                        className={`min-h-[44px] flex-1 rounded-xl text-base font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                            slots.includes(slot)
                                ? "bg-feuille-sauge text-white"
                                : "text-feuille-muted"
                        }`}
                    >
                        {SLOT_LABELS[slot]}
                    </button>
                ))}
            </div>

            <div
                className="mt-3 flex items-baseline justify-center gap-2 rounded-2xl border-2 border-feuille-sauge bg-white py-2"
                aria-live="polite"
            >
                <span
                    className="text-5xl font-bold tabular-nums"
                    data-testid="pad-value"
                >
                    {text === "" ? "0" : text}
                </span>
                <span className="text-2xl font-semibold text-feuille-muted">
                    {line.pet_ids.length > 1 ? "g par repas, en tout" : "g par repas"}
                </span>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2">
                {STEPS.map((amount) => (
                    <button
                        key={amount}
                        type="button"
                        onClick={() => step(amount)}
                        data-testid={`pad-step-${amount}`}
                        className="min-h-[48px] rounded-xl bg-feuille-sauge-soft text-lg font-bold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge active:bg-feuille-line"
                    >
                        {amount > 0 ? `+${amount}` : `−${Math.abs(amount)}`}
                    </button>
                ))}
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2">
                {KEYS.map((key) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => press(key)}
                        data-testid={`pad-key-${key}`}
                        aria-label={key === "back" ? "Effacer" : key === "," ? "Virgule" : key}
                        className="flex min-h-[52px] items-center justify-center rounded-xl border border-feuille-line bg-white text-2xl font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge active:bg-feuille-bg"
                    >
                        {key === "back" ? (
                            <Backspace size={28} aria-hidden="true" />
                        ) : (
                            key
                        )}
                    </button>
                ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={onClose}
                    data-testid="pad-cancel"
                    className="min-h-[52px] rounded-full border-2 border-feuille-line text-lg font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                >
                    Annuler
                </button>
                <button
                    type="button"
                    onClick={save}
                    disabled={!valid}
                    data-testid="pad-save"
                    className="min-h-[52px] rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50"
                >
                    Valider
                </button>
            </div>
        </BottomSheet>
    );
};

export default QuantityPad;
