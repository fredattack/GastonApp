import type { CalendarEntry } from "@gastonapp/shared/types/calendar";
import { addDays, monthWeeks } from "@gastonapp/shared/utils/calendar";
import { useCallback, useRef, useState } from "react";
import { calendarService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { useWhileFocused } from "@/ui/useWhileFocused";

/** Un séjour commencé avant le mois affiché s'y voit encore. */
const DAYS_BEFORE = 31;

/** Les événements d'un mois, relus à chaque retour sur l'écran. */
export const useCalendar = (month: string) => {
    const [loaded, setLoaded] = useState<{ month: string; entries: CalendarEntry[] } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const request = useRef(0);

    const reload = useCallback(async () => {
        const current = ++request.current;
        const weeks = monthWeeks(month);
        try {
            const entries = await calendarService.between(addDays(weeks[0][0], -DAYS_BEFORE), weeks[weeks.length - 1][6]);
            if (current !== request.current) return;
            setLoaded({ month, entries });
            setError(null);
        } catch (failure) {
            if (current === request.current) setError(errorText(failure, "Le calendrier n'a pas pu être chargé. Réessayez."));
        }
    }, [month]);

    useWhileFocused(
        useCallback(() => {
            reload();
        }, [reload]),
    );

    return { entries: loaded?.month === month ? loaded.entries : null, error, reload };
};
