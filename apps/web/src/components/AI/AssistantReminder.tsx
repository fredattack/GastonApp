import React from "react";
import { proposalIn } from "../../services/LeftoverService";
import ReminderProposal from "../Sheet/ReminderProposal";

interface AssistantReminderProps {
    result: unknown;
    today?: Date;
}

const isoDay = (date: Date): string =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const AssistantReminder: React.FC<AssistantReminderProps> = ({ result, today = new Date() }) => {
    const proposal = proposalIn(result);
    if (!proposal || proposal.suggested_at.slice(0, 10) < isoDay(today)) return null;

    return (
        <div data-testid="assistant-leftover">
            <ReminderProposal proposal={proposal} />
        </div>
    );
};

export default AssistantReminder;
