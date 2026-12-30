import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { useCallback, useRef, useState } from "react";
import { petService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { useWhileFocused } from "@/ui/useWhileFocused";

/** Les animaux du foyer, relus à chaque retour sur l'écran. */
export const usePets = () => {
    const [pets, setPets] = useState<HouseholdPet[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const request = useRef(0);

    const reload = useCallback(async () => {
        const current = ++request.current;
        try {
            const next = await petService.list();
            if (current !== request.current) return;
            setPets([...next].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)));
            setError(null);
        } catch (failure) {
            if (current === request.current) setError(errorText(failure, "Les animaux n'ont pas pu être chargés. Réessayez."));
        }
    }, []);

    const replace = useCallback((pet: HouseholdPet) => {
        request.current += 1;
        setPets((current) => current?.map((item) => (item.id === pet.id ? pet : item)) ?? null);
    }, []);

    useWhileFocused(
        useCallback(() => {
            reload();
        }, [reload]),
    );

    return { pets, error, reload, replace };
};
