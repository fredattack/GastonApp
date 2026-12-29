import type { AxiosInstance } from "axios";
import type { HealthSummary } from "../types/health";

export const createHealthService = (http: AxiosInstance) => ({
    async get(petId?: number): Promise<HealthSummary> {
        const response = await http.get<HealthSummary>("/health", {
            params: petId !== undefined ? { pet_id: petId } : undefined,
        });
        return response.data;
    },
});
