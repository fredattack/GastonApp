import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { OnboardingRecord } from "@gastonapp/shared/types/onboarding";
import { canResume, shouldStart, withMemory } from "@gastonapp/shared/utils/onboarding";
import { useAuthContext } from "../contexts/AuthContext";
import { onboardingService } from "../services/OnboardingService";
import { draftMemory, postpone, postponed } from "../utils/onboardingMemory";

/** Les personnes déjà accueillies depuis l'ouverture de la page : une panne ne les y renvoie pas en boucle. */
const welcomed = new Set<number | undefined>();

/** Où en est la première connexion. Une personne sans animal et qui n'a rien commencé est accueillie par Gaston. */
export const useOnboardingRecord = () => {
    const navigate = useNavigate();
    const { user } = useAuthContext();
    const userId = user?.id === undefined ? undefined : Number(user.id);
    const [record, setRecord] = useState<OnboardingRecord | null>(null);
    const [later, setLater] = useState(() => postponed(userId));

    useEffect(() => {
        let alive = true;
        onboardingService
            .get()
            .then((answer) => {
                if (!alive) return;
                const next = withMemory(answer, draftMemory(userId).read());
                setRecord(next);
                if (shouldStart(next) && !welcomed.has(userId)) {
                    welcomed.add(userId);
                    navigate("/onboarding");
                }
            })
            // Sans réponse, la journée s'affiche comme d'habitude.
            .catch(() => undefined);
        return () => {
            alive = false;
        };
    }, [navigate, userId]);

    return {
        record,
        resuming: !!record && canResume(record) && !later,
        later: useCallback(() => {
            postpone(userId);
            setLater(true);
        }, [userId]),
    };
};
