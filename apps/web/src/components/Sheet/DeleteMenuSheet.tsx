import React, { useState } from "react";
import { Pause, Trash } from "@phosphor-icons/react";
import type { SheetLine } from "@gastonapp/shared/types/sheet";
import { formatRation } from "@gastonapp/shared/utils/sheet";
import BottomSheet from "./BottomSheet";

interface DeleteMenuSheetProps {
    line: SheetLine;
    onClose: () => void;
    onDelete: () => Promise<boolean>;
    onSuspend?: () => void;
}

const DeleteMenuSheet: React.FC<DeleteMenuSheetProps> = ({
    line,
    onClose,
    onDelete,
    onSuspend,
}) => {
    const [busy, setBusy] = useState(false);

    const confirm = async () => {
        setBusy(true);
        const done = await onDelete();
        setBusy(false);
        if (done) onClose();
    };

    return (
        <BottomSheet title="Supprimer ce menu ?" onClose={onClose} testId="delete-menu">
            <div className="space-y-3 pt-1 text-lg">
                <p className="font-semibold" data-testid="delete-menu-what">
                    {line.label} : {line.food_type.toLowerCase()}, {formatRation(line)}
                </p>
                <p>
                    Ce menu sera effacé pour de bon, avec les repas déjà cochés pour
                    lui dans l'historique. On ne pourra pas revenir en arrière.
                </p>
                {onSuspend && (
                    <p className="text-feuille-muted">
                        Pour l'arrêter un temps sans rien perdre, suspendez-le plutôt.
                    </p>
                )}
                <div className="grid gap-2 pt-1">
                    <button
                        type="button"
                        onClick={confirm}
                        disabled={busy}
                        data-testid="delete-menu-confirm"
                        className="flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-feuille-danger text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger focus-visible:ring-offset-2 disabled:opacity-60"
                    >
                        <Trash size={22} weight="bold" aria-hidden="true" />
                        {busy ? "Suppression…" : "Supprimer pour de bon"}
                    </button>
                    {onSuspend && (
                        <button
                            type="button"
                            onClick={() => {
                                onSuspend();
                                onClose();
                            }}
                            disabled={busy}
                            data-testid="delete-menu-suspend"
                            className="flex min-h-[52px] items-center justify-center gap-2 rounded-full border-2 border-feuille-sauge text-lg font-bold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                        >
                            <Pause size={22} aria-hidden="true" />
                            Suspendre plutôt
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        data-testid="delete-menu-cancel"
                        className="min-h-[52px] rounded-full text-lg font-semibold text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                    >
                        Annuler
                    </button>
                </div>
            </div>
        </BottomSheet>
    );
};

export default DeleteMenuSheet;
