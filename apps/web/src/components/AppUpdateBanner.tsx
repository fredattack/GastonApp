import { useEffect, useState } from "react";
import { ArrowClockwise } from "@phosphor-icons/react";

import { isUpdatePending, onUpdatePendingChange, reloadForUpdate } from "@/services/appUpdate";

const AppUpdateBanner = () => {
    const [pending, setPending] = useState(isUpdatePending());

    useEffect(() => onUpdatePendingChange(setPending), []);

    if (!pending) {
        return null;
    }

    return (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div
                role="status"
                data-testid="app-update-banner"
                className="pointer-events-auto flex w-full max-w-3xl items-center gap-2 rounded-xl border-2 border-feuille-sauge bg-feuille-sauge-soft px-3 py-1.5 text-base font-semibold leading-tight text-feuille-sauge shadow-[0_4px_16px_rgba(143,169,152,0.35)]"
            >
                <ArrowClockwise size={24} className="flex-shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">Nouvelle version de Gaston.</span>
                <button
                    type="button"
                    data-testid="app-update-reload"
                    className="flex h-11 min-w-[44px] flex-shrink-0 items-center justify-center rounded-full bg-feuille-sauge px-4 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                    onClick={reloadForUpdate}
                >
                    Recharger
                </button>
            </div>
        </div>
    );
};

export default AppUpdateBanner;
