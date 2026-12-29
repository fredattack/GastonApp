import type { AxiosInstance } from "axios";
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
export const createSheetService = (http: AxiosInstance) => ({
    async getSheet(date?: string, petId?: number): Promise<Sheet> {
        const params = {
            ...(date ? { date } : {}),
            ...(petId !== undefined ? { pet_id: petId } : {}),
        };
        const response = await http.get<Sheet>("/feeding/sheet", {
            params: Object.keys(params).length > 0 ? params : undefined,
        });
        return response.data;
    },

    async saveMenu(payload: MenuPayload): Promise<void> {
        await http.put("/feeding/menus", payload);
    },

    async deleteMenus(
        scheduleIds: number[],
    ): Promise<{ deleted: number; meals_erased: number }> {
        const response = await http.delete<{ deleted: number; meals_erased: number }>(
            "/feeding/menus",
            { data: { schedule_ids: scheduleIds } },
        );
        return response.data;
    },

    async savePetOrder(petIds: number[]): Promise<number[]> {
        const response = await http.put<{ pet_ids: number[] }>("/feeding/pet-order", {
            pet_ids: petIds,
        });
        return response.data.pet_ids;
    },

    async check(payload: {
        schedule_ids: number[];
        date: string;
        fed_at?: string;
    }): Promise<void> {
        await http.post("/feeding/mark-batch", payload);
    },

    async uncheck(payload: {
        schedule_ids: number[];
        date: string;
    }): Promise<void> {
        await http.post("/feeding/undo-mark", payload);
    },

    async changes(scheduleIds: number[]): Promise<MenuChange[]> {
        const response = await http.get<{ changes: MenuChange[] }>(
            "/feeding/schedules/changes",
            { params: { schedule_ids: scheduleIds } },
        );
        return response.data.changes;
    },

    async getSettings(): Promise<SheetSettings> {
        const response = await http.get<SheetSettings>("/feeding/settings");
        return response.data;
    },

    async updateSettings(
        settings: Partial<SheetSettings>,
    ): Promise<SheetSettings> {
        const response = await http.put<SheetSettings>(
            "/feeding/settings",
            settings,
        );
        return response.data;
    },

    async getFoods(): Promise<Food[]> {
        const response = await http.get<{ foods: Food[] }>("/feeding/foods");
        return response.data.foods;
    },

    async addFood(
        name: string,
        brand: string | null,
        type: FoodKind,
        packages: FoodPackages | null = null,
    ): Promise<Food> {
        const response = await http.post<{ food: Food }>("/feeding/foods", {
            name,
            brand,
            type,
            ...(packages ? { packages } : {}),
        });
        return response.data.food;
    },

    async setFoodPackages(id: number, packages: FoodPackages | null): Promise<Food> {
        const response = await http.patch<{ food: Food }>(`/feeding/foods/${id}`, {
            packages,
        });
        return response.data.food;
    },

    async createPet(name: string, species: string): Promise<number> {
        const response = await http.post("/pets", {
            name,
            species,
            is_active: true,
        });
        const body = response.data as { data?: { id: number }; id?: number };
        return (body.data?.id ?? body.id) as number;
    },
});
