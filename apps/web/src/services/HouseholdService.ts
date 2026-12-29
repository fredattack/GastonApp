import { createHouseholdService } from "@gastonapp/shared/api/household";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export type {
    Household,
    HouseholdMember,
    JoinLink,
    JoinPreview,
} from "@gastonapp/shared/api/household";

export const householdService = createHouseholdService(axiosClient);

/** Le lien tel qu'il s'ouvre depuis cet appareil. */
export const joinUrl = (token: string): string =>
    `${window.location.origin}/rejoindre/${token}`;
