import React, { useRef, useState } from "react";
import { ArrowDown, ArrowUp, DotsSixVertical } from "@phosphor-icons/react";
import type { SheetPet } from "@gastonapp/shared/types/sheet";
import BottomSheet from "./BottomSheet";

interface PetOrderSheetProps {
    pets: SheetPet[];
    onClose: () => void;
    onSave: (petIds: number[]) => void;
}

const SPECIES_LABELS: Record<string, string> = {
    dog: "Chien",
    cat: "Chat",
};

const EDGE = 56;

const moveItem = <T,>(list: T[], from: number, to: number): T[] => {
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
};

const PetOrderSheet: React.FC<PetOrderSheetProps> = ({ pets, onClose, onSave }) => {
    const [order, setOrder] = useState<SheetPet[]>(pets);
    const [dragged, setDragged] = useState<number | null>(null);
    const [announce, setAnnounce] = useState("");
    const rows = useRef(new Map<number, HTMLLIElement>());
    const drag = useRef<{ id: number; pointer: number } | null>(null);

    const say = (list: SheetPet[], id: number) => {
        const index = list.findIndex((pet) => pet.id === id);
        setAnnounce(`${list[index].name} : place ${index + 1} sur ${list.length}.`);
    };

    const shift = (id: number, step: -1 | 1) => {
        const from = order.findIndex((pet) => pet.id === id);
        const to = from + step;
        if (from === -1 || to < 0 || to >= order.length) return;
        const next = moveItem(order, from, to);
        setOrder(next);
        say(next, id);
    };

    const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>, id: number) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id, pointer: event.pointerId };
        setDragged(id);
    };

    const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
        const current = drag.current;
        if (!current || current.pointer !== event.pointerId) return;
        const y = event.clientY;
        const scroller = rows.current.get(current.id)?.closest<HTMLElement>(".overflow-y-auto");
        if (scroller) {
            const box = scroller.getBoundingClientRect();
            if (y < box.top + EDGE) scroller.scrollTop -= 12;
            else if (y > box.bottom - EDGE) scroller.scrollTop += 12;
        }
        setOrder((list) => {
            const from = list.findIndex((pet) => pet.id === current.id);
            let to = from;
            list.forEach((pet, index) => {
                const box = rows.current.get(pet.id)?.getBoundingClientRect();
                if (!box || pet.id === current.id) return;
                const middle = box.top + box.height / 2;
                if (index < from && y < middle) to = Math.min(to, index);
                if (index > from && y > middle) to = Math.max(to, index);
            });
            return to === from ? list : moveItem(list, from, to);
        });
    };

    const onPointerEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
        const current = drag.current;
        if (!current || current.pointer !== event.pointerId) return;
        drag.current = null;
        setDragged(null);
        setOrder((list) => {
            say(list, current.id);
            return list;
        });
    };

    const onHandleKey = (event: React.KeyboardEvent<HTMLButtonElement>, id: number) => {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            shift(id, event.key === "ArrowUp" ? -1 : 1);
            requestAnimationFrame(() =>
                rows.current.get(id)?.querySelector<HTMLElement>('[data-handle="true"]')?.focus(),
            );
        }
    };

    const stepButton =
        "flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full border-2 border-feuille-line bg-white text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge disabled:opacity-30";

    return (
        <BottomSheet title="L'ordre des animaux" onClose={onClose} testId="pet-order">
            <p className="pt-1 text-base text-feuille-muted">
                Glissez un animal par sa poignée, ou utilisez les flèches. Cet ordre vaut
                pour tout le foyer, partout où la feuille s'affiche.
            </p>
            <p className="sr-only" aria-live="polite" data-testid="pet-order-live">
                {announce}
            </p>
            <ol className="mt-3 space-y-1.5" data-testid="pet-order-list">
                {order.map((pet, index) => (
                    <li
                        key={pet.id}
                        ref={(element) => {
                            if (element) rows.current.set(pet.id, element);
                            else rows.current.delete(pet.id);
                        }}
                        data-testid={`pet-order-${pet.id}`}
                        data-pet={pet.name}
                        className={`flex items-center gap-2 rounded-2xl border bg-feuille-surface py-1 pl-1 pr-2 transition-shadow ${
                            dragged === pet.id
                                ? "relative z-10 border-feuille-sauge shadow-[0_8px_24px_rgba(143,169,152,0.45)]"
                                : "border-feuille-line"
                        }`}
                    >
                        <button
                            type="button"
                            data-handle="true"
                            data-testid="pet-order-handle"
                            aria-label={`Déplacer ${pet.name}, place ${index + 1} sur ${order.length}. Flèches haut et bas pour le déplacer.`}
                            onPointerDown={(event) => onPointerDown(event, pet.id)}
                            onPointerMove={onPointerMove}
                            onPointerUp={onPointerEnd}
                            onPointerCancel={onPointerEnd}
                            onKeyDown={(event) => onHandleKey(event, pet.id)}
                            style={{ touchAction: "none" }}
                            className={`flex h-12 w-11 flex-shrink-0 items-center justify-center rounded-xl text-feuille-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                                dragged === pet.id ? "cursor-grabbing" : "cursor-grab"
                            }`}
                        >
                            <DotsSixVertical size={26} weight="bold" aria-hidden="true" />
                        </button>
                        <span className="w-6 flex-shrink-0 text-right text-base font-semibold tabular-nums text-feuille-muted">
                            {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 select-none">
                            <span className="block truncate text-lg font-bold leading-tight">
                                {pet.name}
                            </span>
                            {pet.species && SPECIES_LABELS[pet.species] && (
                                <span className="block text-base leading-tight text-feuille-muted">
                                    {SPECIES_LABELS[pet.species]}
                                </span>
                            )}
                        </span>
                        <button
                            type="button"
                            className={stepButton}
                            disabled={index === 0}
                            aria-label={`Monter ${pet.name}`}
                            data-testid="pet-order-up"
                            onClick={() => shift(pet.id, -1)}
                        >
                            <ArrowUp size={20} weight="bold" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            className={stepButton}
                            disabled={index === order.length - 1}
                            aria-label={`Descendre ${pet.name}`}
                            data-testid="pet-order-down"
                            onClick={() => shift(pet.id, 1)}
                        >
                            <ArrowDown size={20} weight="bold" aria-hidden="true" />
                        </button>
                    </li>
                ))}
            </ol>
            <button
                type="button"
                data-testid="pet-order-save"
                onClick={() => {
                    onSave(order.map((pet) => pet.id));
                    onClose();
                }}
                className="mt-4 min-h-[52px] w-full rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
            >
                Enregistrer cet ordre
            </button>
        </BottomSheet>
    );
};

export default PetOrderSheet;
