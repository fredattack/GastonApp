import { useRouter } from "expo-router";
import { useCallback } from "react";

/** Ouvre l'accueil sans garder d'écran dessous : après une déconnexion, on retombe sur la connexion. */
export const useGoHome = (): (() => void) => {
    const router = useRouter();
    return useCallback(() => {
        if (router.canDismiss()) router.dismissAll();
        router.replace("/");
    }, [router]);
};
