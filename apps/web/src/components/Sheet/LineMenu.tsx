import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    ArrowsDownUp,
    Copy,
    DotsThree,
    Pause,
    PencilSimple,
    Play,
    Trash,
} from "@phosphor-icons/react";
import type { SheetLine } from "@gastonapp/shared/types/sheet";

export type LineAction = "resume" | "suspend" | "edit" | "duplicate" | "delete" | "order";

interface LineMenuProps {
    line: SheetLine;
    onAction: (action: LineAction, line: SheetLine) => void;
}

const MENU_WIDTH = 232;
const GAP = 6;

const ITEMS: {
    action: LineAction;
    label: string;
    icon: React.ElementType;
    when?: (line: SheetLine) => boolean;
    danger?: boolean;
}[] = [
    { action: "resume", label: "Reprendre", icon: Play, when: (line) => !line.is_active },
    { action: "edit", label: "Modifier", icon: PencilSimple },
    { action: "duplicate", label: "Dupliquer", icon: Copy },
    { action: "suspend", label: "Suspendre", icon: Pause, when: (line) => line.is_active },
    { action: "order", label: "Changer l'ordre des animaux", icon: ArrowsDownUp },
    { action: "delete", label: "Supprimer", icon: Trash, danger: true },
];

const LineMenu: React.FC<LineMenuProps> = ({ line, onAction }) => {
    const [open, setOpen] = useState(false);
    const [place, setPlace] = useState<{ top: number; left: number } | null>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const items = ITEMS.filter((item) => !item.when || item.when(line));

    const close = useCallback((refocus: boolean) => {
        setOpen(false);
        setPlace(null);
        if (refocus) buttonRef.current?.focus();
    }, []);

    const placeMenu = useCallback(() => {
        if (!buttonRef.current) return false;
        const button = buttonRef.current.getBoundingClientRect();
        if (button.bottom < 0 || button.top > window.innerHeight) return false;
        const height = menuRef.current?.offsetHeight ?? items.length * 52 + 12;
        const below = button.bottom + GAP + height <= window.innerHeight - 8;
        setPlace({
            top: below ? button.bottom + GAP : Math.max(8, button.top - GAP - height),
            left: Math.min(
                Math.max(8, button.right - MENU_WIDTH),
                window.innerWidth - MENU_WIDTH - 8,
            ),
        });
        return true;
    }, [items.length]);

    useLayoutEffect(() => {
        if (open) placeMenu();
    }, [open, placeMenu]);

    const placed = place !== null;
    useEffect(() => {
        if (open && placed) {
            menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
        }
    }, [open, placed]);

    useEffect(() => {
        if (!open) return undefined;
        const onPointer = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
                close(false);
            }
        };
        const onScroll = (event: Event) => {
            if (menuRef.current?.contains(event.target as Node)) return;
            if (!placeMenu()) close(false);
        };
        document.addEventListener("pointerdown", onPointer);
        window.addEventListener("resize", onScroll);
        document.addEventListener("scroll", onScroll, true);
        return () => {
            document.removeEventListener("pointerdown", onPointer);
            window.removeEventListener("resize", onScroll);
            document.removeEventListener("scroll", onScroll, true);
        };
    }, [open, close, placeMenu]);

    const onMenuKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
        const entries = Array.from(
            menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
        );
        const index = entries.indexOf(document.activeElement as HTMLElement);
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            close(true);
        } else if (event.key === "Tab") {
            close(false);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            entries[(index + step + entries.length) % entries.length]?.focus();
        } else if (event.key === "Home" || event.key === "End") {
            event.preventDefault();
            entries[event.key === "Home" ? 0 : entries.length - 1]?.focus();
        }
    };

    const choose = (action: LineAction) => {
        close(action === "resume" || action === "suspend");
        onAction(action, line);
    };

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                data-testid="line-menu"
                aria-label={`Actions pour ${line.label}`}
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => (open ? close(false) : setOpen(true))}
                className={`flex h-[52px] w-11 flex-shrink-0 items-center justify-center self-center rounded-full text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                    open ? "bg-feuille-line" : "hover:bg-feuille-line/60"
                }`}
            >
                <DotsThree size={28} weight="bold" aria-hidden="true" />
            </button>
            {open &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="menu"
                        tabIndex={-1}
                        aria-label={`Actions pour ${line.label}`}
                        data-testid="line-menu-list"
                        onKeyDown={onMenuKey}
                        style={{
                            top: place?.top ?? 0,
                            left: place?.left ?? 0,
                            width: MENU_WIDTH,
                            visibility: place ? "visible" : "hidden",
                        }}
                        className="fixed z-50 rounded-2xl border border-feuille-line bg-feuille-surface p-1.5 text-feuille-ink shadow-[0_8px_28px_rgba(143,169,152,0.35)]"
                    >
                        {items.map(({ action, label, icon: Icon, danger }) => (
                            <button
                                key={action}
                                type="button"
                                role="menuitem"
                                tabIndex={-1}
                                data-testid={`line-menu-${action}`}
                                onClick={() => choose(action)}
                                className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left text-base font-semibold focus:bg-feuille-sauge-soft focus:outline-none hover:bg-feuille-sauge-soft ${
                                    danger ? "text-feuille-danger" : ""
                                }`}
                            >
                                <Icon size={22} aria-hidden="true" className="flex-shrink-0" />
                                {label}
                            </button>
                        ))}
                    </div>,
                    document.body,
                )}
        </>
    );
};

export default LineMenu;
