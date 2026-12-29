import type { AxiosInstance } from "axios";
import type { LeftoverProposal, LeftoverReminder } from "../types/sheet";

export const createLeftoverService = (http: AxiosInstance) => ({
    async markUnfinished(payload: {
        schedule_ids: number[];
        eaten_schedule_ids?: number[];
        unfinished?: boolean;
    }): Promise<LeftoverProposal | null> {
        const response = await http.post<{ proposal: LeftoverProposal | null }>(
            "/feeding/mark-unfinished",
            payload,
        );
        return response.data.proposal;
    },

    async remind(feedingLogIds: number[], remindAt: string): Promise<LeftoverReminder> {
        const response = await http.post<{ reminder: LeftoverReminder }>(
            "/feeding/leftover-reminders",
            { feeding_log_ids: feedingLogIds, remind_at: remindAt },
        );
        return response.data.reminder;
    },

    async update(
        id: number,
        patch: { is_done?: boolean; remind_at?: string },
    ): Promise<LeftoverReminder> {
        const response = await http.put<{ reminder: LeftoverReminder }>(
            `/feeding/leftover-reminders/${id}`,
            patch,
        );
        return response.data.reminder;
    },
});
