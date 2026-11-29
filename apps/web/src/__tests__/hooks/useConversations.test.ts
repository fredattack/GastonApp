import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const service = vi.hoisted(() => ({
    getAll: vi.fn(),
    create: vi.fn(),
    invalidateCache: vi.fn(),
}));

vi.mock("../../services/ConversationService", () => ({
    default: { getInstance: () => service },
}));

// eslint-disable-next-line import/first
import useConversations from "../../hooks/ai/useConversations";

const message = (id: string, role: "user" | "assistant", content: string): Message =>
    ({ id, role, content, timestamp: new Date("2026-11-28T08:00:00Z") }) as Message;

const conversation = (messages: Message[]): Conversation =>
    ({
        id: "c1",
        title: "Pablo",
        messages,
        createdAt: new Date("2026-11-28T08:00:00Z"),
        updatedAt: new Date("2026-11-28T08:00:00Z"),
    }) as Conversation;

describe("conversations de l'assistant", () => {
    beforeEach(() => {
        Object.values(service).forEach((mock) => mock.mockReset());
    });

    it("garde à l'écran une réponse arrivée pendant l'enregistrement de la précédente", async () => {
        service.getAll.mockResolvedValueOnce([conversation([])]);
        const { result } = renderHook(() => useConversations());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        act(() =>
            result.current.updateConversationMessages("c1", () => [
                message("local-1", "user", "Pablo passe à 380 g le matin"),
                message("local-2", "assistant", "Confirmes-tu ?"),
                message("local-3", "user", "Et Marley ?"),
                message("local-4", "assistant", "Le plafond du jour est atteint."),
            ]),
        );
        service.getAll.mockResolvedValueOnce([
            conversation([
                message("11", "user", "Pablo passe à 380 g le matin"),
                message("12", "assistant", "Confirmes-tu ?"),
            ]),
        ]);
        await act(async () => {
            await result.current.refreshConversations();
        });

        expect(result.current.conversations[0].messages.map((item) => item.content)).toEqual([
            "Pablo passe à 380 g le matin",
            "Confirmes-tu ?",
            "Et Marley ?",
            "Le plafond du jour est atteint.",
        ]);
    });

    it("ne remonte pas les bulles déjà affichées quand le serveur rend les mêmes messages", async () => {
        service.getAll.mockResolvedValueOnce([conversation([])]);
        const { result } = renderHook(() => useConversations());
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        act(() =>
            result.current.updateConversationMessages("c1", () => [
                message("local-1", "user", "Bonjour"),
                message("local-2", "assistant", "Bonjour !"),
            ]),
        );

        service.getAll.mockResolvedValueOnce([
            conversation([message("11", "user", "Bonjour"), message("12", "assistant", "Bonjour !")]),
        ]);
        await act(async () => {
            await result.current.refreshConversations();
        });

        expect(result.current.conversations[0].messages.map((item) => item.id)).toEqual(["local-1", "local-2"]);
    });

    it("prend les messages du serveur quand il en connaît davantage", async () => {
        service.getAll.mockResolvedValueOnce([conversation([])]);
        const { result } = renderHook(() => useConversations());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        service.getAll.mockResolvedValueOnce([
            conversation([message("11", "user", "Bonjour"), message("12", "assistant", "Bonjour !")]),
        ]);
        await act(async () => {
            await result.current.refreshConversations();
        });

        expect(result.current.conversations[0].messages.map((item) => item.id)).toEqual(["11", "12"]);
    });
});
