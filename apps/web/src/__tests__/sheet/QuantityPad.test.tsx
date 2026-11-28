import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import QuantityPad from "../../components/Sheet/QuantityPad";
import { makeLine } from "./fixtures";

const pablo = makeLine(3, "Pablo", 2, 400, "dur");

describe("pavé de quantité", () => {
    it("change une ration en deux touchers dans le pavé : un pas, valider", () => {
        const onSave = vi.fn();
        const onClose = vi.fn();
        render(<QuantityPad line={pablo} onClose={onClose} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-step--10"));
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 390, meals_per_day: 2 });
        expect(onClose).toHaveBeenCalled();
    });

    it("remplace la valeur dès le premier chiffre tapé", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        ["3", "6", "5"].forEach((key) => fireEvent.click(screen.getByTestId(`pad-key-${key}`)));
        expect(screen.getByTestId("pad-value").textContent).toBe("365");
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 365, meals_per_day: 2 });
    });

    it("change aussi le nombre de repas par jour", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        fireEvent.click(screen.getByTestId("pad-meals-1"));
        fireEvent.click(screen.getByTestId("pad-save"));

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 400, meals_per_day: 1 });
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
        const line = makeLine(3, "Pablo", 2, 365, "dur", {
            previous_quantity: { value: 400, changed_by: "Camille", changed_at: new Date().toISOString() },
        });
        render(<QuantityPad line={line} onClose={vi.fn()} onSave={vi.fn()} />);

        expect(screen.getByTestId("pad-previous").textContent).toContain("Était 400 g, changé par Camille aujourd'hui");
    });

    it("est un vrai dialogue nommé, utilisable au clavier", () => {
        const onSave = vi.fn();
        render(<QuantityPad line={pablo} onClose={vi.fn()} onSave={onSave} />);

        expect(screen.getByRole("dialog", { name: "Pablo" })).toBeInTheDocument();
        fireEvent.keyDown(document, { key: "3" });
        fireEvent.keyDown(document, { key: "8" });
        fireEvent.keyDown(document, { key: "0" });
        fireEvent.keyDown(document, { key: "Enter" });

        expect(onSave).toHaveBeenCalledWith({ quantity_per_meal: 380, meals_per_day: 2 });
    });
});
