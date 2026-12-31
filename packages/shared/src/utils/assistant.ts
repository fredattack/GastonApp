import type { AssistantOpening, AssistantReply } from "../types/assistant";
import type { LeftoverProposal } from "../types/sheet";
import { proposalIn } from "./reminders";

/** La société qui reçoit les phrases. À changer avec AI_PROVIDER sur le serveur. */
export const AI_COMPANY = "OpenAI";

/** L'accord demandé avant la première phrase. Le nom de la société est derrière « Qui reçoit vos phrases ? ». */
export const CONSENT_TEXTS = [
    "Gaston est un assistant qui utilise l'intelligence artificielle. Pour vous comprendre, il envoie vos phrases à un service externe, avec ce qu'il faut savoir de vos animaux : nom, espèce, race, âge, sexe, poids, aliments et rendez-vous à venir.",
    "Votre nom et votre adresse e-mail ne sont pas envoyés. Évitez de les dire dans vos phrases.",
    "Vous pouvez aussi utiliser toute l'application sans l'assistant.",
];
export const VET_NOTICE = "Les conseils de Gaston ne remplacent pas l'avis d'un vétérinaire.";
export const RECEIVER_TITLE = "Qui reçoit vos phrases ?";
export const RECEIVER_TEXTS = [
    `Vos phrases sont lues par ${AI_COMPANY}, une société d'intelligence artificielle. Gaston lui envoie seulement ce qu'il faut pour vous comprendre.`,
    "Si cette société change, Gaston vous redemande votre accord.",
];

export const NOTHING_NOTED = "Rien n'a été noté.";

const CLAIMS_DONE =
    /c['’]est (bien )?(noté|fait|enregistré)|j['’]ai (bien )?(noté|marqué|coché|enregistré|mis à jour|programmé|ajouté|modifié|changé|planifié)|(a|ont) (bien )?été (nourri|nourrie|nourris|nourries|marqué|marqués|coché|cochés|noté|notés|enregistré|enregistrés|ajouté|ajoutés|mis à jour)/i;

export const claimsDone = (text: string): boolean =>
    CLAIMS_DONE.test(text.split(NOTHING_NOTED).join(""));

const honest = (...candidates: Array<string | undefined | null>): string =>
    candidates.find(
        (text): text is string => !!text && text.trim() !== "" && !claimsDone(text),
    ) ?? "";

const nothingNoted = (why: string): string => {
    const reason = why.trim();
    if (reason.startsWith(NOTHING_NOTED)) return reason;
    return reason === "" ? NOTHING_NOTED : `${NOTHING_NOTED} ${reason}`;
};

export const replyWhenNothingDone = (
    data: Partial<AssistantReply> | undefined,
    fallback: string,
): string => {
    if (data?.status === "needs_confirmation") {
        return (
            honest(data.confirmationNeeded?.message, data.conversationResponse) ||
            "Confirmez-vous ce changement ?"
        );
    }
    if (data?.status === "needs_clarification") {
        return nothingNoted(
            honest(
                data.message,
                data.confirmationNeeded?.question,
                data.conversationResponse,
            ) || "Pouvez-vous préciser ?",
        );
    }
    const factual = data?.message?.startsWith(NOTHING_NOTED) ? data.message : undefined;
    return nothingNoted(
        honest(factual, data?.conversationResponse, data?.message) || fallback,
    );
};

export const EXAMPLES = [
    "J'ai nourri les chiens ce matin",
    "Marley mange 250 grammes de pâtée le soir",
    "Tous les chats mangent 40 grammes de croquettes le matin",
    "Tous ont mangé ce matin, sauf Pablo qui n'a pas tout fini",
    "Rendez-vous chez le vétérinaire pour Marley mercredi à 14 h",
    "Pablo pèse 4,2 kilos",
];

export const petExamples = (name: string): string[] => [
    `${name} mange 120 grammes de croquettes le matin`,
    `${name} mange 80 grammes de pâtée le soir`,
    `J'ai nourri ${name} ce matin`,
];

export interface AssistantOutcome {
    tone: "ok" | "ask" | "error";
    message: string;
    /** Phrase à renvoyer si la personne confirme. */
    confirm?: string;
    leftover?: LeftoverProposal | null;
}

export const outcomeOf = (prompt: string, reply: AssistantReply): AssistantOutcome => {
    if (reply.status === "executed") {
        return { tone: "ok", message: reply.conversationResponse || reply.message || "C'est noté.", leftover: proposalIn(reply.result) };
    }
    if (reply.status === "needs_confirmation") return { tone: "ask", message: replyWhenNothingDone(reply, ""), confirm: prompt };
    if (reply.status === "needs_clarification") return { tone: "ask", message: replyWhenNothingDone(reply, "") };
    return { tone: "error", message: replyWhenNothingDone(reply, "Je n'ai pas compris. Essayez autrement.") };
};

const isPlan = (value: unknown): value is AssistantOpening => !!value && typeof value === "object" && Array.isArray((value as AssistantOpening).foods);

/** Le calcul « quoi sortir », où qu'il soit dans la réponse. */
export const openingPlanIn = (source: unknown): AssistantOpening | null => {
    if (!source || typeof source !== "object") return null;
    const record = source as Record<string, unknown>;
    if (isPlan(record.openingPlan)) return record.openingPlan;
    for (const nested of [record.result, record.confirmationNeeded, ...(Array.isArray(record.executed) ? record.executed : [])]) {
        const found = openingPlanIn(nested);
        if (found) return found;
    }
    return null;
};

const PLACES: Record<string, "meals" | "calendar" | "health" | "pets"> = {
    createEvent: "calendar",
    updateEvent: "calendar",
    updateFeedingSchedule: "meals",
    markFeeding: "meals",
    batchMarkFeeding: "meals",
    queryDiet: "meals",
    queryFeedingStatus: "meals",
    createTreatment: "health",
    markTreatment: "health",
    createPet: "pets",
    updatePet: "pets",
};

/** Où voir ce que l'assistant vient de faire. */
export const placeOf = (reply: AssistantReply) => (reply.status === "executed" && reply.requestType ? PLACES[reply.requestType] : undefined);
