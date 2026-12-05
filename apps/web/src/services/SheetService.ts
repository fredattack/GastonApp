import axiosClient from "../providers/apiClientProvider/axiosClient";
import type {
    Food,
    FoodKind,
    FoodPackages,
    MenuChange,
    MenuPayload,
    Sheet,
    SheetSettings,
} from "../types/sheet";

/**
 * Accès à la feuille de nourrissage : une vue des menus du foyer.
 * Toutes les écritures passent par l'API des menus et des repas.
 */
export const sheetService = {
    async getSheet(date?: string, petId?: number): Promise<Sheet> {
        const params = {
            ...(date ? { date } : {}),
            ...(petId !== undefined ? { pet_id: petId } : {}),
        };
        const response = await axiosClient.get<Sheet>("/feeding/sheet", {
            params: Object.keys(params).length > 0 ? params : undefined,
        });
        return response.data;
    },

    async saveMenu(payload: MenuPayload): Promise<void> {
        await axiosClient.put("/feeding/menus", payload);
    },

    async deleteMenus(
        scheduleIds: number[],
    ): Promise<{ deleted: number; meals_erased: number }> {
        const response = await axiosClient.delete<{ deleted: number; meals_erased: number }>(
            "/feeding/menus",
            { data: { schedule_ids: scheduleIds } },
        );
        return response.data;
    },

    async savePetOrder(petIds: number[]): Promise<number[]> {
        const response = await axiosClient.put<{ pet_ids: number[] }>("/feeding/pet-order", {
            pet_ids: petIds,
        });
        return response.data.pet_ids;
    },

    async check(payload: {
        schedule_ids: number[];
        date: string;
        fed_at?: string;
    }): Promise<void> {
        await axiosClient.post("/feeding/mark-batch", payload);
    },

    async uncheck(payload: {
        schedule_ids: number[];
        date: string;
    }): Promise<void> {
        await axiosClient.post("/feeding/undo-mark", payload);
    },

    async changes(scheduleIds: number[]): Promise<MenuChange[]> {
        const response = await axiosClient.get<{ changes: MenuChange[] }>(
            "/feeding/schedules/changes",
            { params: { schedule_ids: scheduleIds } },
        );
        return response.data.changes;
    },

    async getSettings(): Promise<SheetSettings> {
        const response = await axiosClient.get<SheetSettings>("/feeding/settings");
        return response.data;
    },

    async updateSettings(
        settings: Partial<SheetSettings>,
    ): Promise<SheetSettings> {
        const response = await axiosClient.put<SheetSettings>(
            "/feeding/settings",
            settings,
        );
        return response.data;
    },

    async getFoods(): Promise<Food[]> {
        const response = await axiosClient.get<{ foods: Food[] }>("/feeding/foods");
        return response.data.foods;
    },

    async addFood(
        name: string,
        brand: string | null,
        type: FoodKind,
        packages: FoodPackages | null = null,
    ): Promise<Food> {
        const response = await axiosClient.post<{ food: Food }>("/feeding/foods", {
            name,
            brand,
            type,
            ...(packages ? { packages } : {}),
        });
        return response.data.food;
    },

    async setFoodPackages(id: number, packages: FoodPackages | null): Promise<Food> {
        const response = await axiosClient.patch<{ food: Food }>(`/feeding/foods/${id}`, {
            packages,
        });
        return response.data.food;
    },

    async createPet(name: string, species: string): Promise<number> {
        const response = await axiosClient.post("/pets", {
            name,
            species,
            is_active: true,
        });
        const body = response.data as { data?: { id: number }; id?: number };
        return (body.data?.id ?? body.id) as number;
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
