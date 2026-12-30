import type { Treatment } from "@gastonapp/shared/types/care";
import { useCallback, useRef, useState } from "react";
import { careService } from "@/api/client";
import { useWhileFocused } from "@/ui/useWhileFocused";

/** Les traitements du foyer, relus à chaque retour sur l'écran. */
export const useTreatments = () => {
    const [treatments, setTreatments] = useState<Treatment[] | null>(null);
    const [failed, setFailed] = useState(false);
    const request = useRef(0);

    const reload = useCallback(async (): Promise<Treatment[] | null> => {
        const current = ++request.current;
        try {
            const next = await careService.list();
            if (current === request.current) {
                setTreatments(next);
                setFailed(false);
            }
            return next;
        } catch {
            if (current === request.current) setFailed(true);
            return null;
        }
    }, []);

    useWhileFocused(
        useCallback(() => {
            reload();
        }, [reload]),
    );

    return { treatments, failed, reload };
};
