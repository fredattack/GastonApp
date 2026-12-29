import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import type { LeftoverProposal, LeftoverReminder, SheetLine } from "@gastonapp/shared/types/sheet";
import MessageBubble from "../../pages/AIAssistant/components/MessageBubble";
import CommandBarAIResponse from "../../components/AI/CommandBar/CommandBarAIResponse";
import AssistantReminder from "../../components/AI/AssistantReminder";
import SheetRow from "../../components/Sheet/SheetRow";
import { OpenAiService } from "../../services/OpenAIService";
import { makeLine } from "./fixtures";

const http = vi.hoisted(() => ({ post: vi.fn(), put: vi.fn(), get: vi.fn() }));

vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

const today = new Date();
const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

const PROPOSAL: LeftoverProposal = {
    feeding_log_ids: [11, 12],
    pet_names: ["Pablo", "Lewis"],
    meal_slot: "morning",
    suggested_at: `${day}T23:40:00+01:00`,
    message: "Pablo et Lewis n'ont pas tout fini. Je vous rappelle à 23:40 de donner le reste ?",
    reminder: null,
};

const REMINDER: LeftoverReminder = {
    id: 7,
    at: `${day}T15:00:00+01:00`,
    title: "Donner le reste de la portion à Pablo et Lewis",
    pet_names: ["Pablo", "Lewis"],
    is_done: false,
};

const executed = (result: Record<string, unknown> | null): AIResponse =>
    ({
        status: "executed",
        requestType: "batchMarkFeeding",
        description: "",
        confidenceScore: 95,
        conversationResponse: "Je coche le repas du matin pour tous les animaux. Pablo et Lewis n'ont pas tout fini.",
        result,
    }) as AIResponse;

const assistantMessage = (aiResponse: AIResponse): Message =>
    ({
        id: "m1",
        role: "assistant",
        content: aiResponse.conversationResponse ?? "",
        timestamp: new Date(),
        metadata: { isStreaming: false, aiResponse, prompt: "Tous ont mangé sauf Pablo et Lewis" },
    }) as unknown as Message;

const lineWith = (pets: { unfinished: boolean; reminder_id?: number | null }[]): SheetLine => {
    const line = makeLine({ pets: [1, 2], label: "Pablo & Lewis", slots: ["morning"], grams: 800, food: "Croquettes" });
    const meal = line.meals[0];
    meal.done = 2;
    meal.check = { by: "Fred", at: `${day}T09:04:00+01:00` };
    meal.pets = pets.map((pet, index) => ({
        pet_id: index + 1,
        name: index === 0 ? "Pablo" : "Lewis",
        schedule_id: meal.schedule_ids[index],
        done: true,
        unfinished: pet.unfinished,
        log_id: 11 + index,
        reminder_id: pet.reminder_id ?? null,
    }));
    return line;
};

const renderRow = (line: SheetLine, leftover: { reminder: LeftoverReminder | null; proposal: LeftoverProposal | null } | null, onLeftoverSaved = vi.fn()) =>
    render(
        <ul>
            <SheetRow
                line={line}
                slot="morning"
                showChecks
                pending={new Set()}
                onQuantity={vi.fn()}
                onEdit={vi.fn()}
                onToggle={vi.fn()}
                leftover={leftover}
                onLeftoverSaved={onLeftoverSaved}
            />
        </ul>,
    );

