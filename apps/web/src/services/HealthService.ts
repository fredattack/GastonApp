import axiosClient from "../providers/apiClientProvider/axiosClient";
import type { HealthSummary } from "../types/health";

export const healthService = {
    async get(petId?: number): Promise<HealthSummary> {
        const response = await axiosClient.get<HealthSummary>("/health", {
            params: petId !== undefined ? { pet_id: petId } : undefined,
        });
        return response.data;
    },
};
