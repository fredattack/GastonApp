import axiosClient from "../providers/apiClientProvider/axiosClient";
import type { LeftoverProposal, LeftoverReminder } from "../types/sheet";

export const leftoverService = {
    async markUnfinished(payload: {
        schedule_ids: number[];
        eaten_schedule_ids?: number[];
        unfinished?: boolean;
    }): Promise<LeftoverProposal | null> {
        const response = await axiosClient.post<{ proposal: LeftoverProposal | null }>(
            "/feeding/mark-unfinished",
            payload,
        );
        return response.data.proposal;
    },

    async remind(feedingLogIds: number[], remindAt: string): Promise<LeftoverReminder> {
        const response = await axiosClient.post<{ reminder: LeftoverReminder }>(
            "/feeding/leftover-reminders",
            { feeding_log_ids: feedingLogIds, remind_at: remindAt },
        );
        return response.data.reminder;
    },

    async update(
        id: number,
        patch: { is_done?: boolean; remind_at?: string },
    ): Promise<LeftoverReminder> {
        const response = await axiosClient.put<{ reminder: LeftoverReminder }>(
            `/feeding/leftover-reminders/${id}`,
            patch,
        );
        return response.data.reminder;
    },
};

/** « 14:10 » lu dans une date ISO avec décalage, sans passer par le fuseau du navigateur. */
export const clockOf = (iso: string): string => iso.slice(11, 16);

export const atClock = (iso: string, clock: string): string =>
    `${iso.slice(0, 10)}T${clock}:00${iso.slice(19) || "+00:00"}`;

export const proposalIn = (result: unknown): LeftoverProposal | null => {
    if (!result || typeof result !== "object") return null;
    const record = result as Record<string, unknown>;
    if (record.leftoverReminder && typeof record.leftoverReminder === "object") {
        return record.leftoverReminder as LeftoverProposal;
    }
    if (Array.isArray(record.executed)) {
        for (const item of record.executed) {
            const found = proposalIn((item as { result?: unknown })?.result);
            if (found) return found;
        }
    }
    return null;
};
