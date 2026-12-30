import type { StockEstimate } from "@gastonapp/shared/api/comfort";
import type { Treatment } from "@gastonapp/shared/types/care";
import type { HealthAppointment } from "@gastonapp/shared/types/health";
import type { Sheet } from "@gastonapp/shared/types/sheet";
import type { OpeningRow } from "@gastonapp/shared/utils/boxes";
import { yesterdayOf } from "@gastonapp/shared/utils/sheet";
import { nextSlotOf } from "@gastonapp/shared/utils/today";
import { useCallback, useRef, useState } from "react";
import { careService, comfortService, healthService, sheetService } from "@/api/client";
import { useWhileFocused } from "@/ui/useWhileFocused";

export interface DayExtras {
    yesterday: Sheet | null;
    stock: StockEstimate[];
    opening: OpeningRow[];
    treatments: Treatment[];
    appointments: HealthAppointment[];
}

const NONE: DayExtras = { yesterday: null, stock: [], opening: [], treatments: [], appointments: [] };

const settled = <T>(result: PromiseSettledResult<T>, fallback: T): T => (result.status === "fulfilled" ? result.value : fallback);

/** Ce qui complète la feuille sur la page du jour. Ce qui ne répond pas garde sa dernière valeur. */
export const useDayExtras = (sheet: Sheet | null) => {
    const [extras, setExtras] = useState<DayExtras>(NONE);
    const request = useRef(0);
    const date = sheet?.date;
    const nextSlot = sheet ? nextSlotOf(sheet)?.slot : undefined;

    const reload = useCallback(async () => {
        if (!date) return;
        const current = ++request.current;
        const [yesterday, stock, opening, treatments, health] = await Promise.allSettled([
            sheetService.getSheet(yesterdayOf(date)),
            comfortService.stock(),
            nextSlot ? comfortService.openingPlan({ slots: [nextSlot] }) : Promise.resolve([]),
            careService.list(),
            healthService.get(),
        ]);
        if (current !== request.current) return;
        setExtras((before) => ({
            yesterday: settled<Sheet | null>(yesterday, before.yesterday),
            stock: settled(stock, before.stock),
            opening: settled(opening, before.opening),
            treatments: settled(treatments, before.treatments),
            appointments: health.status === "fulfilled" ? health.value.appointments : before.appointments,
        }));
    }, [date, nextSlot]);

    useWhileFocused(
        useCallback(() => {
            reload();
        }, [reload]),
    );

    return { extras, reload };
};
