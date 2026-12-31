import type { OnboardingRecord } from "@gastonapp/shared/types/onboarding";
import { canResume, shouldStart, withMemory } from "@gastonapp/shared/utils/onboarding";
import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { onboardingService } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { useWhileFocused } from "@/ui/useWhileFocused";
import { draftMemory, postpone, postponed } from "./memory";

/** Où en est la première connexion. Une personne sans animal et qui n'a rien commencé est accueillie par Gaston. */
export const useOnboardingRecord = () => {
    const router = useRouter();
    const { user } = useAuth();
    const userId = user?.id;
    const [record, setRecord] = useState<OnboardingRecord | null>(null);
    const [later, setLater] = useState(() => postponed(userId));
    const welcomed = useRef(false);

    const reload = useCallback(async () => {
        try {
            const next = withMemory(await onboardingService.get(), draftMemory(userId).read());
            setRecord(next);
            if (shouldStart(next) && !welcomed.current) {
                welcomed.current = true;
                router.push("/bienvenue");
            }
        } catch {
            // Sans réponse, la journée s'affiche comme d'habitude.
        }
    }, [router, userId]);

    useWhileFocused(
        useCallback(() => {
            reload();
        }, [reload]),
    );

    return {
        record,
        reload,
        resuming: !!record && canResume(record) && !later,
        later: () => {
            postpone(userId);
            setLater(true);
        },
    };
};
