import { createHouseholdService } from "@gastonapp/shared/api/household";
import { createSubscriptionService } from "@gastonapp/shared/api/subscription";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export type {
    Household,
    HouseholdMember,
    JoinLink,
    JoinPreview,
} from "@gastonapp/shared/api/household";

export const householdService = createHouseholdService(axiosClient);

export const subscriptionService = createSubscriptionService(axiosClient);

/** Le lien tel qu'il s'ouvre depuis cet appareil. */
export const joinUrl = (token: string): string =>
    `${window.location.origin}/rejoindre/${token}`;
