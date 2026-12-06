import type { CareBySlot, CareDose } from "../types/care";
import axiosClient from "../providers/apiClientProvider/axiosClient";
import type { SheetLine, SheetTotals } from "../types/sheet";
import type { OpeningRequest, OpeningRow } from "../utils/boxes";

export interface SitterLink {
    id: number;
    label: string;
    can_check: boolean;
    instructions: string | null;
    token: string;
    url: string;
    created_at: string;
}

export interface SitterSheet {
    date: string;
    current_slot: string;
    generated_at: string;
    family_name: string | null;
    sitter: string;
    can_check: boolean;
    instructions: string | null;
    lines: SheetLine[];
    totals: SheetTotals;
    care?: CareBySlot;
}

export interface HistoryDay {
    date: string;
    expected: number;
    done: number;
    status: "none" | "partial" | "all";
    by: string[];
}

export interface StockEstimate {
    key: string;
    food_type: string;
    daily: number;
    measured: number | null;
    measured_on: string | null;
    remaining: number | null;
    days_left: number | null;
    opened?: { quantity: number; on: string; by: string } | null;
}

type SitterDraft = Pick<SitterLink, "label" | "can_check" | "instructions">;

/** Confort : gardien et vacances, historique, réserves. */
export const comfortService = {
    async sitterLinks(): Promise<SitterLink[]> {
        return (await axiosClient.get<{ links: SitterLink[] }>("/family/sitter-links")).data.links;
    },
    async createSitterLink(draft: SitterDraft): Promise<SitterLink> {
        return (await axiosClient.post<SitterLink>("/family/sitter-links", draft)).data;
    },
    async updateSitterLink(id: number, patch: Partial<SitterDraft>): Promise<SitterLink> {
        return (await axiosClient.patch<SitterLink>(`/family/sitter-links/${id}`, patch)).data;
    },
    async revokeSitterLink(id: number): Promise<void> {
        await axiosClient.delete(`/family/sitter-links/${id}`);
    },
    async sitterSheet(token: string): Promise<SitterSheet> {
        return (await axiosClient.get<SitterSheet>(`/public/sheet/${token}`)).data;
    },
    async sitterCheck(token: string, scheduleIds: number[], done: boolean): Promise<SitterSheet> {
        const payload = { schedule_ids: scheduleIds };
        const response = done
            ? await axiosClient.post<SitterSheet>(`/public/sheet/${token}/checks`, payload)
            : await axiosClient.delete<SitterSheet>(`/public/sheet/${token}/checks`, { data: payload });
        return response.data;
    },
    async sitterCareCheck(token: string, doses: CareDose[], given: boolean): Promise<SitterSheet> {
        const payload = { doses };
        const response = given
            ? await axiosClient.post<SitterSheet>(`/public/sheet/${token}/care-checks`, payload)
            : await axiosClient.delete<SitterSheet>(`/public/sheet/${token}/care-checks`, { data: payload });
        return response.data;
    },
    async history(days = 30): Promise<HistoryDay[]> {
        return (await axiosClient.get<{ days: HistoryDay[] }>("/feeding/sheet/history", { params: { days } })).data.days;
    },
    async stock(): Promise<StockEstimate[]> {
        return (await axiosClient.get<{ stock: StockEstimate[] }>("/feeding/stock")).data.stock;
    },
    async openingPlan(request: OpeningRequest): Promise<OpeningRow[]> {
        return (await axiosClient.post<{ foods: OpeningRow[] }>("/feeding/opening-plan", request)).data.foods;
    },
    async setOpened(opened: { food_type: string; quantity: number }[]): Promise<StockEstimate[]> {
        return (await axiosClient.put<{ stock: StockEstimate[] }>("/feeding/stock/opened", { opened })).data.stock;
    },
    async setStock(foodType: string, grams: number): Promise<StockEstimate[]> {
        return (await axiosClient.put<{ stock: StockEstimate[] }>("/feeding/stock", { food_type: foodType, quantity: grams })).data.stock;
    },
};

export const sitterUrl = (token: string): string =>
    `${window.location.origin}/gardien/${token}`;
