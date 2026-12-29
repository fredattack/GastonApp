import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Swap } from "@phosphor-icons/react";
import type { FeedingScreen } from "@gastonapp/shared/types/sheet";
import BottomSheet from "../../components/Sheet/BottomSheet";
import Segmented from "../../components/Sheet/Segmented";
import { sheetService } from "../../services/SheetService";
import {
    onFeedingScreenChange,
    readFeedingScreen,
    rememberFeedingScreen,
} from "../../utils/feedingScreen";

const SheetPage = lazy(() => import("../Sheet/SheetPage"));
const FeedingDashboardPage = lazy(
    () => import("../content/Feeding/FeedingDashboardPage"),
);

/**
 * L'écran des repas, tel que chaque personne l'a choisi dans ses réglages :
 * la feuille, ou l'écran par animal. Les deux lisent les mêmes menus.
 */
const FeedingHome: React.FC = () => {
    const [screen, setScreen] = useState<FeedingScreen | null>(() => readFeedingScreen());
    const [choosing, setChoosing] = useState(false);

    useEffect(() => onFeedingScreenChange(setScreen), []);

    useEffect(() => {
        let alive = true;
        sheetService
            .getSettings()
            .then((settings) => {
                if (!alive) return;
                rememberFeedingScreen(settings.screen);
            })
            .catch(() => {
                if (alive) setScreen((current) => current ?? "sheet");
            });
        return () => {
            alive = false;
        };
    }, []);

    const choose = useCallback((next: FeedingScreen) => {
        rememberFeedingScreen(next);
        sheetService.updateSettings({ screen: next }).catch(() => undefined);
    }, []);

    if (screen === null) {
        return (
            <div className="p-3" data-testid="feeding-home-loading" aria-busy="true">
                <p className="sr-only">Chargement de l'écran des repas…</p>
            </div>
        );
    }

    return (
        <Suspense fallback={null}>
            {screen === "sheet" ? (
                <SheetPage />
            ) : (
                <div
                    className="mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-y-auto px-3 pt-3"
                    data-testid="feeding-home-dashboard"
                >
                    <FeedingDashboardPage
                        headerAction={
                            <button
                                type="button"
                                onClick={() => setChoosing(true)}
                                aria-label="Changer d'écran des repas"
                                data-testid="feeding-screen-switch"
                                className="flex h-11 min-w-[44px] items-center justify-center rounded-full border-2 border-feuille-line bg-feuille-surface px-2.5 text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                            >
                                <Swap size={24} aria-hidden="true" />
                            </button>
                        }
                    />
                </div>
            )}
            {choosing && (
                <BottomSheet
                    title="Mon écran des repas"
                    onClose={() => setChoosing(false)}
                    testId="feeding-screen-sheet"
                >
                    <p className="mb-3 text-base text-feuille-muted">
                        Ce choix est le vôtre. Les deux écrans montrent les mêmes
                        menus et les mêmes repas.
                    </p>
                    <Segmented<FeedingScreen>
                        label="Écran des repas"
                        value={screen}
                        onChange={(next) => {
                            choose(next);
                            setChoosing(false);
                        }}
                        options={[
                            { value: "sheet", label: "La feuille", testId: "screen-sheet" },
                            { value: "dashboard", label: "Par animal", testId: "screen-dashboard" },
                        ]}
                    />
                </BottomSheet>
            )}
        </Suspense>
    );
};

export default FeedingHome;
