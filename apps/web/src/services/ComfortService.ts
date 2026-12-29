import { createComfortService } from "@gastonapp/shared/api/comfort";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export type { HistoryDay, StockEstimate } from "@gastonapp/shared/api/comfort";

export const comfortService = createComfortService(axiosClient);
