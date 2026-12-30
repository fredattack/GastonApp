import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dayKey } from "@gastonapp/shared/utils/sheet";
import { EMPTY_SITTER_FORM, sitterDraft, sitterProblem } from "@gastonapp/shared/utils/sitter";
import SitterLinksPage from "../../pages/Sitter/SitterLinksPage";
import { SitterLink, sitterService } from "../../services/SitterService";

vi.mock("../../services/SitterService", () => ({ sitterService: { links: vi.fn(), create: vi.fn(), update: vi.fn(), revoke: vi.fn() } }));

const today = dayKey(new Date());
const link: SitterLink = { id: 3, label: "La voisine", until: today, instructions: null, url: "https://gaston.pet/remplacant/jeton" };

const open = () =>
    render(
        <MemoryRouter>
            <SitterLinksPage />
        </MemoryRouter>,
    );

const fill = (testId: string, value: string) => fireEvent.change(screen.getByTestId(testId), { target: { value } });

describe("les liens en votre absence", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(sitterService.links).mockResolvedValue([link]);
    });

    it("créent un lien, après avoir demandé ce qui manque", async () => {
        vi.mocked(sitterService.links).mockResolvedValue([]);
        vi.mocked(sitterService.create).mockResolvedValue(link);
        open();
        fireEvent.click(await screen.findByTestId("sitter-save"));
        expect(screen.getByTestId("sitter-error").textContent).toMatch(/pour qui/);
        fill("sitter-label", " La voisine ");
        fireEvent.click(screen.getByTestId("sitter-save"));
        expect(screen.getByTestId("sitter-error").textContent).toMatch(/jour de votre retour/);
        expect(sitterService.create).not.toHaveBeenCalled();
        fill("sitter-until", today);
        fireEvent.click(screen.getByTestId("sitter-save"));
        expect((await screen.findByTestId("sitter-url")).textContent).toBe(link.url);
        expect(sitterService.create).toHaveBeenCalledWith({ label: "La voisine", until: today, instructions: null });
        expect(screen.queryByTestId("sitter-form")).toBeNull();
    });

    it("se prolongent sans changer d'adresse", async () => {
        vi.mocked(sitterService.update).mockResolvedValue({ ...link, instructions: "Clé sous le pot" });
        open();
        fireEvent.click(await screen.findByTestId("sitter-edit"));
        fill("sitter-instructions", "Clé sous le pot");
        fireEvent.click(screen.getByTestId("sitter-save"));
        expect(await screen.findByText("Clé sous le pot")).toBeTruthy();
        expect(sitterService.update).toHaveBeenCalledWith(3, { label: "La voisine", until: today, instructions: "Clé sous le pot" });
    });

    it("se coupent, et disent quand la coupure a échoué", async () => {
        vi.mocked(sitterService.revoke).mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce();
        open();
        fireEvent.click(await screen.findByTestId("sitter-revoke"));
        expect((await screen.findByRole("alert")).textContent).toMatch(/Il s'ouvre encore/);
        expect(screen.getByTestId("sitter-link")).toBeTruthy();
        fireEvent.click(screen.getByTestId("sitter-revoke"));
        await waitFor(() => expect(screen.queryByTestId("sitter-link")).toBeNull());
    });

    it("montrent le refus du serveur", async () => {
        vi.mocked(sitterService.create).mockRejectedValue({ response: { data: { errors: { label: ["Vous avez déjà 10 liens ouverts."] } } } });
        open();
        fireEvent.click(await screen.findByTestId("sitter-new"));
        fill("sitter-label", "Mamie");
        fill("sitter-until", today);
        fireEvent.click(screen.getByTestId("sitter-save"));
        expect(await screen.findByText("Vous avez déjà 10 liens ouverts.")).toBeTruthy();
    });
});

describe("ce qu'il faut pour un lien", () => {
    const now = new Date("2026-12-05T11:00:00Z");
    const form = { ...EMPTY_SITTER_FORM, label: "Mamie", until: "2026-12-05" };

    it.each([
        [{ label: "  " }, /pour qui/],
        [{ until: null }, /pas complète/],
        [{ until: "2026-12-04" }, /déjà passé/],
        [{ until: "2027-03-06" }, /90 jours/],
    ])("refuse %o", (patch, problem) => {
        expect(sitterProblem({ ...form, ...patch }, now)).toMatch(problem);
    });

    it("accepte du jour même à 90 jours", () => {
        expect(sitterProblem(form, now)).toBeNull();
        expect(sitterProblem({ ...form, until: "2027-03-05" }, now)).toBeNull();
        expect(sitterDraft({ ...form, instructions: " " })).toEqual({ label: "Mamie", until: "2026-12-05", instructions: null });
    });
});
