import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import JoinPage from "../../pages/Household/JoinPage";
import { householdService } from "../../services/HouseholdService";

vi.mock("../../services/HouseholdService", () => ({ householdService: { preview: vi.fn(), leaving: vi.fn(), join: vi.fn() } }));
vi.mock("../../contexts/AuthContext", () => ({ useAuthContext: () => ({ user: { id: 1, name: "Jean" }, loading: false, register: vi.fn() }) }));

const preview = { family_name: "Chez nous", invited_by: "Marie", expires_at: "" };
const members = [{ id: 1, name: "Jean", role: "master" as const, is_me: true }];

const open = () =>
    render(
        <MemoryRouter initialEntries={["/rejoindre/abc"]}>
            <Routes>
                <Route path="/rejoindre/:token" element={<JoinPage />} />
                <Route path="/" element={<p>Accueil</p>} />
            </Routes>
        </MemoryRouter>,
    );

describe("rejoindre un foyer quand on en a déjà un", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(householdService.preview).mockResolvedValue(preview);
    });

    it("prévient des animaux laissés, et laisse refuser", async () => {
        vi.mocked(householdService.leaving).mockResolvedValue({ household: { id: 1, name: "Jean", members }, petNames: ["Rex"] });
        open();

        expect((await screen.findByTestId("join-warning")).textContent).toMatch(/Vos animaux y restent \(Rex\)/);
        fireEvent.click(screen.getByText("Garder mon foyer"));
        expect(await screen.findByText("Accueil")).toBeTruthy();
        expect(householdService.join).not.toHaveBeenCalled();
    });

    it("ne prévient pas une personne seule et sans animal", async () => {
        vi.mocked(householdService.leaving).mockResolvedValue({ household: { id: 1, name: "Jean", members }, petNames: [] });
        open();

        await waitFor(() => expect((screen.getByTestId("join-confirm") as HTMLButtonElement).disabled).toBe(false));
        expect(screen.queryByTestId("join-warning")).toBeNull();
        expect(screen.getByText("Rejoindre ce foyer")).toBeTruthy();
    });

    it("prévient quand même si le foyer n'a pas pu être lu", async () => {
        vi.mocked(householdService.leaving).mockRejectedValue(new Error("Network Error"));
        open();
        expect((await screen.findByTestId("join-warning")).textContent).toMatch(/Vous quitterez votre foyer actuel/);
    });

    it("dit quand on y vit déjà", async () => {
        vi.mocked(householdService.preview).mockResolvedValue({ ...preview, already_in: true });
        vi.mocked(householdService.leaving).mockResolvedValue({ household: { id: 1, name: "Jean", members }, petNames: ["Rex"] });
        open();
        expect(await screen.findByTestId("join-already-in")).toBeTruthy();
        expect(screen.queryByTestId("join-confirm")).toBeNull();
    });
});
