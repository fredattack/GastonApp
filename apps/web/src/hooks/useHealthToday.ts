import { useCallback, useEffect, useRef, useState } from "react";
import type { Sheet } from "@gastonapp/shared/types/sheet";
import type { Treatment } from "@gastonapp/shared/types/care";
import type { HealthSummary } from "@gastonapp/shared/types/health";
import { sheetService } from "../services/SheetService";
import { careService } from "../services/CareService";
import { healthService } from "../services/HealthService";

export interface HealthToday {
    status: "loading" | "ready" | "error";
    sheet: Sheet | null;
    treatments: Treatment[];
    health: HealthSummary;
    reload: () => Promise<void>;
}

const EMPTY: HealthSummary = { appointments: [], weights: [] };

export const useHealthToday = (petId?: number): HealthToday => {
    const [status, setStatus] = useState<HealthToday["status"]>("loading");
    const [sheet, setSheet] = useState<Sheet | null>(null);
    const [treatments, setTreatments] = useState<Treatment[]>([]);
    const [health, setHealth] = useState<HealthSummary>(EMPTY);
    const request = useRef(0);

    const reload = useCallback(async () => {
        const current = ++request.current;
        try {
            const [nextSheet, nextTreatments, nextHealth] = await Promise.all([
                sheetService.getSheet(undefined, petId),
                careService.list(),
                healthService.get(petId),
            ]);
            if (current !== request.current) return;
            setSheet(nextSheet);
            setTreatments(petId === undefined ? nextTreatments : nextTreatments.filter((treatment) => treatment.pet_id === petId));
            setHealth(nextHealth);
            setStatus("ready");
        } catch {
            if (current === request.current) setStatus("error");
        }
    }, [petId]);

    useEffect(() => {
        setStatus("loading");
        reload();
    }, [reload]);

    return { status, sheet, treatments, health, reload };
};
