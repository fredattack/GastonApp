import { createHealthService } from "@gastonapp/shared/api/health";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export const healthService = createHealthService(axiosClient);
