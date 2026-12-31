import { createOnboardingEngine } from "@gastonapp/shared/utils/onboardingEngine";
import { useEffect, useState, useSyncExternalStore } from "react";
import { assistantService, comfortService, onboardingService, petService } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { usePush } from "@/push/PushProvider";
import { useSheetEngine } from "@/sheet/SheetProvider";
import { draftMemory } from "./memory";

/** Le parcours de cette personne, branché sur le téléphone. */
export const useOnboarding = (completing: boolean) => {
    const { user } = useAuth();
    const push = usePush();
    const sheet = useSheetEngine();

    const [engine] = useState(() =>
        createOnboardingEngine({
            onboarding: onboardingService,
            assistant: assistantService,
            comfort: comfortService,
            pets: petService,
            memory: draftMemory(user?.id),
            reminders: push.on !== true,
            onWritten: () => {
                sheet.load();
                push.calendarChanged();
            },
        }),
    );
    const state = useSyncExternalStore(engine.subscribe, engine.getState);

    useEffect(() => {
        engine.load(completing);
    }, [engine, completing]);

    return { engine, state };
};
