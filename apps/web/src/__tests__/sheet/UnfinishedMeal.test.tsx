import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const http = vi.hoisted(() => ({ post: vi.fn(), put: vi.fn() }));

vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

// eslint-disable-next-line import/first
import MealEndForm from "../../components/Sheet/MealEndForm";
// eslint-disable-next-line import/first
import LeftoverReminders from "../../components/Sheet/LeftoverReminders";
// eslint-disable-next-line import/first
import VoiceSheet from "../../components/Sheet/VoiceSheet";
// eslint-disable-next-line import/first
import { atClock, clockOf, proposalIn } from "../../services/LeftoverService";

const PROPOSAL = {
    feeding_log_ids: [11, 12],
    pet_names: ["Pablo", "Lewis"],
    meal_slot: "morning",
    suggested_at: "2026-12-04T12:10:00+01:00",
    message: "Pablo et Lewis n'ont pas tout fini. Je vous rappelle à 12:10 de donner le reste ?",
    reminder: null,
};

const REMINDER = {
    id: 7,
    at: "2026-12-04T12:10:00+01:00",
    title: "Donner le reste de la portion à Pablo et Lewis",
    pet_names: ["Pablo", "Lewis"],
    is_done: false,
};

const PETS = [
    { schedule_id: 1, name: "Pepper", unfinished: false },
    { schedule_id: 2, name: "Pablo", unfinished: false },
    { schedule_id: 3, name: "Lewis", unfinished: false },
];

const openForm = () => {
    const handlers = { onClose: vi.fn(), onSaved: vi.fn() };
    render(<MealEndForm mealLabel="Matin" pets={PETS} {...handlers} />);
    return handlers;
};

