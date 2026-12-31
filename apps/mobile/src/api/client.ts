import { createAssistantService } from "@gastonapp/shared/api/assistant";
import { createAuthService } from "@gastonapp/shared/api/auth";
import { createCalendarService } from "@gastonapp/shared/api/calendar";
import { createCareService } from "@gastonapp/shared/api/care";
import { createComfortService } from "@gastonapp/shared/api/comfort";
import { createHealthService } from "@gastonapp/shared/api/health";
import { createHouseholdService } from "@gastonapp/shared/api/household";
import { createLeftoverService } from "@gastonapp/shared/api/leftover";
import { createOnboardingService } from "@gastonapp/shared/api/onboarding";
import { createPetPhotoService, createPetService } from "@gastonapp/shared/api/pets";
import { createPushService } from "@gastonapp/shared/api/push";
import { createSheetService } from "@gastonapp/shared/api/sheet";
import { createSitterService } from "@gastonapp/shared/api/sitter";
import { createSubscriptionService } from "@gastonapp/shared/api/subscription";
import axios from "axios";

export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL ?? "https://gaston.pet";

export const http = axios.create({
    baseURL: process.env.EXPO_PUBLIC_API_URL,
    timeout: 15000,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
});

export const setAuthToken = (token: string | null): void => {
    if (token) http.defaults.headers.common.Authorization = `Bearer ${token}`;
    else delete http.defaults.headers.common.Authorization;
};

export const assistantService = createAssistantService(http);
export const authService = createAuthService(http);
export const householdService = createHouseholdService(http);
export const sheetService = createSheetService(http);
export const leftoverService = createLeftoverService(http);
export const calendarService = createCalendarService(http);
export const careService = createCareService(http);
export const healthService = createHealthService(http);
export const comfortService = createComfortService(http);
export const onboardingService = createOnboardingService(http);
export const petService = createPetService(http);
export const sitterService = createSitterService(http);
export const subscriptionService = createSubscriptionService(http);
export const pushService = createPushService(http);
export const petPhotoService = createPetPhotoService(http);

/** Les adresses des photos sont relatives à l'API : elles se lisent depuis son origine. */
export const photoUri = (path: string | null | undefined): string | undefined => {
    if (!path) return undefined;
    if (/^https?:/.test(path)) return path;
    const origin = /^https?:\/\/[^/]+/.exec(process.env.EXPO_PUBLIC_API_URL ?? "")?.[0] ?? "";
    return `${origin}${path.startsWith("/") ? "" : "/"}${path}`;
};
