import { useCallback, useRef, useState } from "react";
import { errorText } from "./errorText";
import { useWhileFocused } from "@/ui/useWhileFocused";

/** Une lecture refaite à chaque retour sur l'écran. `read` doit rester la même fonction d'un rendu à l'autre. */
export const useLoaded = <T>(read: () => Promise<T>, fallback: string) => {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);
    const request = useRef(0);

    const reload = useCallback(async () => {
        const current = ++request.current;
        try {
            const next = await read();
            if (current !== request.current) return;
            setData(next);
            setError(null);
        } catch (failure) {
            if (current === request.current) setError(errorText(failure, fallback));
        }
    }, [read, fallback]);

    /** Ce que le serveur a répondu à une modification : une lecture partie avant ne l'écrase pas. */
    const replace = useCallback((next: T) => {
        request.current += 1;
        setData(next);
        setError(null);
    }, []);

    useWhileFocused(
        useCallback(() => {
            reload();
        }, [reload]),
    );

    return { data, error, reload, replace };
};
