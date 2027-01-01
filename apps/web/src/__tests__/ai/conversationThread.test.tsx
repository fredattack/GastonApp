import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const http = vi.hoisted(() => ({ post: vi.fn(), defaults: { baseURL: "" } }));
vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

const store = vi.hoisted(() => ({ conversation: null as Conversation | null }));
vi.mock("../../services/ConversationService", () => ({
    default: {
        getInstance: () => ({
            addMessage: async (_id: string, message: Message) => {
                store.conversation?.messages.push(message);
            },
        }),
    },
}));
vi.mock("../../hooks/ai/useConversations", () => ({
    default: () => ({
        conversations: [],
        activeConversation: store.conversation,
        activeConversationId: store.conversation?.id ?? null,
        createConversation: async () => {
            store.conversation = { id: "conv-1", title: "", messages: [] } as unknown as Conversation;
            return store.conversation;
        },
        loadConversation: vi.fn(),
        updateConversationMessages: vi.fn(),
        refreshConversations: async () => {},
    }),
}));

/* eslint-disable import/first */
import { AIAssistantProvider, useAIAssistant } from "../../contexts/AIAssistantContext";
import { AIBridgeProvider, useAIBridge } from "../../contexts/AIBridgeContext";

const question = { status: "needs_clarification", conversationResponse: "Veux-tu que je l'ajoute ?" } as AIResponse;

const Page = ({ from }: { from?: string }) => {
    const { sendMessage } = useAIAssistant();
    const { inject } = useAIBridge();
    useEffect(() => {
        if (from) {
            inject({ type: "redirect", payload: { query: "Rex a eu son Milbemax", aiResponse: question, sessionId: from } });
        }
    }, [from, inject]);
    return <button type="button" onClick={() => sendMessage("oui")}>oui</button>;
};

const open = (from?: string) => (
    <AIBridgeProvider>
        <AIAssistantProvider>
            <Page from={from} />
        </AIAssistantProvider>
    </AIBridgeProvider>
);

describe("page Assistant : le fil de la conversation", () => {
    beforeEach(() => {
        store.conversation = null;
        http.post.mockReset().mockResolvedValue({ data: question });
    });

    it("« oui » part avec la conversation où la question a été posée", async () => {
        render(open());

        fireEvent.click(screen.getByText("oui"));

        await waitFor(() => expect(http.post).toHaveBeenCalledWith("/ai", { prompt: "oui", sessionId: "conv-1" }));
    });

    it("une question posée dans la barre de commande garde son fil une fois la page ouverte", async () => {
        const { rerender } = render(open("barre"));
        await waitFor(() => expect(store.conversation?.messages).toHaveLength(2));
        await act(async () => rerender(open("barre")));

        fireEvent.click(screen.getByText("oui"));

        await waitFor(() => expect(http.post).toHaveBeenCalledWith("/ai", { prompt: "oui", sessionId: "barre" }));
    });
});
