import React from "react";
import { Check, FirstAidKit, PencilSimple, Prohibit } from "@phosphor-icons/react";
import type { CareItem } from "@gastonapp/shared/types/care";
import { formatTime } from "@gastonapp/shared/utils/sheet";
import LockedCheck from "../Sheet/LockedCheck";

interface CareBlockProps {
    slotLabel: string;
    items: CareItem[];
    canCheck: boolean;
    /** Une coche que cette personne ne peut pas enlever : montrée, sans bouton. */
    isLocked?: (item: CareItem) => boolean;
    busy?: string | null;
    onToggle: (item: CareItem) => void;
    onNotTaken?: (item: CareItem) => void;
    onOpen?: (item: CareItem) => void;
    children?: React.ReactNode;
}

export const careKey = (item: CareItem): string => `${item.treatment_id}-${item.meal_slot}`;

const CareBlock: React.FC<CareBlockProps> = ({
    slotLabel,
    items,
    canCheck,
    isLocked,
    busy,
    onToggle,
    onNotTaken,
    onOpen,
    children,
}) => {
    if (items.length === 0 && !children) return null;

    return (
        <section
            data-testid="care-block"
            aria-label={`Soins du ${slotLabel.toLowerCase()}`}
            className="rounded-2xl border-2 border-feuille-dur bg-feuille-dur-soft p-2"
        >
            <h2 className="flex items-center gap-2 px-1 text-[1.1em] font-bold text-feuille-dur">
                <FirstAidKit size={24} weight="bold" aria-hidden="true" />
                Soins du {slotLabel.toLowerCase()}
            </h2>
            <ul className="mt-1 space-y-1.5">
                {items.map((item) => {
                    const key = careKey(item);
                    const label = `${item.pet_name}, ${item.medication}`;
                    return (
                        <li
                            key={key}
                            data-testid={`care-${item.pet_name}-${item.medication}`}
                            data-state={item.not_taken ? "not-taken" : item.done ? "given" : "todo"}
                            className="flex items-center gap-2 rounded-xl bg-feuille-surface py-1.5 pl-3 pr-1.5"
                        >
                            <div className="min-w-0 flex-1 leading-tight">
                                <p className="text-[1.1em] font-bold">
                                    {item.pet_name} · {item.medication}
                                </p>
                                <p className="text-[1em]">
                                    <span className="font-semibold tabular-nums" data-testid="care-dose">
                                        {item.dose || "une dose"}
                                    </span>
                                    {item.instructions && <span className="text-feuille-muted"> · {item.instructions}</span>}
                                </p>
                                {item.not_taken && (
                                    <p className="font-semibold text-feuille-mou" data-testid="care-not-taken">
                                        pas pris
                                    </p>
                                )}
                                {item.done && !item.not_taken && item.given_at && (
                                    <p className="font-semibold text-feuille-sauge" data-testid="care-given">
                                        Donné{item.given_by ? ` par ${item.given_by}` : ""} à {formatTime(item.given_at)}
                                    </p>
                                )}
                            </div>
                            {onOpen && (
                                <button
                                    type="button"
                                    data-testid="care-open"
                                    onClick={() => onOpen(item)}
                                    aria-label={`Modifier le traitement : ${label}`}
                                    className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-feuille-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                >
                                    <PencilSimple size={22} aria-hidden="true" />
                                </button>
                            )}
                            {canCheck && onNotTaken && !item.not_taken && (
                                <button
                                    type="button"
                                    data-testid="care-refused"
                                    disabled={busy === key}
                                    onClick={() => onNotTaken(item)}
                                    aria-label={`${label} : pas pris`}
                                    className="flex min-h-[44px] flex-shrink-0 items-center gap-1 rounded-full border-2 border-feuille-mou bg-white px-2 text-base font-bold text-feuille-mou focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-mou disabled:opacity-50"
                                >
                                    <Prohibit size={18} weight="bold" aria-hidden="true" />
                                    Pas pris
                                </button>
                            )}
                            {isLocked?.(item) ? (
                                <LockedCheck />
                            ) : canCheck ? (
                                <button
                                    type="button"
                                    data-testid="care-check"
                                    disabled={busy === key}
                                    onClick={() => onToggle(item)}
                                    aria-pressed={item.done}
                                    aria-label={`${label}, ${slotLabel.toLowerCase()} : ${item.done ? "donné, annuler" : "marquer comme donné"}`}
                                    className={`flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-full border-[3px] focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50 ${
                                        item.not_taken
                                            ? "border-feuille-mou bg-feuille-mou text-white"
                                            : item.done
                                              ? "border-feuille-sauge bg-feuille-sauge text-white"
                                              : "border-feuille-sauge bg-white text-transparent"
                                    }`}
                                >
                                    <Check size={28} weight="bold" aria-hidden="true" />
                                </button>
                            ) : (
                                !item.done && <span className="flex-shrink-0 text-base text-feuille-muted">pas encore coché</span>
                            )}
                        </li>
                    );
                })}
            </ul>
            {children}
        </section>
    );
};

export default CareBlock;
