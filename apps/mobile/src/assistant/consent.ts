import { AI_COMPANY } from "@gastonapp/shared/utils/assistant";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { localStore } from "@/device/localStore";

/** L'accord vaut pour une personne, sur ce téléphone, et pour cette société : si elle change, on redemande. */
export const useAssistantConsent = () => {
    const { user } = useAuth();
    const key = `gaston.assistant.${user?.id}`;
    const [accepted, setAccepted] = useState(() => localStore().getItem(key) === AI_COMPANY);

    return {
        accepted,
        accept: () => {
            localStore().setItem(key, AI_COMPANY);
            setAccepted(true);
        },
        withdraw: () => {
            localStore().removeItem(key);
            setAccepted(false);
        },
    };
};
