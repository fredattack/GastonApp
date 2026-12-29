import { createCareService } from "@gastonapp/shared/api/care";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export { formatQuantity, parseQuantity, QUICK_QUANTITIES, UNITS } from "@gastonapp/shared/utils/quantity";

export const careService = createCareService(axiosClient);
