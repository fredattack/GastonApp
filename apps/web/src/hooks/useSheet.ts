import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { SheetSettings } from "@gastonapp/shared/types/sheet";
import { SheetEngine } from "@gastonapp/shared/utils/sheetEngine";
import { rememberFeedingScreen } from "../utils/feedingScreen";
import { sheetService } from "../services/SheetService";
import { sheetStore } from "../utils/sheetStore";

export type { SheetNotice, SheetStatus } from "@gastonapp/shared/utils/sheetEngine";

const REFRESH_MS = 15_000;

interface Options {
    /** Prénom affiché sur les coches faites depuis cet appareil. */
    userName: string;
    /** Jour consulté (AAAA-MM-JJ). Vide : aujourd'hui. */
    date?: string;
    petId?: number;
    /** Rafraîchissement automatique (désactivé dans les tests). */
    autoRefresh?: boolean;
}

export const useSheet = ({ userName, date, petId, autoRefresh = true }: Options) => {
    const [engine] = useState(() => new SheetEngine(sheetService, sheetStore));
    const state = useSyncExternalStore(engine.subscribe, engine.getState);
    engine.signAs(userName);

    useEffect(() => {
        engine.open({ date, petId });
    }, [engine, date, petId]);

    useEffect(() => {
        if (!autoRefresh) return undefined;
        const tick = () => {
            if (document.visibilityState === "visible") engine.load();
        };
        const timer = window.setInterval(tick, REFRESH_MS);
        window.addEventListener("online", tick);
        window.addEventListener("focus", tick);
        document.addEventListener("visibilitychange", tick);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("online", tick);
            window.removeEventListener("focus", tick);
            document.removeEventListener("visibilitychange", tick);
        };
    }, [autoRefresh, engine]);

    const updateSettings = useCallback(
        async (patch: Partial<SheetSettings>) => {
            if (patch.screen && engine.getState().sheet) rememberFeedingScreen(patch.screen);
            await engine.updateSettings(patch);
        },
        [engine],
    );

    return useMemo(
        () => ({
            ...state,
            dismissNotice: engine.dismissNotice,
            reload: engine.load,
            updateLine: engine.updateLine,
            createLine: engine.createLine,
            moveLine: engine.moveLine,
            orderPets: engine.orderPets,
            deleteLine: engine.deleteLine,
            toggleCheck: engine.toggleCheck,
            checkSlot: engine.checkSlot,
            updateSettings,
        }),
        [engine, state, updateSettings],
    );
};

export type SheetController = ReturnType<typeof useSheet>;
