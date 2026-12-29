import { apiErrorMessage, isNetworkError } from "@gastonapp/shared/api/errors";

export const errorText = (error: unknown, fallback: string): string =>
    isNetworkError(error) ? "Pas de réseau. Réessayez dans un moment." : apiErrorMessage(error, fallback);
