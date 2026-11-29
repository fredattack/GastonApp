import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import QuantityPad from "../../components/Sheet/QuantityPad";
import { makeLine, paperLines } from "./fixtures";

const pablo = paperLines()[2];
const TWICE = ["morning", "evening"];

describe("pavé de quantité", () => {
    it("change une ration en deux touchers dans le pavé : un pas, valider", () => {
        const onSave = vi.fn();
        const onClose = vi.fn();
        render(<QuantityPad line={pablo} onClose={onClose} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-step--10"));
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 390, meal_slots: TWICE });
        expect(onClose).toHaveBeenCalled();
    });

    it("remplace la valeur dès le premier chiffre tapé", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        ["3", "6", "5"].forEach((key) => fireEvent.click(screen.getByTestId(`pad-key-${key}`)));
        expect(screen.getByTestId("pad-value").textContent).toBe("365");
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 365, meal_slots: TWICE });
    });

    it("montre pressés les repas que la ligne a déjà", () => {
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={vi.fn()} />);

        expect(screen.getByTestId("pad-slot-morning")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("pad-slot-noon")).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByTestId("pad-slot-evening")).toHaveAttribute("aria-pressed", "true");
    });

    it("retire un repas de la ligne", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-slot-evening"));
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 400, meal_slots: ["morning"] });
    });

    it("ajoute le repas de midi en gardant l'ordre de la journée", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-slot-noon"));
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).toHaveBeenCalledWith({
            quantity_per_meal: 400,
            meal_slots: ["morning", "noon", "evening"],
        });
    });

    it("refuse de valider sans aucun repas", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-slot-morning"));
        fireEvent.click(screen.getByTestId("pad-slot-evening"));
        expect(screen.getByTestId("pad-save")).toBeDisabled();
        fireEvent.keyDown(document, { key: "Enter" });

        expect(onSave).not.toHaveBeenCalled();
    });

    it("n'enregistre rien si on annule ou si on ferme avec Échap", () => {
        const onSave = vi.fn();
        const onClose = vi.fn();
        render(<QuantityPad line={pablo} onClose={onClose} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-step-10"));
        fireEvent.click(screen.getByTestId("pad-cancel"));
        fireEvent.keyDown(document, { key: "Escape" });

        expect(onSave).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it("refuse de valider une quantité vide", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-key-back"));
        expect(screen.getByTestId("pad-save")).toBeDisabled();
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).not.toHaveBeenCalled();
    });

    it("rappelle l'ancienne valeur, par qui et quand", () => {
        const line = {
            ...pablo,
            previous_quantity: { value: 400, changed_by: "Camille", changed_at: new Date().toISOString() },
        };
        render(<QuantityPad line={line} onClose={vi.fn()} onSave={vi.fn()} />);

        expect(screen.getByTestId("pad-previous").textContent).toContain("Était 400 g, changé par Camille aujourd'hui");
    });

    it("dit que la quantité vaut pour tout le groupe quand la ligne réunit plusieurs animaux", () => {
        render(<QuantityPad line={paperLines()[0]} onClose={vi.fn()} onSave={vi.fn()} />);

        expect(screen.getByRole("dialog", { name: "Pepper & Salt" })).toHaveTextContent("g par repas, en tout");
    });

    it("prévient quand les repas de la ligne n'ont pas la même quantité", () => {
        const line = makeLine({ pets: [3], label: "Marley", slots: ["morning", "evening"], grams: 220, food: "Pâtée" });
        line.meals[1].quantity = 250;
        line.quantity_per_meal = null;
        render(<QuantityPad line={line} onClose={vi.fn()} onSave={vi.fn()} />);

        expect(screen.getByTestId("pad-uneven")).toBeInTheDocument();
        expect(screen.getByTestId("pad-value").textContent).toBe("220");
    });

    it("est un vrai dialogue nommé, utilisable au clavier", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        expect(screen.getByRole("dialog", { name: "Pablo" })).toBeInTheDocument();
        fireEvent.keyDown(document, { key: "3" });
        fireEvent.keyDown(document, { key: "8" });
        fireEvent.keyDown(document, { key: "0" });
        fireEvent.keyDown(document, { key: "Enter" });

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 380, meal_slots: TWICE });
    });
});
