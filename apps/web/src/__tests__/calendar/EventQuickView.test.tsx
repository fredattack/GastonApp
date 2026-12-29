import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EventQuickView from "../../components/Calendar/EventQuickView";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));
vi.mock("../../providers/ToastProvider", () => ({ useToast: () => ({ addToast: vi.fn() }) }));
vi.mock("../../contexts/PetsContext", () => ({ usePets: () => ({ pets: [{ id: 1, name: "Rex" }] }) }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const occurrence = {
    id: null, master_id: 7, title: "Brossage", type: "appointment", petId: [1], pets: [], notes: "", is_done: false, is_full_day: false, is_recurring: true,
    start_date: "2027-01-06T18:00:00+01:00", end_date: "", series_start: "2026-12-30T18:00:00+01:00",
    recurrence: { frequency_type: "weekly", frequency: 1, days: [], end_date: "", occurrences: 0 },
};
const show = () => render(<EventQuickView event={occurrence as never} isOpen onClose={vi.fn()} onUpdate={vi.fn()} />);

describe("une date d'une série, dans le calendrier du site", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.values(http).forEach((call) => call.mockResolvedValue({ data: {} }));
        vi.stubGlobal("confirm", () => true);
    });

    it("se supprime seule, ou avec toute la série", async () => {
        const { unmount } = show();
        fireEvent.click(screen.getByText("event.delete"));
        fireEvent.click(screen.getByText("Cet événement uniquement"));
        await waitFor(() => expect(http.delete).toHaveBeenCalledWith("/events/7", { params: { scope: "single", occurrence_date: "2027-01-06" } }));
        unmount();

        show();
        fireEvent.click(screen.getByText("event.delete"));
        fireEvent.click(screen.getByText("Tous les événements de la série"));
        await waitFor(() => expect(http.delete).toHaveBeenLastCalledWith("/events/7", { params: { scope: "series" } }));
    });

    it("se modifie seule, sans créer de doublon", async () => {
        show();
        fireEvent.click(screen.getByText("Modify"));
        fireEvent.click(screen.getByText("Cet événement uniquement"));
        fireEvent.click(await screen.findByText("event.save"));
        await waitFor(() => expect(http.put).toHaveBeenCalled());
        expect(http.put.mock.calls[0][0]).toBe("/events/7");
        expect(http.put.mock.calls[0][1]).toMatchObject({ scope: "single", occurrence_date: "2027-01-06", is_recurring: false });
        expect(http.post).not.toHaveBeenCalled();
    });

    it("se marque comme faite", async () => {
        show();
        fireEvent.click(screen.getByText("event.mark_done"));
        await waitFor(() => expect(http.post).toHaveBeenCalled());
        expect(http.post.mock.calls[0][1]).toMatchObject({ master_id: 7, is_done: true });
    });
});
