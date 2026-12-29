import type { User } from "@gastonapp/shared/api/auth";
import { SheetEngine } from "@gastonapp/shared/utils/sheetEngine";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { sheetService } from "@/api/client";
import { keepFoods, recallFoods, sheetStore } from "./store";

const REFRESH_MS = 15_000;

/** La feuille d'un jour (aujourd'hui si `date` est vide), relue quand l'application revient à l'écran. */
export const useSheet = (user: User | null, date?: string) => {
    const [engine] = useState(() => {
        recallFoods();
        return new SheetEngine(sheetService, sheetStore, true);
    });
    const [, foodsChanged] = useState(0);
    const state = useSyncExternalStore(engine.subscribe, engine.getState);
    const familyId = user?.family_id;
    const userName = user?.name ?? "Moi";

    useEffect(() => {
        engine.signAs(userName);
    }, [engine, userName]);

    useEffect(() => {
        engine.open({ date });
    }, [engine, date, familyId]);

    useEffect(() => {
        const epoch = sheetStore.epoch();
        sheetService
            .getFoods()
            .then((foods) => {
                if (epoch !== sheetStore.epoch()) return;
                keepFoods(foods);
                foodsChanged((count) => count + 1);
            })
            .catch(() => undefined);
    }, [familyId]);

    useEffect(() => {
        const refresh = () => {
            if (AppState.currentState === "active") engine.load();
        };
        const timer = setInterval(refresh, REFRESH_MS);
        const subscription = AppState.addEventListener("change", refresh);
        return () => {
            clearInterval(timer);
            subscription.remove();
        };
    }, [engine]);

    return { state, engine };
};
