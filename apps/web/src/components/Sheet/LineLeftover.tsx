import React, { useState } from "react";
import { BellRinging, BellSimpleRinging, CheckCircle } from "@phosphor-icons/react";
import type { LeftoverProposal, LeftoverReminder } from "@gastonapp/shared/types/sheet";
import { clockOf } from "../../services/LeftoverService";
import ReminderProposal from "./ReminderProposal";

export interface LineLeftoverState {
    reminder: LeftoverReminder | null;
    proposal: LeftoverProposal | null;
}

interface LineLeftoverProps {
    leftover: LineLeftoverState;
    readOnly?: boolean;
    onSaved?: () => void;
}

const LineLeftover: React.FC<LineLeftoverProps> = ({ leftover, readOnly = false, onSaved }) => {
    const [open, setOpen] = useState(false);
    const { reminder, proposal } = leftover;

    if (reminder) {
        return (
            <p
                data-testid="line-leftover-reminder"
                className="mt-1.5 flex items-center gap-1.5 text-base font-semibold leading-tight text-feuille-mou"
            >
                {reminder.is_done ? (
                    <>
                        <CheckCircle size={20} weight="fill" className="flex-shrink-0" aria-hidden="true" />
                        Reste donné
                    </>
                ) : (
                    <>
                        <BellRinging size={20} weight="fill" className="flex-shrink-0" aria-hidden="true" />
                        Rappel à <span className="tabular-nums">{clockOf(reminder.at)}</span> pour le reste
                    </>
                )}
            </p>
        );
    }

    if (!proposal || readOnly) return null;

    if (open) {
        return (
            <div data-testid="line-leftover-proposal">
                <ReminderProposal
                    proposal={proposal}
                    onSaved={() => onSaved?.()}
                    onRefused={() => setOpen(false)}
                />
            </div>
        );
    }

    return (
        <button
            type="button"
            data-testid="line-leftover-create"
            onClick={() => setOpen(true)}
            className="mt-1.5 flex min-h-[44px] items-center gap-1.5 rounded-full border-2 border-feuille-mou bg-white px-3 text-base font-bold text-feuille-mou focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-mou"
        >
            <BellSimpleRinging size={20} weight="bold" aria-hidden="true" />
            Créer un rappel pour le reste
        </button>
    );
};

export default LineLeftover;