describe("repas pas fini", () => {
    beforeEach(() => {
        http.post.mockReset();
        http.put.mockReset();
    });

    it("le formulaire note les autres « mangé » et les animaux touchés « pas fini »", async () => {
        http.post.mockResolvedValueOnce({ data: { proposal: PROPOSAL } });
        const { onSaved } = openForm();

        expect(screen.getByRole("dialog", { name: "Fin du repas du matin" })).toBeInTheDocument();
        expect(screen.getByTestId("meal-end-save")).toHaveTextContent("Tous ont mangé");
        fireEvent.click(screen.getByTestId("meal-end-pet-Pablo"));
        fireEvent.click(screen.getByTestId("meal-end-pet-Lewis"));
        expect(screen.getByTestId("meal-end-pet-Pablo")).toHaveAttribute("data-state", "unfinished");
        expect(screen.getByTestId("meal-end-save")).toHaveTextContent("1 mangé, 2 pas finis");
        fireEvent.click(screen.getByTestId("meal-end-save"));

        expect(await screen.findByTestId("meal-end-done")).toHaveTextContent("sauf Pablo et Lewis : pas fini");
        expect(http.post).toHaveBeenCalledWith("/feeding/mark-unfinished", {
            schedule_ids: [2, 3],
            eaten_schedule_ids: [1, 2, 3],
        });
        expect(onSaved).toHaveBeenCalled();
        expect(screen.getByTestId("leftover-message")).toHaveTextContent("Je vous rappelle à 12:10");
        expect(screen.getByTestId("leftover-time")).toHaveValue("12:10");
    });

    it("accepter ajoute le rappel à l'heure proposée", async () => {
        http.post
            .mockResolvedValueOnce({ data: { proposal: PROPOSAL } })
            .mockResolvedValueOnce({ data: { reminder: REMINDER } });
        openForm();
        fireEvent.click(screen.getByTestId("meal-end-pet-Pablo"));
        fireEvent.click(screen.getByTestId("meal-end-save"));
        fireEvent.click(await screen.findByTestId("leftover-accept"));

        expect(await screen.findByTestId("leftover-saved")).toHaveTextContent(
            "Rappel à 12:10 : donner le reste de la portion à Pablo et Lewis. Il est sur l'écran des repas et dans l'agenda.",
        );
        expect(http.post).toHaveBeenLastCalledWith("/feeding/leftover-reminders", {
            feeding_log_ids: [11, 12],
            remind_at: "2026-12-04T12:10:00+01:00",
        });
    });

    it("changer l'heure envoie l'heure choisie, le même jour", async () => {
        http.post
            .mockResolvedValueOnce({ data: { proposal: PROPOSAL } })
            .mockResolvedValueOnce({ data: { reminder: { ...REMINDER, at: "2026-12-04T15:30:00+01:00" } } });
        openForm();
        fireEvent.click(screen.getByTestId("meal-end-pet-Pablo"));
        fireEvent.click(screen.getByTestId("meal-end-save"));
        fireEvent.change(await screen.findByTestId("leftover-time"), { target: { value: "15:30" } });
        fireEvent.click(screen.getByTestId("leftover-accept"));

        expect(await screen.findByTestId("leftover-saved")).toHaveTextContent("Rappel à 15:30");
        expect(http.post).toHaveBeenLastCalledWith("/feeding/leftover-reminders", {
            feeding_log_ids: [11, 12],
            remind_at: "2026-12-04T15:30:00+01:00",
        });
    });

    it("refuser n'ajoute aucun rappel", async () => {
        http.post.mockResolvedValueOnce({ data: { proposal: PROPOSAL } });
        openForm();
        fireEvent.click(screen.getByTestId("meal-end-pet-Pablo"));
        fireEvent.click(screen.getByTestId("meal-end-save"));
        fireEvent.click(await screen.findByTestId("leftover-refuse"));

        expect(screen.getByTestId("leftover-refused")).toHaveTextContent("Pas de rappel");
        expect(http.post).toHaveBeenCalledTimes(1);
    });

    it("tous ont mangé : pas de proposition", async () => {
        http.post.mockResolvedValueOnce({ data: { proposal: null } });
        openForm();
        fireEvent.click(screen.getByTestId("meal-end-save"));

        expect(await screen.findByTestId("meal-end-done")).toHaveTextContent("tous ont mangé");
        expect(screen.queryByTestId("leftover-proposal")).not.toBeInTheDocument();
    });

    it("un rappel refusé par le serveur dit pourquoi et laisse réessayer", async () => {
        http.post
            .mockResolvedValueOnce({ data: { proposal: PROPOSAL } })
            .mockRejectedValueOnce({ response: { status: 422, data: { message: "L'heure du rappel est déjà passée." } } });
        openForm();
        fireEvent.click(screen.getByTestId("meal-end-pet-Pablo"));
        fireEvent.click(screen.getByTestId("meal-end-save"));
        fireEvent.click(await screen.findByTestId("leftover-accept"));

        expect(await screen.findByTestId("leftover-error")).toBeInTheDocument();
        expect(screen.getByTestId("leftover-accept")).toBeEnabled();
    });

    it("le bandeau des rappels du jour se coche « donné »", async () => {
        http.put.mockResolvedValueOnce({ data: { reminder: { ...REMINDER, is_done: true } } });
        const onChange = vi.fn();
        render(<LeftoverReminders reminders={[REMINDER, { ...REMINDER, id: 8, is_done: true }]} onChange={onChange} />);

        expect(screen.getByTestId("leftover-reminders")).toHaveTextContent("12:10 · Donner le reste de la portion à Pablo et Lewis");
        expect(screen.queryByTestId("leftover-reminder-8")).not.toBeInTheDocument();
        fireEvent.click(screen.getByTestId("leftover-given"));

        await waitFor(() => expect(onChange).toHaveBeenCalled());
        expect(http.put).toHaveBeenCalledWith("/feeding/leftover-reminders/7", { is_done: true });
    });

    it("à la voix, la phrase de groupe avec exceptions affiche la proposition de rappel", async () => {
        http.post.mockResolvedValueOnce({
            data: {
                status: "executed",
                conversationResponse: "Je coche le repas du matin pour tous. Pablo et Lewis n'ont pas tout fini.",
                result: { marked: 4, unfinished: ["Pablo", "Lewis"], leftoverReminder: PROPOSAL },
            },
        });
        render(<VoiceSheet onClose={vi.fn()} onDone={vi.fn()} />);
        fireEvent.change(screen.getByTestId("voice-text"), {
            target: { value: "Tous les animaux ont mangé, sauf Pablo qui n'a pas tout terminé, et Lewis qui n'a pas tout terminé." },
        });
        fireEvent.click(screen.getByTestId("voice-send"));

        expect(await screen.findByTestId("leftover-proposal")).toHaveTextContent("Je vous rappelle à 12:10");
        expect(screen.getByTestId("voice-outcome")).toHaveAttribute("data-tone", "ok");
    });

    it("lit l'heure et la proposition sans dépendre du fuseau du navigateur", () => {
        expect(clockOf("2026-12-04T12:10:00+01:00")).toBe("12:10");
        expect(atClock("2026-12-04T12:10:00+01:00", "09:05")).toBe("2026-12-04T09:05:00+01:00");
        expect(proposalIn({ executed: [{ result: { pets: [] } }, { result: { leftoverReminder: PROPOSAL } }] })).toEqual(PROPOSAL);
        expect(proposalIn({ marked: 2 })).toBeNull();
    });
});
