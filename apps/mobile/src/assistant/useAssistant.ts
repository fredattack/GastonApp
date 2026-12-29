import { isNetworkError } from "@gastonapp/shared/api/errors";
import type { AssistantReply, StoredConversation } from "@gastonapp/shared/types/assistant";
import { type AssistantOutcome, NOTHING_NOTED, outcomeOf } from "@gastonapp/shared/utils/assistant";
import { useCallback, useRef, useState } from "react";
import { assistantService } from "@/api/client";
import { errorText } from "@/api/errorText";

export interface Turn {
    id: number;
    from: "person" | "gaston";
    text: string;
    reply?: AssistantReply;
    outcome?: AssistantOutcome;
}

const TITLE_LENGTH = 40;
const titleOf = (text: string) => (text.length > TITLE_LENGTH ? `${text.slice(0, TITLE_LENGTH)}…` : text);

let lastId = 0;
const newId = () => ++lastId;
const newSession = () => `mobile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** Sans réponse, on ne sait pas si le serveur a eu le temps d'agir : on ne prétend ni l'un ni l'autre. */
const unanswered = (error: unknown): string => {
    const code = (error as { code?: string } | null)?.code;
    if (code === "ECONNABORTED" || code === "ETIMEDOUT") return "L'assistant met trop de temps à répondre. Regardez la feuille avant de recommencer : c'est peut-être déjà noté.";
    if (isNetworkError(error)) return "Pas de réponse. Vérifiez le réseau, puis la feuille, avant de recommencer.";
    return `${NOTHING_NOTED} ${errorText(error, "L'assistant n'a pas pu répondre. Réessayez.")}`;
};

/** Une conversation avec l'assistant, gardée sur le serveur au fil des réponses. */
export const useAssistant = (onDone: () => void) => {
    const [turns, setTurns] = useState<Turn[]>([]);
    const [thinking, setThinking] = useState(false);
    const busy = useRef(false);
    const session = useRef(newSession());
    const stored = useRef<{ id: string | null; queue: Promise<void> }>({ id: null, queue: Promise.resolve() });

    /** La conversation se garde en arrière-plan : si cela échoue, la réponse reste à l'écran. */
    const keep = (question: string | null, answer: string) => {
        const target = stored.current;
        const messages = [
            ...(question ? [{ role: "user" as const, content: question, metadata: null }] : []),
            { role: "assistant" as const, content: answer, metadata: null },
        ];
        target.queue = target.queue
            .then(async () => {
                if (!target.id) {
                    target.id = await assistantService.start(titleOf(question ?? answer), messages);
                    return;
                }
                for (const message of messages) await assistantService.add(target.id, message);
            })
            .catch(() => undefined);
    };

    const ask = async (prompt: string, confirmed: boolean): Promise<boolean> => {
        const text = prompt.trim();
        if (!text || busy.current) return false;
        busy.current = true;
        setThinking(true);
        const conversation = stored.current;
        // Une question en attente de confirmation ne vaut plus dès qu'on dit autre chose.
        setTurns((current) => [
            ...current.map((turn) => (turn.outcome?.confirm ? { ...turn, outcome: { ...turn.outcome, confirm: undefined } } : turn)),
            ...(confirmed ? [] : [{ id: newId(), from: "person" as const, text }]),
        ]);
        let turn: Turn;
        try {
            const reply = await assistantService.ask(text, { confirmed, sessionId: session.current });
            const outcome = outcomeOf(text, reply);
            turn = { id: newId(), from: "gaston", text: outcome.message, reply, outcome };
            if (outcome.tone === "ok") onDone();
        } catch (error) {
            const message = unanswered(error);
            turn = { id: newId(), from: "gaston", text: message, outcome: { tone: "error", message } };
        }
        if (conversation === stored.current) {
            setTurns((current) => [...current, turn]);
            keep(confirmed ? null : text, turn.text);
        }
        busy.current = false;
        setThinking(false);
        return true;
    };

    const refuse = (id: number) =>
        setTurns((current) => [
            ...current.map((turn) => (turn.id === id && turn.outcome ? { ...turn, outcome: { ...turn.outcome, confirm: undefined } } : turn)),
            { id: newId(), from: "gaston", text: "Rien n'a été modifié." },
        ]);

    const open = useCallback((conversation: StoredConversation | null) => {
        session.current = conversation?.id ?? newSession();
        stored.current = { id: conversation?.id ?? null, queue: Promise.resolve() };
        setTurns((conversation?.messages ?? []).filter((message) => message.role !== "system" && message.content).map((message) => ({ id: newId(), from: message.role === "user" ? "person" : "gaston", text: message.content })));
    }, []);

    return {
        turns,
        thinking,
        conversationId: () => stored.current.id,
        send: (text: string) => ask(text, false),
        confirm: (turn: Turn) => ask(turn.outcome?.confirm ?? "", true),
        refuse,
        open,
    };
};
