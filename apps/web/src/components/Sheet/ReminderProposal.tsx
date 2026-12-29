import React, { useState } from "react";
import { BellRinging, CheckCircle } from "@phosphor-icons/react";
import type { LeftoverProposal, LeftoverReminder } from "@gastonapp/shared/types/sheet";
import {
    atClock,
    clockOf,
    leftoverService,
} from "../../services/LeftoverService";
import { apiErrorMessage } from "../../services/SheetService";
import { careService } from "../../services/CareService";

interface ReminderProposalProps {
    proposal: LeftoverProposal;
    onSaved?: (reminder: LeftoverReminder) => void;
    onRefused?: () => void;
}

type State =
    | { kind: "asking" }
    | { kind: "saving" }
    | { kind: "saved"; reminder: LeftoverReminder }
    | { kind: "refused" };

const ReminderProposal: React.FC<ReminderProposalProps> = ({
    proposal,
    onSaved,
    onRefused,
}) => {
    const [clock, setClock] = useState(() => clockOf(proposal.reminder?.at ?? proposal.suggested_at));
    const [state, setState] = useState<State>(() =>
        proposal.reminder ? { kind: "saved", reminder: proposal.reminder } : { kind: "asking" },
    );
    const [error, setError] = useState<string | null>(null);

    const accept = async () => {
        setState({ kind: "saving" });
        setError(null);
        try {
            const at = atClock(proposal.suggested_at, clock);
            const reminder =
                proposal.kind === "care"
                    ? await careService.remind(proposal.dose_ids ?? [], at)
                    : await leftoverService.remind(proposal.feeding_log_ids ?? [], at);
            setState({ kind: "saved", reminder });
            onSaved?.(reminder);
        } catch (failure) {
            setState({ kind: "asking" });
            setError(apiErrorMessage(failure, "Le rappel n'a pas pu être ajouté. Réessayez."));
        }
    };

    if (state.kind === "saved") {
        return (
            <div
                role="status"
                data-testid="leftover-saved"
                className="mt-3 flex items-start gap-2 rounded-2xl border-2 border-feuille-sauge bg-feuille-sauge-soft p-3 text-lg font-semibold text-feuille-ink"
            >
                <CheckCircle size={26} weight="fill" className="mt-0.5 flex-shrink-0 text-feuille-sauge" aria-hidden="true" />
                <span>
                    Rappel à {clockOf(state.reminder.at)} : {state.reminder.title.charAt(0).toLowerCase()}
                    {state.reminder.title.slice(1)}. Il est sur l'écran des repas et dans l'agenda.
                </span>
            </div>
        );
    }

    if (state.kind === "refused") {
        return (
            <p role="status" data-testid="leftover-refused" className="mt-3 text-lg text-feuille-muted">
                {proposal.kind === "care"
                    ? "Pas de rappel. Le soin reste noté « pas pris »."
                    : "Pas de rappel. Le repas reste noté « pas fini »."}
            </p>
        );
    }

    return (
        <div
            data-testid="leftover-proposal"
            className="mt-3 rounded-2xl border-2 border-feuille-mou bg-feuille-mou-soft p-3 text-lg text-feuille-ink"
        >
            <p className="flex items-start gap-2 font-semibold">
                <BellRinging size={26} className="mt-0.5 flex-shrink-0 text-feuille-mou" aria-hidden="true" />
                <span data-testid="leftover-message">{proposal.message}</span>
            </p>
            <label className="mt-3 flex items-center gap-2 text-base font-semibold">
                Heure du rappel
                <input
                    type="time"
                    value={clock}
                    onChange={(event) => setClock(event.target.value)}
                    data-testid="leftover-time"
                    className="min-h-[48px] rounded-xl border-2 border-feuille-line bg-white px-3 text-lg tabular-nums focus:border-feuille-sauge focus:outline-none"
                />
            </label>
            {error && (
                <p role="alert" data-testid="leftover-error" className="mt-2 text-base font-semibold text-feuille-danger">
                    {error}
                </p>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                    type="button"
                    data-testid="leftover-refuse"
                    disabled={state.kind === "saving"}
                    onClick={() => {
                        setState({ kind: "refused" });
                        onRefused?.();
                    }}
                    className="min-h-[48px] rounded-full border-2 border-feuille-line bg-white px-2 text-base font-semibold leading-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                >
                    Non merci
                </button>
                <button
                    type="button"
                    data-testid="leftover-accept"
                    disabled={state.kind === "saving" || clock === ""}
                    onClick={accept}
                    className="min-h-[48px] rounded-full bg-feuille-sauge px-2 text-base font-bold leading-tight text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50"
                >
                    Ajouter le rappel
                </button>
            </div>
        </div>
    );
};

export default ReminderProposal;
