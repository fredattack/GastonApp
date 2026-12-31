import type { OpeningPlan } from "../utils/boxes";
import type { FoodPackages } from "./sheet";

/** Ce qu'une demande va écrire, pour un animal ou plusieurs qui ont la même chose. */
export interface ReviewRow {
    who: string | null;
    lines: string[];
}

/** Ce que l'assistant répond. Seul « executed » veut dire que quelque chose a été fait. */
export interface AssistantReply {
    status: "executed" | "needs_confirmation" | "needs_clarification" | "failed" | "low_confidence" | "error";
    requestType?: string;
    result?: unknown;
    message?: string;
    conversationResponse?: string;
    confirmationNeeded?: { message?: string; question?: string; rows?: ReviewRow[] } | null;
}

export interface AssistantOpeningFood {
    key: string;
    food_type: string;
    kind: "dur" | "mou" | null;
    unit: string;
    need: number;
    opened: number | null;
    packages: FoodPackages | null;
    plan: OpeningPlan | null;
    take: string;
}

export interface AssistantOpening {
    scope: "day" | string[];
    scopeLabel: string;
    after: string;
    foods: AssistantOpeningFood[];
    unresolved: string[];
    saved: boolean;
}

export interface StoredMessage {
    id: string;
    role: "user" | "assistant" | "system";
    content: string;
    metadata: Record<string, unknown> | null;
    timestamp: string;
}

export interface StoredConversation {
    id: string;
    title: string;
    messages: StoredMessage[];
    updatedAt: string;
}
