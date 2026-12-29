import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Treatment } from "@gastonapp/shared/types/care";
import { houseToday, isFinished, periodText } from "@gastonapp/shared/utils/care";
import PetCareTab from "../../components/Pets/PetCareTab";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));

vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

const LUNA = { id: 3, name: "Luna", species: "cat" };

const treatment = (patch: Partial<Treatment> = {}): Treatment => ({
    id: 10,
    pet_id: LUNA.id,
    pet_name: "Luna",
    medication: "Cortivet",
    quantity: 0.5,
    unit: "comprimé",
    dose: "½ comprimé",
    meal_slots: ["morning", "evening"],
    instructions: "Dans la pâtée",
    starts_on: "2026-12-01",
    ends_on: null,
    is_active: true,
    is_over: false,
    ...patch,
});

const listed = (treatments: Treatment[]) => http.get.mockResolvedValue({ data: { treatments } });

describe("onglet Soins de la fiche animal", () => {
    beforeEach(() => {
        Object.values(http).forEach((mock) => mock.mockReset());
    });

    it("liste les traitements de cet animal seulement, avec dose fractionnée, repas et période", async () => {
        listed([
            treatment(),
            treatment({ id: 11, medication: "Collyre", dose: "2 goutte", meal_slots: ["noon"], ends_on: "2026-12-20", instructions: null }),
            treatment({ id: 12, pet_id: 99, pet_name: "Rex", medication: "Smecta" }),
        ]);
        render(<PetCareTab pet={LUNA} />);

        const cortivet = await screen.findByTestId("pet-treatment-Cortivet");
        expect(within(cortivet).getByTestId("pet-treatment-dose")).toHaveTextContent("½ comprimé");
        expect(within(cortivet).getByTestId("pet-treatment-meals")).toHaveTextContent("matin, soir");
        expect(within(cortivet).getByTestId("pet-treatment-period")).toHaveTextContent("en continu");
        expect(within(cortivet).getByTestId("pet-treatment-period")).toHaveTextContent(/depuis le .*1 déc/);
        expect(within(screen.getByTestId("pet-treatment-Collyre")).getByTestId("pet-treatment-period")).toHaveTextContent(/jusqu'au .*20 déc/);
        expect(screen.queryByTestId("pet-treatment-Smecta")).toBeNull();
    });

    it("dit qu'il n'y a aucun traitement en cours", async () => {
        listed([]);
        render(<PetCareTab pet={LUNA} />);
        expect(await screen.findByTestId("pet-care-empty")).toHaveTextContent("Aucun traitement en cours pour Luna.");
        expect(screen.queryByTestId("pet-care-finished")).toBeNull();
    });

    it("range les traitements finis à part, repliés", async () => {
        listed([treatment(), treatment({ id: 13, medication: "Metacam", is_over: true, ends_on: "2026-11-30" })]);
        render(<PetCareTab pet={LUNA} />);

        await screen.findByTestId("pet-treatment-Cortivet");
        expect(within(screen.getByTestId("pet-care-current")).queryByTestId("pet-treatment-Metacam")).toBeNull();
        expect(screen.getByTestId("pet-care-finished-toggle")).toHaveTextContent("Traitements finis (1)");
        expect(screen.queryByTestId("pet-treatment-Metacam")).toBeNull();

        fireEvent.click(screen.getByTestId("pet-care-finished-toggle"));
        const metacam = screen.getByTestId("pet-treatment-Metacam");
        expect(metacam).toHaveAttribute("data-state", "finished");
        expect(within(metacam).queryByTestId("pet-treatment-stop")).toBeNull();
    });

    it("ajoute un traitement avec l'éditeur déjà rempli pour cet animal", async () => {
        listed([]);
        http.post.mockResolvedValue({ data: { treatments: [{ pet_name: "Luna" }] } });
        render(<PetCareTab pet={LUNA} />);
        await screen.findByTestId("pet-care-empty");

        fireEvent.click(screen.getByTestId("pet-add-treatment"));
        expect(screen.getByTestId("treatment-editor")).toBeInTheDocument();
        expect(screen.getByTestId("treatment-pet-Luna")).toHaveAttribute("aria-pressed", "true");

        fireEvent.change(screen.getByTestId("treatment-medication"), { target: { value: "Cortivet" } });
        fireEvent.click(screen.getByTestId("treatment-quantity-½"));
        listed([treatment()]);
        fireEvent.click(screen.getByTestId("treatment-save"));

        await waitFor(() => expect(http.post).toHaveBeenCalledWith("/treatments", expect.objectContaining({ pet_ids: [3], medication: "Cortivet", quantity: 0.5 })));
        expect(await screen.findByTestId("pet-care-message")).toHaveTextContent("Traitement ajouté pour Luna.");
        expect(await screen.findByTestId("pet-treatment-Cortivet")).toBeInTheDocument();
        expect(screen.queryByTestId("treatment-editor")).toBeNull();
    });

    it("ouvre l'éditeur d'ajout tout de suite quand on vient du menu de la liste", async () => {
        listed([]);
        render(<PetCareTab pet={LUNA} openEditorOnMount />);
        expect(screen.getByTestId("treatment-editor")).toBeInTheDocument();
        expect(screen.getByTestId("treatment-pet-Luna")).toHaveAttribute("aria-pressed", "true");
        expect(await screen.findByTestId("pet-care-empty")).toBeInTheDocument();
    });

    it("modifie un traitement depuis la liste", async () => {
        listed([treatment()]);
        http.put.mockResolvedValue({ data: { treatment: treatment({ quantity: 0.75, dose: "¾ comprimé" }) } });
        render(<PetCareTab pet={LUNA} />);

        fireEvent.click(within(await screen.findByTestId("pet-treatment-Cortivet")).getByTestId("pet-treatment-edit"));
        await waitFor(() => expect(screen.getByTestId("treatment-medication")).toHaveValue("Cortivet"));
        fireEvent.click(screen.getByTestId("treatment-quantity-¾"));
        listed([treatment({ quantity: 0.75, dose: "¾ comprimé" })]);
        fireEvent.click(screen.getByTestId("treatment-save"));

        await waitFor(() => expect(http.put).toHaveBeenCalledWith("/treatments/10", expect.objectContaining({ quantity: 0.75 })));
        await waitFor(() =>
            expect(within(screen.getByTestId("pet-treatment-Cortivet")).getByTestId("pet-treatment-dose")).toHaveTextContent("¾ comprimé"),
        );
        expect(screen.getByTestId("pet-care-message")).toHaveTextContent("Le traitement de Luna est modifié.");
    });

    it("arrête un traitement après confirmation : fin aujourd'hui, il passe dans les finis", async () => {
        listed([treatment()]);
        http.put.mockResolvedValue({ data: { treatment: treatment() } });
        render(<PetCareTab pet={LUNA} />);

        fireEvent.click(within(await screen.findByTestId("pet-treatment-Cortivet")).getByTestId("pet-treatment-stop"));
        expect(http.put).not.toHaveBeenCalled();
        listed([treatment({ ends_on: houseToday(), is_active: false })]);
        fireEvent.click(screen.getByTestId("pet-treatment-stop-confirm"));

        await waitFor(() => expect(http.put).toHaveBeenCalledWith("/treatments/10", { ends_on: houseToday(), is_active: false }));
        expect(await screen.findByTestId("pet-care-message")).toHaveTextContent("Le traitement Cortivet de Luna est arrêté.");
        await waitFor(() => expect(screen.getByTestId("pet-care-finished-toggle")).toHaveTextContent("Traitements finis (1)"));
        expect(screen.getByTestId("pet-care-empty")).toBeInTheDocument();
    });

    it("« Non » annule l'arrêt", async () => {
        listed([treatment()]);
        render(<PetCareTab pet={LUNA} />);
        fireEvent.click(within(await screen.findByTestId("pet-treatment-Cortivet")).getByTestId("pet-treatment-stop"));
        fireEvent.click(screen.getByTestId("pet-treatment-stop-cancel"));
        expect(screen.getByTestId("pet-treatment-stop")).toBeInTheDocument();
        expect(http.put).not.toHaveBeenCalled();
    });

    it("dit quand l'arrêt échoue", async () => {
        listed([treatment()]);
        http.put.mockRejectedValue(new Error("réseau"));
        render(<PetCareTab pet={LUNA} />);
        fireEvent.click(within(await screen.findByTestId("pet-treatment-Cortivet")).getByTestId("pet-treatment-stop"));
        fireEvent.click(screen.getByTestId("pet-treatment-stop-confirm"));
        expect(await screen.findByTestId("pet-care-error")).toBeInTheDocument();
    });

    it("dit quand la liste ne charge pas", async () => {
        http.get.mockRejectedValue(new Error("réseau"));
        render(<PetCareTab pet={LUNA} />);
        expect(await screen.findByTestId("pet-care-failed")).toHaveTextContent("Les traitements n'ont pas pu être chargés.");
    });

    it("un traitement suspendu reste en cours, marqué suspendu", async () => {
        listed([treatment({ is_active: false })]);
        render(<PetCareTab pet={LUNA} />);
        const row = await screen.findByTestId("pet-treatment-Cortivet");
        expect(row).toHaveAttribute("data-state", "suspended");
        expect(row).toHaveTextContent("suspendu");
    });
});

describe("règles de l'onglet Soins", () => {
    it("fini : date dépassée, ou arrêté (inactif avec une fin au plus tard aujourd'hui)", () => {
        expect(isFinished(treatment({ is_over: true }), "2026-12-05")).toBe(true);
        expect(isFinished(treatment({ is_active: false, ends_on: "2026-12-05" }), "2026-12-05")).toBe(true);
        expect(isFinished(treatment({ is_active: false, ends_on: null }), "2026-12-05")).toBe(false);
        expect(isFinished(treatment({ is_active: false, ends_on: "2026-12-09" }), "2026-12-05")).toBe(false);
        expect(isFinished(treatment({ ends_on: "2026-12-05" }), "2026-12-05")).toBe(false);
    });

    it("période lisible", () => {
        expect(periodText(treatment())).toMatch(/^depuis le .+, en continu$/);
        expect(periodText(treatment({ ends_on: "2026-12-20" }))).toMatch(/^depuis le .+, jusqu'au .+20 déc/);
    });
});
