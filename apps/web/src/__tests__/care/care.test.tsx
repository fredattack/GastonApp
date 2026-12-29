import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));

vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

// eslint-disable-next-line import/first
import type { CareItem } from "@gastonapp/shared/types/care";
// eslint-disable-next-line import/first
import TreatmentEditor from "../../components/Care/TreatmentEditor";
// eslint-disable-next-line import/first
import SheetCare from "../../components/Care/SheetCare";
// eslint-disable-next-line import/first
import CareBlock from "../../components/Care/CareBlock";
// eslint-disable-next-line import/first
import { formatQuantity, parseQuantity } from "../../services/CareService";

const PETS = [
    { id: 1, name: "Rex", species: "dog" },
    { id: 2, name: "Mimi", species: "cat" },
];

const item = (patch: Partial<CareItem> = {}): CareItem => ({
    treatment_id: 5,
    meal_slot: "evening",
    pet_id: 1,
    pet_name: "Rex",
    medication: "Cortivet",
    dose: "½ comprimé",
    instructions: "Dans la pâtée",
    ends_on: null,
    done: false,
    not_taken: false,
    dose_id: null,
    given_by: null,
    given_at: null,
    ...patch,
});

describe("quantités fractionnées", () => {
    it.each([
        ["1/2", 0.5, "½"],
        ["½", 0.5, "½"],
        ["3/4", 0.75, "¾"],
        ["1 1/2", 1.5, "1 ½"],
        ["1½", 1.5, "1 ½"],
        ["un et demi", 1.5, "1 ½"],
        ["trois quarts", 0.75, "¾"],
        ["0,25", 0.25, "¼"],
        ["1/3", 1 / 3, "⅓"],
        ["2", 2, "2"],
    ])("« %s » vaut %s et s'affiche « %s »", (said, value, shown) => {
        expect(parseQuantity(said)).toBeCloseTo(value, 6);
        expect(formatQuantity(parseQuantity(said) as number)).toBe(shown);
    });

    it("refuse ce qui n'est pas une quantité", () => {
        expect(parseQuantity("beaucoup")).toBeNull();
        expect(parseQuantity("0")).toBeNull();
        expect(parseQuantity("")).toBeNull();
    });
});

describe("ajouter un traitement", () => {
    beforeEach(() => {
        Object.values(http).forEach((mock) => mock.mockReset());
        http.post.mockResolvedValue({ data: { treatments: [{ pet_name: "Rex" }, { pet_name: "Mimi" }] } });
    });

    const open = () => {
        const handlers = { onClose: vi.fn(), onSaved: vi.fn() };
        render(<TreatmentEditor pets={PETS} defaultSlot="evening" {...handlers} />);
        fireEvent.change(screen.getByTestId("treatment-medication"), { target: { value: "Cortivet" } });
        return handlers;
    };

    it("½ par le bouton rapide, pour deux animaux, matin et soir, avec une fin de cure", async () => {
        const { onSaved } = open();
        fireEvent.click(screen.getByTestId("treatment-pet-Rex"));
        fireEvent.click(screen.getByTestId("treatment-pet-Mimi"));
        fireEvent.click(screen.getByTestId("treatment-quantity-½"));
        fireEvent.click(screen.getByTestId("treatment-slot-morning"));
        fireEvent.change(screen.getByTestId("treatment-instructions"), { target: { value: "Dans la pâtée" } });
        fireEvent.change(screen.getByTestId("treatment-ends-on"), { target: { value: "2026-12-14" } });

        expect(screen.getByTestId("treatment-preview")).toHaveTextContent("À chaque prise : ½ comprimé");
        fireEvent.click(screen.getByTestId("treatment-save"));

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith("Traitement ajouté pour Rex, Mimi."));
        expect(http.post).toHaveBeenCalledWith("/treatments", {
            pet_ids: [1, 2],
            medication: "Cortivet",
            quantity: 0.5,
            unit: "comprimé",
            meal_slots: ["morning", "evening"],
            instructions: "Dans la pâtée",
            ends_on: "2026-12-14",
        });
    });

    it("¾ par le bouton rapide", async () => {
        open();
        fireEvent.click(screen.getByTestId("treatment-pet-Rex"));
        fireEvent.click(screen.getByTestId("treatment-quantity-¾"));
        expect(screen.getByTestId("treatment-preview")).toHaveTextContent("¾ comprimé");
        fireEvent.click(screen.getByTestId("treatment-save"));
        await waitFor(() => expect(http.post).toHaveBeenCalled());
        expect(http.post.mock.calls[0][1]).toMatchObject({ quantity: 0.75, meal_slots: ["evening"] });
    });

    it("1 1/2 en saisie libre, avec une unité libre", async () => {
        open();
        fireEvent.click(screen.getByTestId("treatment-pet-Rex"));
        fireEvent.change(screen.getByTestId("treatment-quantity-free"), { target: { value: "1 1/2" } });
        fireEvent.change(screen.getByTestId("treatment-unit-free"), { target: { value: "sachet" } });
        expect(screen.getByTestId("treatment-preview")).toHaveTextContent("1 ½ sachet");
        fireEvent.click(screen.getByTestId("treatment-save"));
        await waitFor(() => expect(http.post).toHaveBeenCalled());
        expect(http.post.mock.calls[0][1]).toMatchObject({ quantity: 1.5, unit: "sachet" });
    });

    it("dit ce qui manque, sans rien envoyer", () => {
        render(<TreatmentEditor pets={PETS} onClose={vi.fn()} onSaved={vi.fn()} />);
        fireEvent.click(screen.getByTestId("treatment-save"));
        expect(screen.getByTestId("treatment-error")).toHaveTextContent("Choisissez au moins un animal.");
        fireEvent.click(screen.getByTestId("treatment-pet-Rex"));
        fireEvent.change(screen.getByTestId("treatment-medication"), { target: { value: "Cortivet" } });
        fireEvent.change(screen.getByTestId("treatment-quantity-free"), { target: { value: "beaucoup" } });
        fireEvent.click(screen.getByTestId("treatment-save"));
        expect(screen.getByTestId("treatment-error")).toHaveTextContent("La quantité doit être un nombre ou une fraction");
        expect(http.post).not.toHaveBeenCalled();
    });
});

