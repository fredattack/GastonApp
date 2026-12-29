/** Vrai si l'appel n'a jamais atteint le serveur (pas de réseau, serveur injoignable). */
export const isNetworkError = (error: unknown): boolean => {
    const candidate = error as { response?: unknown; code?: string } | null;
    return !!candidate && candidate.response === undefined;
};

/** Premier message lisible d'une erreur de validation de l'API. */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
    const data = (
        error as {
            response?: {
                data?: { message?: string; errors?: Record<string, string[]> };
            };
        }
    )?.response?.data;
    const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
    return first ?? fallback;
};
