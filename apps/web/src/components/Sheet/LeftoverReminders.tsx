import React, { useState } from "react";
import { BellRinging, Check } from "@phosphor-icons/react";
import type { LeftoverReminder } from "@gastonapp/shared/types/sheet";
import { clockOf, leftoverService } from "../../services/LeftoverService";

interface LeftoverRemindersProps {
    reminders: LeftoverReminder[];
    onChange: () => void;
}

const LeftoverReminders: React.FC<LeftoverRemindersProps> = ({ reminders, onChange }) => {
    const [busy, setBusy] = useState<number | null>(null);
    const open = reminders.filter((reminder) => !reminder.is_done);

    if (open.length === 0) return null;

    const given = async (id: number) => {
        setBusy(id);
        try {
            await leftoverService.update(id, { is_done: true });
            onChange();
        } finally {
            setBusy(null);
        }
    };

    return (
        <ul className="mx-3 mt-1 flex-shrink-0 space-y-1" data-testid="leftover-reminders">
            {open.map((reminder) => (
                <li
                    key={reminder.id}
                    data-testid={`leftover-reminder-${reminder.id}`}
                    className="flex items-center gap-2 rounded-xl border-2 border-feuille-mou bg-feuille-mou-soft px-3 py-1.5 text-base font-semibold leading-tight text-feuille-mou"
                >
                    <BellRinging size={24} className="flex-shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                        <span className="tabular-nums">{clockOf(reminder.at)}</span> · {reminder.title}
                    </span>
                    <button
                        type="button"
                        data-testid="leftover-given"
                        disabled={busy === reminder.id}
                        onClick={() => given(reminder.id)}
                        aria-label={`${reminder.title} : c'est donné`}
                        className="flex min-h-[44px] flex-shrink-0 items-center gap-1 rounded-full bg-feuille-mou px-3 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-mou focus-visible:ring-offset-2 disabled:opacity-50"
                    >
                        <Check size={18} weight="bold" aria-hidden="true" />
                        Donné
                    </button>
                </li>
            ))}
        </ul>
    );
};

export default LeftoverReminders;
