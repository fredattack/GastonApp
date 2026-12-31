import type { AxiosInstance } from "axios";
import type { AssistantReply, StoredConversation, StoredMessage } from "../types/assistant";

type NewMessage = Pick<StoredMessage, "role" | "content" | "metadata">;

/** Un modèle de langage peut mettre bien plus longtemps à répondre que le reste de l'API. */
const ANSWER_TIMEOUT_MS = 60_000;

export const createAssistantService = (http: AxiosInstance) => ({
    /** Rend la réponse de l'assistant, refus compris ; ne lève une erreur que s'il n'y en a pas eu. */
    async ask(prompt: string, options: { confirmed?: boolean; sessionId?: string; review?: boolean } = {}): Promise<AssistantReply> {
        try {
            return (await http.post<AssistantReply>("/ai", { prompt, confirmed: options.confirmed ?? false, ...(options.review ? { review: true } : {}), ...(options.sessionId ? { sessionId: options.sessionId } : {}) }, { timeout: ANSWER_TIMEOUT_MS })).data;
        } catch (error) {
            const data = (error as { response?: { data?: Partial<AssistantReply> } })?.response?.data;
            if (data?.status && data.status !== "executed") return data as AssistantReply;
            throw error;
        }
    },
    async conversations(): Promise<StoredConversation[]> {
        return (await http.get<StoredConversation[]>("/conversations")).data;
    },
    async start(title: string, messages: NewMessage[]): Promise<string> {
        return (await http.post<{ id: string }>("/conversations", { title, messages })).data.id;
    },
    async add(conversationId: string, message: NewMessage): Promise<void> {
        await http.post(`/conversations/${conversationId}/messages`, message);
    },
    async remove(conversationId: string): Promise<void> {
        await http.delete(`/conversations/${conversationId}`);
    },
});
