import React, { useEffect } from "react";
import { ArrowCounterClockwise, X } from "@phosphor-icons/react";
import type { SheetNotice } from "../../hooks/useSheet";

interface NoticeBarProps {
    notice: SheetNotice | null;
    onDismiss: () => void;
    /** Durée d'affichage en millisecondes. */
    duration?: number;
}

/** Confirmation discrète après un changement, avec « Annuler » pendant quelques secondes. */
const NoticeBar: React.FC<NoticeBarProps> = ({
    notice,
    onDismiss,
    duration = 8000,
}) => {
    useEffect(() => {
        if (!notice) return undefined;
        const timer = window.setTimeout(onDismiss, duration);
        return () => window.clearTimeout(timer);
    }, [notice, onDismiss, duration]);

    if (!notice) return null;

    return (
        <div
            role={notice.tone === "error" ? "alert" : "status"}
            data-testid="sheet-notice"
            data-tone={notice.tone}
            className={`flex items-center gap-2 px-3 py-1.5 text-base font-semibold text-white ${
                notice.tone === "error" ? "bg-feuille-danger" : "bg-feuille-ink"
            }`}
        >
            <span className="min-w-0 flex-1 leading-tight">{notice.message}</span>
            {notice.undo && (
                <button
                    type="button"
                    data-testid="notice-undo"
                    onClick={() => {
                        notice.undo?.();
                        onDismiss();
                    }}
                    className="flex min-h-[44px] flex-shrink-0 items-center gap-1.5 rounded-full bg-white px-4 font-bold text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-feuille-ink"
                >
                    <ArrowCounterClockwise size={20} weight="bold" aria-hidden="true" />
                    Annuler
                </button>
            )}
            <button
                type="button"
                onClick={onDismiss}
                aria-label="Fermer le message"
                className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
                <X size={20} weight="bold" aria-hidden="true" />
            </button>
        </div>
    );
};

export default NoticeBar;
