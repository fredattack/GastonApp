import { laterKey, memoryKey } from "@gastonapp/shared/utils/onboarding";
import type { DraftMemory } from "@gastonapp/shared/utils/onboardingEngine";
import { dayKey } from "@gastonapp/shared/utils/sheet";
import { localStore } from "@/device/localStore";

/** Les réponses que le serveur n'a pas encore reçues, pour cette personne. */
export const draftMemory = (userId: number | undefined): DraftMemory => ({
    read: () => localStore().getItem(memoryKey(userId)),
    write: (value) => (value === null ? localStore().removeItem(memoryKey(userId)) : localStore().setItem(memoryKey(userId), value)),
});

/** « Plus tard » : la carte se tait jusqu'au lendemain. */
export const postponed = (userId: number | undefined): boolean => localStore().getItem(laterKey(userId)) === dayKey(new Date());
export const postpone = (userId: number | undefined): void => localStore().setItem(laterKey(userId), dayKey(new Date()));
