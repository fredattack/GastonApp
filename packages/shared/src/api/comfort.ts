import type { AxiosInstance } from "axios";
import type { OpeningRequest, OpeningRow } from "../utils/boxes";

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

export const createComfortService = (http: AxiosInstance) => ({
    async history(days = 30): Promise<HistoryDay[]> {
        return (await http.get<{ days: HistoryDay[] }>("/feeding/sheet/history", { params: { days } })).data.days;
    },
    async stock(): Promise<StockEstimate[]> {
        return (await http.get<{ stock: StockEstimate[] }>("/feeding/stock")).data.stock;
    },
    async openingPlan(request: OpeningRequest): Promise<OpeningRow[]> {
        return (await http.post<{ foods: OpeningRow[] }>("/feeding/opening-plan", request)).data.foods;
    },
    async setOpened(opened: { food_type: string; quantity: number }[]): Promise<StockEstimate[]> {
        return (await http.put<{ stock: StockEstimate[] }>("/feeding/stock/opened", { opened })).data.stock;
    },
    async setStock(foodType: string, grams: number): Promise<StockEstimate[]> {
        return (await http.put<{ stock: StockEstimate[] }>("/feeding/stock", { food_type: foodType, quantity: grams })).data.stock;
    },
});