describe("repas pas fini : la proposition de rappel sur chaque chemin", () => {
    beforeEach(() => {
        http.post.mockReset();
        http.put.mockReset();
    });

    it("page Assistant : la phrase de groupe avec exceptions affiche la proposition, et l'accepter ajoute le rappel", async () => {
        http.post.mockResolvedValueOnce({ data: { reminder: { ...REMINDER, at: PROPOSAL.suggested_at } } });
        render(<MessageBubble message={assistantMessage(executed({ executed: [{ result: { leftoverReminder: PROPOSAL } }] }))} />);

        expect(screen.getByTestId("leftover-message")).toHaveTextContent("Je vous rappelle à 23:40");
        fireEvent.click(screen.getByTestId("leftover-accept"));

        expect(await screen.findByTestId("leftover-saved")).toHaveTextContent("Rappel à 23:40");
        expect(http.post).toHaveBeenCalledWith("/feeding/leftover-reminders", {
            feeding_log_ids: [11, 12],
            remind_at: PROPOSAL.suggested_at,
        });
    });

    it("page Assistant : sans exception, aucune proposition", () => {
        render(<MessageBubble message={assistantMessage(executed({ pets: ["Pablo"] }))} />);
        expect(screen.queryByTestId("leftover-proposal")).not.toBeInTheDocument();
    });

    it("page Assistant : une demande confirmée qui note un pas fini propose aussi le rappel", async () => {
        const send = vi
            .spyOn(OpenAiService.getInstance(), "sendPromptApi")
            .mockResolvedValueOnce(executed({ leftoverReminder: PROPOSAL }));
        render(
            <MessageBubble
                message={assistantMessage({ ...executed(null), status: "needs_confirmation" } as AIResponse)}
            />,
        );
        expect(screen.queryByTestId("leftover-proposal")).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId("ai-confirm"));

        expect(await screen.findByTestId("leftover-proposal")).toBeInTheDocument();
        send.mockRestore();
    });

    it("barre de commande : la réponse exécutée affiche la proposition", () => {
        render(
            <CommandBarAIResponse
                response={executed({ leftoverReminder: PROPOSAL })}
                onConfirm={vi.fn()}
                onRetry={vi.fn()}
                onClarify={vi.fn()}
                onContinueInChat={vi.fn()}
                onNavigate={vi.fn()}
            />,
        );
        expect(screen.getByTestId("leftover-proposal")).toBeInTheDocument();
    });

    it("une proposition d'un jour passé, relue dans une ancienne conversation, n'est plus proposée", () => {
        const { container } = render(
            <AssistantReminder result={{ leftoverReminder: { ...PROPOSAL, suggested_at: "2020-01-01T12:00:00+01:00" } }} />,
        );
        expect(container).toBeEmptyDOMElement();
    });
});

describe("page des repas : un animal qui n'a pas tout mangé se voit d'un coup d'œil", () => {
    beforeEach(() => {
        http.post.mockReset();
    });

    it("la ligne est marquée, la case dit « pas fini », et le geste crée le rappel", async () => {
        http.post.mockResolvedValueOnce({ data: { reminder: { ...REMINDER, at: PROPOSAL.suggested_at } } });
        const onSaved = vi.fn();
        renderRow(lineWith([{ unfinished: true }, { unfinished: true }]), { reminder: null, proposal: PROPOSAL }, onSaved);

        const row = screen.getByTestId(/^line-1-2/);
        expect(row).toHaveAttribute("data-unfinished", "true");
        expect(within(row).getByTestId("line-unfinished")).toHaveTextContent("Pablo, Lewis : pas fini");
        expect(within(row).getByTestId("line-check-unfinished")).toBeInTheDocument();
        expect(within(row).getByTestId("line-check")).toHaveAccessibleName(/Pablo, Lewis pas fini/);

        fireEvent.click(within(row).getByTestId("line-leftover-create"));
        expect(within(row).getByTestId("leftover-message")).toHaveTextContent("Je vous rappelle à 23:40");
        fireEvent.click(within(row).getByTestId("leftover-accept"));

        expect(await within(row).findByTestId("leftover-saved")).toBeInTheDocument();
        expect(http.post).toHaveBeenCalledWith("/feeding/leftover-reminders", {
            feeding_log_ids: [11, 12],
            remind_at: PROPOSAL.suggested_at,
        });
        expect(onSaved).toHaveBeenCalled();
    });

    it("avec un rappel, la ligne dit son heure et ne propose plus rien", () => {
        renderRow(lineWith([{ unfinished: true, reminder_id: 7 }, { unfinished: false }]), { reminder: REMINDER, proposal: null });

        expect(screen.getByTestId("line-leftover-reminder")).toHaveTextContent("Rappel à 15:00 pour le reste");
        expect(screen.queryByTestId("line-leftover-create")).not.toBeInTheDocument();
    });

    it("un reste donné est dit sur la ligne", () => {
        renderRow(lineWith([{ unfinished: true, reminder_id: 7 }, { unfinished: false }]), {
            reminder: { ...REMINDER, is_done: true },
            proposal: null,
        });
        expect(screen.getByTestId("line-leftover-reminder")).toHaveTextContent("Reste donné");
    });

    it("refuser referme la proposition sans rien écrire", () => {
        renderRow(lineWith([{ unfinished: true }, { unfinished: false }]), { reminder: null, proposal: PROPOSAL });
        fireEvent.click(screen.getByTestId("line-leftover-create"));
        fireEvent.click(screen.getByTestId("leftover-refuse"));

        expect(screen.getByTestId("line-leftover-create")).toBeInTheDocument();
        expect(http.post).not.toHaveBeenCalled();
    });

    it("tous ont mangé : ni marque ni geste", () => {
        renderRow(lineWith([{ unfinished: false }, { unfinished: false }]), null);

        expect(screen.getByTestId(/^line-1-2/)).not.toHaveAttribute("data-unfinished");
        expect(screen.queryByTestId("line-unfinished")).not.toBeInTheDocument();
        expect(screen.queryByTestId("line-leftover-create")).not.toBeInTheDocument();
    });
});
