import { createAuthService } from "@gastonapp/shared/api/auth";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export const authService = createAuthService(axiosClient);
