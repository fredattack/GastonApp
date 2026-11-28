import React, { useEffect, useRef } from "react";
import { X } from "@phosphor-icons/react";

interface BottomSheetProps {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
    testId?: string;
}

/**
 * Panneau qui monte du bas de l'écran (centré sur grand écran).
 * Vrai dialogue : rôle, titre, fermeture par Échap, focus gardé à l'intérieur.
 */
const BottomSheet: React.FC<BottomSheetProps> = ({
    title,
    onClose,
    children,
    testId,
}) => {
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        panelRef.current?.focus();
        const { overflow } = document.body.style;
        document.body.style.overflow = "hidden";

        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                onClose();
                return;
            }
            if (event.key !== "Tab" || !panelRef.current) return;
            const focusable = panelRef.current.querySelectorAll<HTMLElement>(
                'button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
            );
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = overflow;
            previous?.focus?.();
        };
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <button
                type="button"
                aria-label="Fermer"
                tabIndex={-1}
                className="absolute inset-0 h-full w-full cursor-default bg-feuille-ink/50"
                onClick={onClose}
            />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                tabIndex={-1}
                data-testid={testId}
                className="relative flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-feuille-surface text-feuille-ink shadow-xl outline-none sm:rounded-3xl"
            >
                <div className="flex items-center justify-between gap-3 px-5 pb-1 pt-4">
                    <h2 className="min-w-0 truncate text-xl font-bold">
                        {title}
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fermer"
                        className="-mr-2 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-feuille-muted hover:bg-feuille-sauge-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                    >
                        <X size={24} aria-hidden="true" />
                    </button>
                </div>
                <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                    {children}
                </div>
            </div>
        </div>
    );
};

export default BottomSheet;
