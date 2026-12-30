import type { AxiosInstance } from "axios";
import type { CareBySlot, CareDose } from "../types/care";
import type { MealSlot, SheetLine, SheetTotals } from "../types/sheet";

/** Un lien vers la feuille du jour, pour une personne sans compte qui remplace le foyer. */
export interface SitterLink {
    id: number;
    label: string;
    instructions: string | null;
    /** AAAA-MM-JJ : dernier jour où le lien s'ouvre. */
    until: string;
    url: string;
}

export interface SitterLinkDraft {
    label: string;
    until: string;
    instructions: string | null;
}

/** Ce que voit la personne qui remplace : la feuille du jour et les consignes. */
export interface SitterSheet {
    date: string;
    current_slot: MealSlot;
    generated_at: string;
    family_name: string | null;
    sitter: string;
    until: string;
    instructions: string | null;
    lines: SheetLine[];
    totals: SheetTotals;
    care: CareBySlot;
}

export const createSitterService = (http: AxiosInstance) => ({
    async links(): Promise<SitterLink[]> {
        return (await http.get<{ links: SitterLink[] }>("/family/sitter-links")).data.links;
    },
    async create(draft: SitterLinkDraft): Promise<SitterLink> {
        return (await http.post<SitterLink>("/family/sitter-links", draft)).data;
    },
    async update(id: number, draft: SitterLinkDraft): Promise<SitterLink> {
        return (await http.patch<SitterLink>(`/family/sitter-links/${id}`, draft)).data;
    },
    async revoke(id: number): Promise<void> {
        await http.delete(`/family/sitter-links/${id}`);
    },
    async sheet(token: string): Promise<SitterSheet> {
        return (await http.get<SitterSheet>(`/public/sheet/${token}`)).data;
    },
    async check(token: string, scheduleIds: number[], done: boolean): Promise<SitterSheet> {
        const url = `/public/sheet/${token}/checks`;
        const body = { schedule_ids: scheduleIds };
        return (done ? await http.post<SitterSheet>(url, body) : await http.delete<SitterSheet>(url, { data: body })).data;
    },
    async checkCare(token: string, doses: CareDose[], done: boolean): Promise<SitterSheet> {
        const url = `/public/sheet/${token}/care-checks`;
        return (done ? await http.post<SitterSheet>(url, { doses }) : await http.delete<SitterSheet>(url, { data: { doses } })).data;
    },
});
