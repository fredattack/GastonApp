import { AI_COMPANY } from "@gastonapp/shared/utils/assistant";
import { laterKey, memoryKey } from "@gastonapp/shared/utils/onboarding";
import type { DraftMemory } from "@gastonapp/shared/utils/onboardingEngine";
import { dayKey } from "@gastonapp/shared/utils/sheet";

type UserId = number | undefined;

/** En navigation privée, le navigateur peut refuser d'écrire : le parcours continue sans mémoire. */
const read = (key: string): string | null => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const write = (key: string, value: string | null): void => {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch {
        // Rien à faire : le serveur garde les réponses.
    }
};

/** Les réponses que le serveur n'a pas encore reçues, pour cette personne. */
export const draftMemory = (userId: UserId): DraftMemory => ({
    read: () => read(memoryKey(userId)),
    write: (value) => write(memoryKey(userId), value),
});

/** « Plus tard » : la carte se tait jusqu'au lendemain. */
export const postponed = (userId: UserId): boolean => read(laterKey(userId)) === dayKey(new Date());
export const postpone = (userId: UserId): void => write(laterKey(userId), dayKey(new Date()));

/** L'accord vaut pour une personne, dans ce navigateur, et pour cette société : si elle change, on redemande. */
const consentKey = (userId: UserId) => `gaston.assistant.${userId}`;
export const hasConsent = (userId: UserId): boolean => read(consentKey(userId)) === AI_COMPANY;
export const giveConsent = (userId: UserId): void => write(consentKey(userId), AI_COMPANY);
