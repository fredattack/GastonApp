import { createAssistantService } from "@gastonapp/shared/api/assistant";
import { createOnboardingService } from "@gastonapp/shared/api/onboarding";
import { createPetService } from "@gastonapp/shared/api/pets";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export const onboardingService = createOnboardingService(axiosClient);
export const assistantService = createAssistantService(axiosClient);
export const petService = createPetService(axiosClient);
