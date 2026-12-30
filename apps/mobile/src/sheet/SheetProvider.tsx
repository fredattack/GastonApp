import { SheetEngine, type SheetState, type SheetView } from "@gastonapp/shared/utils/sheetEngine";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { sheetService } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { keepFoods, recallFoods, sheetStore } from "./store";
import { useWhileFocused } from "@/ui/useWhileFocused";

const REFRESH_MS = 15_000;

interface SheetValue {
    engine: SheetEngine;
    /** Vue que le moteur montre en ce moment. */
    shown: () => string | null;
    show: (key: string, view: SheetView) => void;
}

const SheetContext = createContext<SheetValue | null>(null);

const createValue = (): SheetValue => {
    recallFoods();
    const engine = new SheetEngine(sheetService, sheetStore, true);
    let current: string | null = null;
    return {
        engine,
        shown: () => current,
        show: (key, view) => {
            if (key === current) {
                engine.load();
                return;
            }
            current = key;
            engine.open(view);
        },
    };
};

/**
 * Un seul moteur pour toute l'application : les onglets restent ouverts ensemble,
 * et deux moteurs enverraient deux fois la même file d'attente.
 */
export const SheetProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
    const [value] = useState(createValue);
    const userName = user?.name;
    const familyId = user?.family_id;

    useEffect(() => {
        value.engine.signAs(userName ?? "Moi");
    }, [value, userName]);

    useEffect(() => {
        if (familyId === undefined) return undefined;
        const epoch = sheetStore.epoch();
        sheetService
            .getFoods()
            .then((foods) => {
                if (epoch === sheetStore.epoch()) keepFoods(foods);
            })
            .catch(() => undefined);
        const refresh = () => {
            if (AppState.currentState === "active" && value.shown()) value.engine.load();
        };
        const timer = setInterval(refresh, REFRESH_MS);
        const subscription = AppState.addEventListener("change", refresh);
        return () => {
            clearInterval(timer);
            subscription.remove();
        };
    }, [value, familyId]);

    return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>;
};

/** Le moteur seul, pour ce qui suit la feuille sans l'afficher. */
export const useSheetEngine = (): SheetEngine => {
    const context = useContext(SheetContext);
    if (!context) throw new Error("useSheetEngine doit être utilisé dans SheetProvider");
    return context.engine;
};

/**
 * La feuille d'un jour, ou d'un seul animal. Un écran caché garde sa dernière feuille :
 * au retour, elle s'affiche tout de suite, le temps de la relire.
 */
export const useSheet = (view: SheetView = {}): { state: SheetState; engine: SheetEngine } => {
    const context = useContext(SheetContext);
    if (!context) throw new Error("useSheet doit être utilisé dans SheetProvider");
    const { user } = useAuth();
    const { engine, show, shown } = context;
    const { date, petId } = view;
    const key = [user?.id, user?.family_id, date ?? "", petId ?? ""].join("/");
    const state = useSyncExternalStore(engine.subscribe, engine.getState);
    const mine = useSyncExternalStore(engine.subscribe, shown) === key;
    const [held, setHeld] = useState<{ key: string; state: SheetState } | null>(null);

    useWhileFocused(useCallback(() => show(key, { date, petId }), [show, key, date, petId]));

    const settled = mine && state.status !== "loading";
    if (settled && held?.state !== state) setHeld({ key, state });

    const kept = held?.key === key ? held.state : null;
    return useMemo(() => ({ engine, state: settled ? state : (kept ?? (mine ? state : EMPTY)) }), [engine, state, settled, kept, mine]);
};

const EMPTY: SheetState = { sheet: null, status: "loading", offline: false, shownSince: null, pending: new Set(), pendingCount: 0, notice: null };
