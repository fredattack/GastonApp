import axiosClient from "../providers/apiClientProvider/axiosClient";
import type {
    LineChange,
    LineDraft,
    Sheet,
    SheetCheck,
    SheetLine,
    SheetSettings,
    SheetTotals,
} from "../types/sheet";

interface LineResponse {
    line: SheetLine;
    totals: SheetTotals;
}

/** Accès à l'API de la feuille de nourrissage du foyer. */
export const sheetService = {
    async getSheet(date?: string): Promise<Sheet> {
        const response = await axiosClient.get<Sheet>("/sheet", {
            params: date ? { date } : undefined,
        });
        return response.data;
    },

    async createLine(draft: LineDraft): Promise<LineResponse> {
        const response = await axiosClient.post<LineResponse>(
            "/sheet/lines",
            draft,
        );
        return response.data;
    },

    async updateLine(
        id: number,
        patch: Partial<LineDraft> & { is_active?: boolean },
    ): Promise<LineResponse> {
        const response = await axiosClient.patch<LineResponse>(
            `/sheet/lines/${id}`,
            patch,
        );
        return response.data;
    },

    async removeLine(id: number): Promise<void> {
        await axiosClient.delete(`/sheet/lines/${id}`);
    },

    async restoreLine(id: number): Promise<LineResponse> {
        const response = await axiosClient.post<LineResponse>(
            `/sheet/lines/${id}/restore`,
        );
        return response.data;
    },

    async reorder(ids: number[]): Promise<Sheet> {
        const response = await axiosClient.put<Sheet>("/sheet/order", { ids });
        return response.data;
    },

    async check(payload: {
        line_id: number;
        meal: number;
        date: string;
        checked_at: string;
    }): Promise<{ check: SheetCheck }> {
        const response = await axiosClient.post<{ check: SheetCheck }>(
            "/sheet/checks",
            payload,
        );
        return response.data;
    },

    async uncheck(payload: {
        line_id: number;
        meal: number;
        date: string;
    }): Promise<void> {
        await axiosClient.delete("/sheet/checks", { data: payload });
    },

    async checkSlot(slot: string): Promise<Sheet> {
        const response = await axiosClient.post<Sheet>("/sheet/checks/slot", {
            slot,
            with_daily: true,
        });
        return response.data;
    },

    async changes(lineId: number): Promise<LineChange[]> {
        const response = await axiosClient.get<{ changes: LineChange[] }>(
            `/sheet/lines/${lineId}/changes`,
        );
        return response.data.changes;
    },

    async updateSettings(
        settings: Partial<SheetSettings>,
    ): Promise<SheetSettings> {
        const response = await axiosClient.put<SheetSettings>(
            "/sheet/settings",
            settings,
        );
        return response.data;
    },
};

/** Vrai si l'appel n'a jamais atteint le serveur (pas de réseau, serveur injoignable). */
export const isNetworkError = (error: unknown): boolean => {
    const candidate = error as { response?: unknown; code?: string } | null;
    return !!candidate && candidate.response === undefined;
};

/** Premier message lisible d'une erreur de validation de l'API. */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
    const data = (
        error as {
            response?: {
                data?: { message?: string; errors?: Record<string, string[]> };
            };
        }
    )?.response?.data;
    const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
    return first ?? fallback;
};
