import { useIsFocused } from "expo-router";
import { type EffectCallback, useEffect } from "react";

/**
 * Un effet joué chaque fois que l'écran s'affiche, et nettoyé quand il se cache. `effect` passe par `useCallback`.
 * Remplace `useFocusEffect` : il attend un événement, qui se perd quand `Stack.Protected` ouvre les onglets
 * juste après la connexion sur iOS. L'écran restait alors vide. Ici, on lit l'état.
 */
export const useWhileFocused = (effect: EffectCallback): void => {
    const focused = useIsFocused();
    useEffect(() => (focused ? effect() : undefined), [focused, effect]);
};
