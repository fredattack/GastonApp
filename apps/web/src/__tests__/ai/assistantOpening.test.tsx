import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import type { AssistantOpening } from "@gastonapp/shared/types/assistant";
import { openingPlanIn } from "@gastonapp/shared/utils/assistant";
import MessageBubble from "../../pages/AIAssistant/components/MessageBubble";
import CommandBarAIResponse from "../../components/AI/CommandBar/CommandBarAIResponse";
import { OpenAiService } from "../../services/OpenAIService";

vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: { post: vi.fn(), put: vi.fn(), get: vi.fn() } }));

const FRED = "il me reste 40 g de dur et 910 g de mou, les boudins de dur font 800 g, le boudin de mou fait 1 kg, qu'est-ce que je dois sortir pour nourrir tout le monde aujourd'hui";

const opening = (saved: boolean): AssistantOpening => ({
    scope: "day",
    scopeLabel: "la journée",
    after: "la journée",
    unresolved: [],
    saved,
    foods: [
        {
            key: "patee",
            food_type: "Pâtée",
            kind: "mou",
            unit: "g",
            need: 2150,
            opened: 910,
            packages: { label: "boudin", sizes: [1000] },
            plan: { need: 2150, opened: 910, missing: 1240, containers: [{ size: 1000, count: 2 }], count: 2, total: 2000, leftover: 760 },
            take: "Sortir 2 boudins de 1 kg",
        },
        {
            key: "croquettes",
            food_type: "Croquettes",
            kind: "dur",
            unit: "g",
            need: 1450,
            opened: 40,
            packages: { label: "boudin", sizes: [800] },
            plan: { need: 1450, opened: 40, missing: 1410, containers: [{ size: 800, count: 2 }], count: 2, total: 1600, leftover: 190 },
            take: "Sortir 2 boudins de 800 g",
        },
    ],
});

const SENTENCE = "Pour la journée, sors 2 boudins de 1 kg de pâtée et 2 boudins de 800 g de croquettes.";

const toConfirm = {
    status: "needs_confirmation",
    requestType: "prepareMeals",
    description: "",
    confidenceScore: 95,
    conversationResponse: `${SENTENCE} Je garde pour la prochaine fois : … Confirmes-tu ?`,
    result: [],
    confirmationNeeded: { message: "…", openingPlan: opening(false) },
} as unknown as AIResponse;

const executed = {
    status: "executed",
    requestType: "prepareMeals",
    description: "",
    confidenceScore: 95,
    conversationResponse: SENTENCE,
    result: { openingPlan: opening(true), summary: SENTENCE },
} as unknown as AIResponse;

const message = (aiResponse: AIResponse): Message =>
    ({
        id: "m1",
        role: "assistant",
        content: aiResponse.conversationResponse ?? "",
        timestamp: new Date(),
        metadata: { isStreaming: false, aiResponse, prompt: FRED, sessionId: "salon" },
    }) as unknown as Message;

const cell = (testId: string) => screen.getByTestId(testId).textContent;

describe("l'assistant dit quoi sortir (HDD-189)", () => {
    it("trouve le tableau dans une confirmation, une réponse exécutée ou plusieurs actions", () => {
        expect(openingPlanIn(toConfirm)?.foods).toHaveLength(2);
        expect(openingPlanIn(executed)?.saved).toBe(true);
        expect(openingPlanIn({ result: { executed: [{ result: { openingPlan: opening(false) } }] } })?.foods).toHaveLength(2);
        expect(openingPlanIn({ result: { pets: ["Pablo"] } })).toBeNull();
    });

    it("page Assistant : le tableau par aliment est là dès la réponse, avant de confirmer", () => {
        render(<MessageBubble message={message(toConfirm)} />);

        expect(cell("assistant-opening-need-croquettes")).toBe("1450 g");
        expect(cell("assistant-opening-opened-croquettes")).toBe("40 g");
        expect(cell("assistant-opening-take-croquettes")).toBe("2 boudins de 800 g");
        expect(cell("assistant-opening-rest-croquettes")).toBe("190 g");
        expect(cell("assistant-opening-take-patee")).toBe("2 boudins de 1 kg");
        expect(cell("assistant-opening-rest-patee")).toBe("760 g");
        expect(screen.getByTestId("assistant-opening-croquettes").textContent).toContain("Croquettes (dur)");
        expect(screen.getByTestId("assistant-opening-croquettes").textContent).toContain("Reste ce soir");
        expect(screen.getByTestId("ai-confirm")).toBeInTheDocument();
        expect(screen.queryByTestId("assistant-opening-saved")).not.toBeInTheDocument();
    });

    it("page Assistant : après « Confirmer », le tableau dit que tailles et restes sont gardés", async () => {
        const send = vi.spyOn(OpenAiService.getInstance(), "sendPromptApi").mockResolvedValueOnce(executed);
        render(<MessageBubble message={message(toConfirm)} />);

        fireEvent.click(screen.getByTestId("ai-confirm"));

        expect(await screen.findByTestId("assistant-opening-saved")).toBeInTheDocument();
        expect(send).toHaveBeenCalledWith(FRED, { confirmed: true, sessionId: "salon" });
        expect(screen.getByTestId("ai-outcome").textContent).toBe(SENTENCE);
        send.mockRestore();
    });

    it("barre de commande : le tableau dans la confirmation et dans la réponse exécutée", () => {
        const handlers = { onConfirm: vi.fn(), onRetry: vi.fn(), onClarify: vi.fn(), onContinueInChat: vi.fn(), onNavigate: vi.fn() };
        const { unmount } = render(<CommandBarAIResponse response={toConfirm} {...handlers} />);
        expect(cell("assistant-opening-take-croquettes")).toBe("2 boudins de 800 g");
        unmount();

        render(<CommandBarAIResponse response={executed} {...handlers} />);
        expect(cell("assistant-opening-take-patee")).toBe("2 boudins de 1 kg");
        expect(screen.getByTestId("assistant-opening-saved")).toBeInTheDocument();
    });

    it("sans conditionnement : les grammes à prendre, pas de reste annoncé", () => {
        const grams = opening(false);
        grams.foods[1] = { ...grams.foods[1], packages: null, take: "1410 g à prendre", plan: { ...grams.foods[1].plan!, containers: [], count: 0, total: 0, leftover: 0 } };
        render(<MessageBubble message={message({ ...executed, result: { openingPlan: grams } } as unknown as AIResponse)} />);

        expect(cell("assistant-opening-take-croquettes")).toBe("1410 g à prendre");
        expect(screen.queryByTestId("assistant-opening-rest-croquettes")).not.toBeInTheDocument();
    });
});
