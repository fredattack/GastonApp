import type { FeedingScreen } from "@gastonapp/shared/types/sheet";

const KEY = "gaston.repas.ecran";
const EVENT = "gaston:ecran-des-repas";

/** L'écran des repas choisi par la personne, gardé sur l'appareil pour s'ouvrir sans attendre. */
export const readFeedingScreen = (): FeedingScreen | null => {
    try {
        const value = localStorage.getItem(KEY);
        return value === "sheet" || value === "dashboard" ? value : null;
    } catch {
        return null;
    }
};

export const rememberFeedingScreen = (screen: FeedingScreen): void => {
    try {
        localStorage.setItem(KEY, screen);
    } catch {
        // stockage indisponible : le choix reste celui du compte
    }
    window.dispatchEvent(new CustomEvent<FeedingScreen>(EVENT, { detail: screen }));
};

export const forgetFeedingScreen = (): void => {
    try {
        localStorage.removeItem(KEY);
    } catch {
        // rien à faire
    }
};

export const onFeedingScreenChange = (
    listener: (screen: FeedingScreen) => void,
): (() => void) => {
    const handler = (event: Event) =>
        listener((event as CustomEvent<FeedingScreen>).detail);
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
};
