import axiosClient from "../providers/apiClientProvider/axiosClient";
import type { CareDose, Treatment, TreatmentDraft } from "../types/care";
import type { LeftoverProposal, LeftoverReminder } from "../types/sheet";

export const careService = {
    async list(): Promise<Treatment[]> {
        return (await axiosClient.get<{ treatments: Treatment[] }>("/treatments")).data.treatments;
    },

    async create(draft: TreatmentDraft): Promise<Treatment[]> {
        return (await axiosClient.post<{ treatments: Treatment[] }>("/treatments", draft)).data.treatments;
    },

    async update(id: number, patch: Partial<Omit<TreatmentDraft, "pet_ids">> & { is_active?: boolean }): Promise<Treatment> {
        return (await axiosClient.put<{ treatment: Treatment }>(`/treatments/${id}`, patch)).data.treatment;
    },

    async remove(id: number): Promise<void> {
        await axiosClient.delete(`/treatments/${id}`);
    },

    async give(doses: CareDose[], notTaken?: boolean): Promise<LeftoverProposal | null> {
        const payload = notTaken === undefined ? { doses } : { doses, not_taken: notTaken };
        return (await axiosClient.post<{ proposal: LeftoverProposal | null }>("/treatments/doses", payload)).data.proposal;
    },

    async ungive(doses: CareDose[]): Promise<void> {
        await axiosClient.delete("/treatments/doses", { data: { doses } });
    },

    async remind(doseIds: number[], remindAt: string): Promise<LeftoverReminder> {
        return (
            await axiosClient.post<{ reminder: LeftoverReminder }>("/treatments/reminders", {
                dose_ids: doseIds,
                remind_at: remindAt,
            })
        ).data.reminder;
    },
};

export const QUICK_QUANTITIES: { label: string; value: number }[] = [
    { label: "¼", value: 0.25 },
    { label: "½", value: 0.5 },
    { label: "¾", value: 0.75 },
    { label: "1", value: 1 },
    { label: "1½", value: 1.5 },
    { label: "2", value: 2 },
];

export const UNITS = ["comprimé", "ml", "goutte", "pipette"];

const GLYPHS: Record<string, string> = {
    "1/8": "⅛", "1/4": "¼", "1/3": "⅓", "3/8": "⅜", "1/2": "½",
    "5/8": "⅝", "2/3": "⅔", "3/4": "¾", "7/8": "⅞",
};

const WORDS: Record<string, number> = {
    "un quart": 0.25, "un demi": 0.5, "une demie": 0.5, "demi": 0.5, "trois quarts": 0.75,
    "un tiers": 1 / 3, "deux tiers": 2 / 3, "un et demi": 1.5, "une et demie": 1.5,
};

export const parseQuantity = (said: string): number | null => {
    let text = said.trim().toLowerCase().replace(/\s+/g, " ");
    if (text === "") return null;
    if (WORDS[text] !== undefined) return WORDS[text];
    Object.entries(GLYPHS).forEach(([fraction, glyph]) => {
        text = text.split(glyph).join(` ${fraction}`);
    });
    text = text.trim().replace(",", ".");
    const plain = /^(\d+(?:\.\d+)?)$/.exec(text);
    if (plain) return Number(plain[1]) > 0 ? Number(plain[1]) : null;
    const mixed = /^(?:(\d+) +)?(\d+) *\/ *(\d+)$/.exec(text);
    if (mixed && Number(mixed[3]) > 0) {
        const value = Number(mixed[1] ?? 0) + Number(mixed[2]) / Number(mixed[3]);
        return value > 0 ? value : null;
    }
    return null;
};

export const formatQuantity = (value: number): string => {
    const tolerance = 0.0005;
    const whole = Math.floor(value + tolerance);
    const rest = value - whole;
    if (Math.abs(rest) < tolerance) return String(whole);
    for (const denominator of [2, 3, 4, 8]) {
        const numerator = Math.round(rest * denominator);
        if (numerator > 0 && numerator < denominator && Math.abs(rest - numerator / denominator) < tolerance) {
            const glyph = GLYPHS[`${numerator}/${denominator}`];
            return whole > 0 ? `${whole} ${glyph}` : glyph;
        }
    }
    return String(Math.round(value * 10000) / 10000).replace(".", ",");
};
