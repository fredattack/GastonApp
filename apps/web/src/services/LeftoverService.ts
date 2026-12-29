import { createLeftoverService } from "@gastonapp/shared/api/leftover";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export { atClock, clockOf, proposalIn } from "@gastonapp/shared/utils/reminders";

export const leftoverService = createLeftoverService(axiosClient);
