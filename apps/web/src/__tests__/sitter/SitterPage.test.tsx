import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CareItem } from "@gastonapp/shared/types/care";
import type { SheetCheck, SheetLine } from "@gastonapp/shared/types/sheet";
import SitterPage from "../../pages/Sitter/SitterPage";
import { sitterService, SitterSheet } from "../../services/SitterService";

vi.mock("../../services/SitterService", () => ({ sitterService: { sheet: vi.fn(), check: vi.fn(), checkCare: vi.fn() } }));

const meal = (slot: "morning" | "evening", id: number, check: SheetCheck | null = null) => ({
    slot, label: slot === "morning" ? "Matin" : "Soir", quantity: 220, schedule_ids: [id], total: 1, done: check ? 1 : 0, check,
});

const marley = (check: SheetCheck | null = null) =>
    ({
        id: "1:patee:a", label: "Marley", food_type: "Pâtée", food_key: "patee", unit: "g", note: "Dans le garage", position: 1, is_active: true,
        meals_per_day: 2, quantity_per_meal: 220, quantity_per_pet: null, daily_quantity: 440, pet_ids: [1], meals: [meal("morning", 11, check), meal("evening", 12)],
    }) as SheetLine;

const dose = (patch: Partial<CareItem> = {}): CareItem => ({
    treatment_id: 7, meal_slot: "evening", pet_id: 1, pet_name: "Marley", medication: "Cortivet", dose: "un demi comprimé", instructions: null,
    ends_on: null, done: false, not_taken: false, dose_id: null, given_by: null, given_at: null, ...patch,
});

const at = "2026-12-05T07:15:00Z";

const sheetOf = (patch: Partial<SitterSheet> = {}): SitterSheet => ({
    date: "2026-12-05", current_slot: "morning", generated_at: at, family_name: "Chez nous", sitter: "La voisine", until: "2026-12-12",
    instructions: "Pablo mange à part.", lines: [marley()], totals: { by_food: [], all: 0 }, care: { morning: [], noon: [], evening: [dose()] }, ...patch,
});

const refused = (status: number) => Object.assign(new Error(), { response: { status, data: {} } });

const open = () =>
    render(
        <MemoryRouter initialEntries={["/remplacant/jeton"]}>
            <Routes>
                <Route path="/remplacant/:token" element={<SitterPage />} />
            </Routes>
        </MemoryRouter>,
    );

describe("la feuille de la personne qui remplace", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(sitterService.sheet).mockResolvedValue(sheetOf());
    });

    it("dit pour qui, jusqu'à quand, les consignes et chaque repas", async () => {
        open();
        const morning = within(await screen.findByTestId("sitter-morning"));
        expect(screen.getByTestId("sitter-page").textContent).toMatch(/Lien pour La voisine, valable jusqu'au samedi 12 décembre/);
        expect(screen.getByTestId("sitter-notes").textContent).toMatch(/Pablo mange à part/);
        expect(morning.getByTestId("sitter-meal").textContent).toMatch(/Marley.*pâtée.*220.g.*Dans le garage/);
        expect(morning.getByTestId("sitter-now")).toBeTruthy();
        expect(screen.queryByTestId("sitter-noon")).toBeNull();
        expect(within(screen.getByTestId("sitter-evening")).getByTestId("care-block").textContent).toMatch(/Cortivet/);
    });

    it("met le repas du moment en premier", async () => {
        vi.mocked(sitterService.sheet).mockResolvedValue(sheetOf({ current_slot: "evening" }));
        open();
        const evening = await screen.findByTestId("sitter-evening");
        expect(within(evening).getByTestId("sitter-now")).toBeTruthy();
        expect(evening.compareDocumentPosition(screen.getByTestId("sitter-morning"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it("coche un repas, puis l'enlève", async () => {
        vi.mocked(sitterService.check).mockResolvedValueOnce(sheetOf({ lines: [marley({ by: "La voisine", at })] })).mockResolvedValueOnce(sheetOf());
        open();
        fireEvent.click(await screen.findByLabelText("Marley, pâtée, matin : marquer comme donné"));
        expect((await screen.findByTestId("sitter-done")).textContent).toMatch(/Donné par La voisine à 8.h.15/);
        expect(sitterService.check).toHaveBeenLastCalledWith("jeton", [11], true);
        fireEvent.click(screen.getByLabelText("Marley, pâtée, matin : donné, annuler"));
        await waitFor(() => expect(screen.queryByTestId("sitter-done")).toBeNull());
        expect(sitterService.check).toHaveBeenLastCalledWith("jeton", [11], false);
    });

    it("coche un soin", async () => {
        vi.mocked(sitterService.checkCare).mockResolvedValue(sheetOf({ care: { morning: [], noon: [], evening: [dose({ done: true, given_by: "La voisine", given_at: at })] } }));
        open();
        fireEvent.click(await screen.findByTestId("care-check"));
        expect((await screen.findByTestId("care-given")).textContent).toMatch(/par La voisine/);
        expect(sitterService.checkCare).toHaveBeenCalledWith("jeton", [{ treatment_id: 7, meal_slot: "evening" }], true);
    });

    it("montre les coches du foyer sans permettre de les enlever", async () => {
        vi.mocked(sitterService.sheet).mockResolvedValue(
            sheetOf({ lines: [marley({ by: "Camille", at })], care: { morning: [], noon: [], evening: [dose({ done: true, given_by: "Camille", given_at: at })] } }),
        );
        open();
        await screen.findByText(/Donné par Camille à 8.h.15/, { selector: "[data-testid=sitter-done]" });
        expect(screen.getAllByTestId("locked-check")).toHaveLength(2);
        expect(screen.queryByTestId("care-check")).toBeNull();
        expect(screen.getAllByTestId("sitter-check")).toHaveLength(1);
    });

    it("dit que le lien n'est plus valable, aussi quand il s'arrête en cours de route", async () => {
        vi.mocked(sitterService.check).mockRejectedValue(refused(404));
        open();
        fireEvent.click((await screen.findAllByTestId("sitter-check"))[0]);
        expect(await screen.findByTestId("sitter-invalid")).toBeTruthy();
        expect(screen.queryByTestId("sitter-meal")).toBeNull();
    });

    it("sans réseau, ne dit pas que le lien est mort et garde la feuille déjà lue", async () => {
        vi.mocked(sitterService.check).mockRejectedValue(new Error("Network Error"));
        open();
        fireEvent.click((await screen.findAllByTestId("sitter-check"))[0]);
        expect((await screen.findByRole("alert")).textContent).toMatch(/n'est pas enregistrée/);
        vi.mocked(sitterService.sheet).mockRejectedValue(new Error("Network Error"));
        fireEvent(document, new Event("visibilitychange"));
        expect((await screen.findByTestId("sitter-stale")).textContent).toMatch(/feuille de 8.h.15/);
        expect(screen.getAllByTestId("sitter-meal")).toHaveLength(2);
    });

    it("une panne à l'ouverture propose d'attendre", async () => {
        vi.mocked(sitterService.sheet).mockRejectedValue(refused(500));
        open();
        expect(await screen.findByTestId("sitter-offline")).toBeTruthy();
    });
});
