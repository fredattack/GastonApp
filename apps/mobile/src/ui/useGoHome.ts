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

/** Revient à l'écran d'où l'on vient ; ouvert par un lien ou une notification, il n'y en a pas : c'est l'accueil. */
export const useGoBack = (): (() => void) => {
    const router = useRouter();
    const goHome = useGoHome();
    return useCallback(() => (router.canGoBack() ? router.back() : goHome()), [router, goHome]);
};
