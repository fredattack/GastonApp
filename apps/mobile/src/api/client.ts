import { createAuthService } from "@gastonapp/shared/api/auth";
import { createHouseholdService } from "@gastonapp/shared/api/household";
import { createLeftoverService } from "@gastonapp/shared/api/leftover";
import { createSheetService } from "@gastonapp/shared/api/sheet";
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

export const authService = createAuthService(http);
export const householdService = createHouseholdService(http);
export const sheetService = createSheetService(http);
export const leftoverService = createLeftoverService(http);
