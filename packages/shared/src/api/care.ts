import type { AxiosInstance } from "axios";
import type { CareDose, Treatment, TreatmentDraft } from "../types/care";
import type { LeftoverProposal, LeftoverReminder } from "../types/sheet";

export const createCareService = (http: AxiosInstance) => ({
    async list(): Promise<Treatment[]> {
        return (await http.get<{ treatments: Treatment[] }>("/treatments")).data.treatments;
    },

    async create(draft: TreatmentDraft): Promise<Treatment[]> {
        return (await http.post<{ treatments: Treatment[] }>("/treatments", draft)).data.treatments;
    },

    async update(id: number, patch: Partial<Omit<TreatmentDraft, "pet_ids">> & { is_active?: boolean }): Promise<Treatment> {
        return (await http.put<{ treatment: Treatment }>(`/treatments/${id}`, patch)).data.treatment;
    },

    async remove(id: number): Promise<void> {
        await http.delete(`/treatments/${id}`);
    },

    async give(doses: CareDose[], notTaken?: boolean): Promise<LeftoverProposal | null> {
        const payload = notTaken === undefined ? { doses } : { doses, not_taken: notTaken };
        return (await http.post<{ proposal: LeftoverProposal | null }>("/treatments/doses", payload)).data.proposal;
    },

    async ungive(doses: CareDose[]): Promise<void> {
        await http.delete("/treatments/doses", { data: { doses } });
    },

    async remind(doseIds: number[], remindAt: string): Promise<LeftoverReminder> {
        return (
            await http.post<{ reminder: LeftoverReminder }>("/treatments/reminders", {
                dose_ids: doseIds,
                remind_at: remindAt,
            })
        ).data.reminder;
    },
});
