import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const http = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

// eslint-disable-next-line import/first
import VoiceSheet from "../../components/Sheet/VoiceSheet";

const open = () => {
    const handlers = { onClose: vi.fn(), onDone: vi.fn() };
    render(<VoiceSheet {...handlers} />);
    return handlers;
};

const say = (phrase: string) => {
    fireEvent.change(screen.getByTestId("voice-text"), { target: { value: phrase } });
    fireEvent.click(screen.getByTestId("voice-send"));
};

describe("assistant vocal de la feuille", () => {
    beforeEach(() => {
        http.post.mockReset();
    });

    it("sans micro dans le navigateur, invite à écrire la phrase", () => {
        open();

        expect(screen.getByRole("dialog", { name: "Assistant vocal" })).toBeInTheDocument();
        expect(screen.getByTestId("voice-mic")).toBeDisabled();
        expect(screen.getByTestId("voice-unsupported")).toHaveTextContent("Écrivez votre phrase");
    });

    it("ouvert depuis la fiche d'un animal, propose ses phrases et son libellé de retour", async () => {
        http.post.mockResolvedValue({ data: { status: "executed", conversationResponse: "C'est noté." } });
        render(
            <VoiceSheet
                onClose={vi.fn()}
                onDone={vi.fn()}
                examples={["Zorro mange 120 grammes de croquettes le matin"]}
                closeLabel="Voir le menu de Zorro"
            />,
        );

        expect(screen.getByTestId("voice-examples")).toHaveTextContent("Zorro mange 120 grammes de croquettes le matin");
        expect(screen.getByTestId("voice-examples")).not.toHaveTextContent("J'ai nourri les chiens ce matin");
        say("Zorro mange 120 grammes de croquettes le matin");

        expect(await screen.findByTestId("voice-close")).toHaveTextContent("Voir le menu de Zorro");
    });

    it("n'envoie pas une phrase vide", () => {
        open();

        expect(screen.getByTestId("voice-send")).toBeDisabled();
        fireEvent.change(screen.getByTestId("voice-text"), { target: { value: "   " } });
        expect(screen.getByTestId("voice-send")).toBeDisabled();
        expect(http.post).not.toHaveBeenCalled();
    });

    it("un exemple touché remplit la phrase sans l'envoyer", () => {
        open();

        fireEvent.click(screen.getByText("« J'ai nourri les chiens ce matin »"));

        expect(screen.getByTestId("voice-text")).toHaveValue("J'ai nourri les chiens ce matin");
        expect(http.post).not.toHaveBeenCalled();
    });

    it("une demande exécutée est dite, la feuille se relit et la phrase est vidée", async () => {
        http.post.mockResolvedValue({
            data: { status: "executed", conversationResponse: "C'est noté pour les chiens." },
        });
        const { onDone, onClose } = open();

        say("  J'ai nourri les chiens ce matin ");

        const outcome = await screen.findByTestId("voice-outcome");
        expect(http.post).toHaveBeenCalledWith("/ai", {
            prompt: "J'ai nourri les chiens ce matin",
            confirmed: false,
            sessionId: expect.any(String),
        });
        expect(outcome).toHaveAttribute("data-tone", "ok");
        expect(outcome).toHaveTextContent("C'est noté pour les chiens.");
        expect(onDone).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId("voice-text")).toHaveValue("");

        fireEvent.click(screen.getByTestId("voice-close"));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("un changement de menu demande une confirmation avant d'écrire quoi que ce soit", async () => {
        http.post.mockResolvedValue({
            data: {
                status: "needs_confirmation",
                confirmationNeeded: { message: "Marley passera à 250 g de pâtée le soir. On confirme ?" },
            },
        });
        const { onDone } = open();

        say("Marley mange 250 grammes de pâtée le soir");

        const outcome = await screen.findByTestId("voice-outcome");
        expect(outcome).toHaveAttribute("data-tone", "ask");
        expect(outcome).toHaveTextContent("Marley passera à 250 g de pâtée le soir. On confirme ?");
        expect(screen.getByTestId("voice-confirm")).toBeInTheDocument();
        expect(onDone).not.toHaveBeenCalled();
    });

    it("confirmer renvoie la même phrase, confirmée, puis relit la feuille", async () => {
        http.post
            .mockResolvedValueOnce({ data: { status: "needs_confirmation", conversationResponse: "On confirme ?" } })
            .mockResolvedValueOnce({ data: { status: "executed", conversationResponse: "Le menu de Marley est changé." } });
        const { onDone } = open();
        say("Marley mange 250 grammes de pâtée le soir");

        fireEvent.click(await screen.findByTestId("voice-confirm"));

        await waitFor(() => expect(screen.getByTestId("voice-outcome")).toHaveAttribute("data-tone", "ok"));
        expect(http.post).toHaveBeenLastCalledWith("/ai", {
            prompt: "Marley mange 250 grammes de pâtée le soir",
            confirmed: true,
            sessionId: http.post.mock.calls[0][1].sessionId,
        });
        expect(screen.getByTestId("voice-outcome")).toHaveTextContent("Le menu de Marley est changé.");
        expect(onDone).toHaveBeenCalledTimes(1);
    });

    it("refuser la confirmation n'envoie rien de plus", async () => {
        http.post.mockResolvedValue({ data: { status: "needs_confirmation", conversationResponse: "On confirme ?" } });
        const { onDone } = open();
        say("Marley mange 250 grammes de pâtée le soir");

        fireEvent.click(await screen.findByTestId("voice-cancel"));

        expect(screen.queryByTestId("voice-outcome")).not.toBeInTheDocument();
        expect(http.post).toHaveBeenCalledTimes(1);
        expect(onDone).not.toHaveBeenCalled();
    });

    it("une demande de précision est posée sans bouton de confirmation", async () => {
        http.post.mockResolvedValue({
            data: { status: "needs_clarification", conversationResponse: "Pour quel animal ?" },
        });
        open();

        say("Il mange 40 grammes");

        const outcome = await screen.findByTestId("voice-outcome");
        expect(outcome).toHaveAttribute("data-tone", "ask");
        expect(outcome).toHaveTextContent("Pour quel animal ?");
        expect(screen.queryByTestId("voice-confirm")).not.toBeInTheDocument();
        expect(screen.getByTestId("voice-text")).toHaveValue("Il mange 40 grammes");
    });

    it("une demande non comprise est une erreur annoncée, sans relire la feuille", async () => {
        http.post.mockResolvedValue({ data: { status: "failed" } });
        const { onDone } = open();

        say("Blabla");

        const outcome = await screen.findByRole("alert");
        expect(outcome).toHaveAttribute("data-tone", "error");
        expect(outcome).toHaveTextContent("Je n'ai pas compris. Essayez autrement.");
        expect(onDone).not.toHaveBeenCalled();
    });

    it("sans réseau, le dit et garde la phrase pour réessayer", async () => {
        http.post.mockRejectedValue(new Error("Network Error"));
        const { onDone } = open();

        say("J'ai nourri Marley ce soir");

        const outcome = await screen.findByRole("alert");
        expect(outcome).toHaveTextContent("L'assistant n'a pas pu répondre. Vérifiez le réseau et réessayez.");
        expect(screen.getByTestId("voice-text")).toHaveValue("J'ai nourri Marley ce soir");
        expect(screen.getByTestId("voice-send")).not.toBeDisabled();
        expect(onDone).not.toHaveBeenCalled();
    });

    it("un refus du serveur est dit avec ses mots", async () => {
        http.post.mockRejectedValue({ response: { status: 422, data: { message: "La phrase est trop longue." } } });
        open();

        say("J'ai nourri Marley ce soir");

        expect(await screen.findByRole("alert")).toHaveTextContent("La phrase est trop longue.");
    });
    describe("rien n'est coché : jamais « C'est noté »", () => {
        const optimistic = "C'est noté, j'ai marqué que les chiens ont été nourris ce matin";

        const expectNothingNoted = async (onDone: ReturnType<typeof vi.fn>) => {
            const outcome = await screen.findByTestId("voice-outcome");
            expect(outcome).not.toHaveAttribute("data-tone", "ok");
            expect(outcome).not.toHaveTextContent(/c'est noté/i);
            expect(outcome).not.toHaveTextContent("ont été nourris");
            expect(outcome).toHaveTextContent("Rien n'a été noté.");
            expect(screen.queryByTestId("voice-close")).not.toBeInTheDocument();
            expect(onDone).not.toHaveBeenCalled();
            expect(screen.getByTestId("voice-text")).toHaveValue("J'ai nourri les chiens ce matin");
            return outcome;
        };

        it("un échec rendu par le serveur dit ce qui n'a pas été fait et quoi dire à la place", async () => {
            http.post.mockRejectedValue({
                response: {
                    status: 422,
                    data: {
                        status: "failed",
                        conversationResponse: optimistic,
                        message: "Rien n'a été noté. Zorro n'a pas de repas du matin prévu. Pour cocher un repas, dis le nom de l'animal et le repas, par exemple « J'ai nourri Marley ce matin ».",
                    },
                },
            });
            const { onDone } = open();

            say("J'ai nourri les chiens ce matin");

            const outcome = await expectNothingNoted(onDone);
            expect(outcome).toHaveAttribute("data-tone", "error");
            expect(outcome).toHaveTextContent("« J'ai nourri Marley ce matin »");
        });

        it("un échec d'une ancienne API, avec la phrase optimiste du modèle, ne la montre pas", async () => {
            http.post.mockRejectedValue({
                response: {
                    status: 422,
                    data: {
                        status: "failed",
                        conversationResponse: optimistic,
                        message: "L'action a échoué : Impossible de trouver le régime alimentaire correspondant.",
                    },
                },
            });
            const { onDone } = open();

            say("J'ai nourri les chiens ce matin");

            await expectNothingNoted(onDone);
        });

        it.each([
            ["failed", { status: "failed", conversationResponse: optimistic }],
            ["error", { status: "error", conversationResponse: optimistic }],
            ["low_confidence", { status: "low_confidence", conversationResponse: optimistic }],
            ["needs_clarification", { status: "needs_clarification", conversationResponse: optimistic }],
        ])("statut %s avec la phrase optimiste du modèle : « Rien n'a été noté »", async (_status, data) => {
            http.post.mockResolvedValue({ data });
            const { onDone } = open();

            say("J'ai nourri les chiens ce matin");

            await expectNothingNoted(onDone);
        });

        it("une précision demandée garde sa question, sans dire que c'est fait", async () => {
            http.post.mockResolvedValue({
                data: { status: "needs_clarification", conversationResponse: optimistic, message: "Quels chiens as-tu nourris ?" },
            });
            const { onDone } = open();

            say("J'ai nourri les chiens ce matin");

            const outcome = await expectNothingNoted(onDone);
            expect(outcome).toHaveTextContent("Quels chiens as-tu nourris ?");
        });

        it("une confirmation attendue ne dit pas que c'est fait", async () => {
            http.post.mockResolvedValue({
                data: { status: "needs_confirmation", conversationResponse: "C'est noté ! J'ai mis à jour le régime de Marley." },
            });
            const { onDone } = open();

            say("J'ai nourri les chiens ce matin");

            const outcome = await screen.findByTestId("voice-outcome");
            expect(outcome).toHaveAttribute("data-tone", "ask");
            expect(outcome).not.toHaveTextContent(/c'est noté/i);
            expect(outcome).not.toHaveTextContent("J'ai mis à jour");
            expect(screen.getByTestId("voice-confirm")).toBeInTheDocument();
            expect(onDone).not.toHaveBeenCalled();
        });
    });
    describe("micro refusé", () => {
        class Refused {
            onerror: ((event: { error: string }) => void) | null = null;

            onend: (() => void) | null = null;

            start() {
                this.onerror?.({ error: "not-allowed" });
                this.onend?.();
            }

            stop() {}
        }

        beforeEach(() => {
            (window as any).SpeechRecognition = Refused;
        });

        afterEach(() => {
            delete (window as any).SpeechRecognition;
        });

        it("dit quoi faire et remet le bouton au repos", async () => {
            open();

            fireEvent.click(screen.getByTestId("voice-mic"));

            expect(await screen.findByTestId("voice-unsupported")).toHaveTextContent("Le micro est refusé");
            expect(screen.getByTestId("voice-unsupported")).toHaveTextContent("écrivez votre phrase");
            expect(screen.getByTestId("voice-mic")).toHaveAttribute("data-phase", "idle");
            expect(screen.getByTestId("voice-mic")).toHaveAccessibleName("Parler");
            expect(screen.getByTestId("voice-mic")).not.toBeDisabled();
            expect(http.post).not.toHaveBeenCalled();
        });
    });
});