describe("modifier un traitement", () => {
    beforeEach(() => Object.values(http).forEach((mock) => mock.mockReset()));

    it("un chargement arrivé après le choix de la personne ne remet pas l'ancienne dose", async () => {
        const stored = { id: 5, pet_id: 1, medication: "Cortivet", quantity: 0.75, unit: "comprimé", meal_slots: ["evening"], instructions: null, ends_on: null };
        const answers: Array<() => void> = [];
        http.get.mockImplementation(
            () => new Promise((resolve) => answers.push(() => resolve({ data: { treatments: [stored] } }))),
        );
        http.put.mockResolvedValue({ data: { treatment: { ...stored, quantity: 0.5 } } });

        render(
            <StrictMode>
                <TreatmentEditor pets={PETS} treatmentId={5} onClose={vi.fn()} onSaved={vi.fn()} />
            </StrictMode>,
        );
        expect(answers.length).toBeGreaterThan(1);

        await act(async () => answers[answers.length - 1]());
        expect(screen.getByTestId("treatment-medication")).toHaveValue("Cortivet");
        fireEvent.click(screen.getByTestId("treatment-quantity-½"));
        await act(async () => answers[0]());

        expect(screen.getByTestId("treatment-preview")).toHaveTextContent("½ comprimé");
        fireEvent.click(screen.getByTestId("treatment-save"));
        await waitFor(() => expect(http.put).toHaveBeenCalled());
        expect(http.put.mock.calls[0][1]).toMatchObject({ quantity: 0.5 });
    });
});

describe("le bloc Soins", () => {
    beforeEach(() => Object.values(http).forEach((mock) => mock.mockReset()));

    it("montre une case par médicament, la dose en fraction et la consigne", () => {
        render(
            <CareBlock
                slotLabel="Soir"
                items={[item(), item({ treatment_id: 6, medication: "Fortekor", dose: "1 ½ comprimé", instructions: null })]}
                canCheck
                onToggle={vi.fn()}
            />,
        );
        expect(screen.getByRole("region", { name: "Soins du soir" })).toBeInTheDocument();
        expect(screen.getAllByTestId("care-check")).toHaveLength(2);
        expect(screen.getByTestId("care-Rex-Cortivet")).toHaveTextContent("½ comprimé · Dans la pâtée");
        expect(screen.getByTestId("care-Rex-Fortekor")).toHaveTextContent("1 ½ comprimé");
    });

    it("n'apparaît pas sans soin à ce repas", () => {
        const { container } = render(<CareBlock slotLabel="Midi" items={[]} canCheck onToggle={vi.fn()} />);
        expect(container).toBeEmptyDOMElement();
    });

    it("n'apparaît pas non plus sur la fiche de l'animal sans soin à ce repas", () => {
        const { container } = render(<SheetCare slot="morning" items={[]} readOnly={false} onChanged={vi.fn()} />);
        expect(container).toBeEmptyDOMElement();
    });

    it("cocher puis décocher un soin", async () => {
        http.post.mockResolvedValue({ data: { proposal: null } });
        http.delete.mockResolvedValue({ data: { removed: 1 } });
        const onChanged = vi.fn();
        const { rerender } = render(<SheetCare slot="evening" items={[item()]} readOnly={false} onChanged={onChanged} />);

        fireEvent.click(screen.getByTestId("care-check"));
        await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
        expect(http.post).toHaveBeenCalledWith("/treatments/doses", { doses: [{ treatment_id: 5, meal_slot: "evening" }] });

        rerender(<SheetCare slot="evening" items={[item({ done: true, given_by: "Camille", given_at: "2026-12-05T19:05:00+01:00" })]} readOnly={false} onChanged={onChanged} />);
        expect(screen.getByTestId("care-given")).toHaveTextContent("Donné par Camille à 19 h 05");
        fireEvent.click(screen.getByTestId("care-check"));
        await waitFor(() => expect(http.delete).toHaveBeenCalledWith("/treatments/doses", { data: { doses: [{ treatment_id: 5, meal_slot: "evening" }] } }));
    });

    it("« Pas pris » propose le rappel du repas pas fini, et l'ajoute", async () => {
        http.post
            .mockResolvedValueOnce({
                data: {
                    proposal: {
                        kind: "care",
                        dose_ids: [41],
                        pet_names: ["Rex"],
                        meal_slot: "evening",
                        suggested_at: "2026-12-05T22:00:00+01:00",
                        message: "Rex n'a pas pris Cortivet. Je vous rappelle à 22:00 de réessayer ?",
                        reminder: null,
                    },
                },
            })
            .mockResolvedValueOnce({
                data: { reminder: { id: 9, at: "2026-12-05T22:00:00+01:00", title: "Redonner Cortivet à Rex", pet_names: ["Rex"], is_done: false } },
            });
        render(<SheetCare slot="evening" items={[item()]} readOnly={false} onChanged={vi.fn()} />);

        fireEvent.click(screen.getByTestId("care-refused"));
        expect(await screen.findByTestId("leftover-message")).toHaveTextContent("Rex n'a pas pris Cortivet");
        expect(http.post).toHaveBeenCalledWith("/treatments/doses", { doses: [{ treatment_id: 5, meal_slot: "evening" }], not_taken: true });

        fireEvent.click(screen.getByTestId("leftover-accept"));
        expect(await screen.findByTestId("leftover-saved")).toHaveTextContent("Rappel à 22:00 : redonner Cortivet à Rex");
        expect(http.post).toHaveBeenLastCalledWith("/treatments/reminders", { dose_ids: [41], remind_at: "2026-12-05T22:00:00+01:00" });
    });

    it("un soin pas pris, retouché, devient pris", async () => {
        http.post.mockResolvedValue({ data: { proposal: null } });
        render(<SheetCare slot="evening" items={[item({ done: true, not_taken: true })]} readOnly={false} onChanged={vi.fn()} />);
        expect(screen.getByTestId("care-not-taken")).toHaveTextContent("pas pris");
        fireEvent.click(screen.getByTestId("care-check"));
        await waitFor(() => expect(http.post).toHaveBeenCalledWith("/treatments/doses", { doses: [{ treatment_id: 5, meal_slot: "evening" }], not_taken: false }));
    });

    it("un jour passé se lit sans cocher", () => {
        render(<SheetCare slot="evening" items={[item()]} readOnly onChanged={vi.fn()} />);
        expect(screen.queryByTestId("care-check")).not.toBeInTheDocument();
        expect(screen.queryByTestId("care-refused")).not.toBeInTheDocument();
    });
});
