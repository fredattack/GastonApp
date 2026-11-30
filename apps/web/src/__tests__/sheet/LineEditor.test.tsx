import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import LineEditor from "../../components/Sheet/LineEditor";
import type { MenuChange } from "../../types/sheet";
import { demoPets, makeLine, paperLines } from "./fixtures";

const pets = demoPets();

const create = (onSave = vi.fn(), onClose = vi.fn(), list = pets) => {
    render(<LineEditor pets={list} onClose={onClose} onSave={onSave} />);
    return { onSave, onClose };
};

const type = (testId: string, value: string) =>
    fireEvent.change(screen.getByTestId(testId), { target: { value } });

const save = () => fireEvent.click(screen.getByTestId("editor-save"));

describe("ajouter un menu", () => {
    it("propose le matin et le soir, et les croquettes, par défaut", () => {
        create();

        expect(screen.getByRole("dialog", { name: "Ajouter un menu" })).toBeInTheDocument();
        expect(screen.getByTestId("editor-slot-morning")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-slot-noon")).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByTestId("editor-slot-evening")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-food-croquettes")).toHaveAttribute("aria-pressed", "true");
    });

    it("propose chaque animal du foyer, repérable par son nom", () => {
        create();

        expect(screen.getByTestId("editor-pet-3")).toHaveAttribute("data-pet", "Marley");
        expect(screen.getByTestId("editor-pets").querySelectorAll("[data-pet]")).toHaveLength(16);
    });

    it("envoie les animaux, les repas dans l'ordre de la journée, la quantité, l'aliment et la note", () => {
        const { onSave, onClose } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        fireEvent.click(screen.getByTestId("editor-pet-4"));
        fireEvent.click(screen.getByTestId("editor-slot-morning"));
        fireEvent.click(screen.getByTestId("editor-slot-noon"));
        fireEvent.click(screen.getByTestId("editor-slot-morning"));
        type("editor-grams", "220");
        fireEvent.click(screen.getByTestId("editor-food-patee"));
        type("editor-note", "  Dans le garage ");
        save();

        expect(onSave).toHaveBeenCalledWith(
            {
                pet_ids: [3, 4],
                meal_slots: ["morning", "noon", "evening"],
                food_type: "Pâtée",
                quantity_per_meal: 220,
                note: "Dans le garage",
            },
            undefined,
        );
        expect(onClose).toHaveBeenCalled();
    });

    it("refuse d'enregistrer sans animal et dit pourquoi", () => {
        const { onSave, onClose } = create();

        type("editor-grams", "220");
        save();

        expect(screen.getByText("Indiquez qui mange.")).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("refuse d'enregistrer sans aucun repas", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        fireEvent.click(screen.getByTestId("editor-slot-morning"));
        fireEvent.click(screen.getByTestId("editor-slot-evening"));
        type("editor-grams", "220");
        save();

        expect(screen.getByText("Choisissez au moins un repas.")).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it("refuse d'enregistrer sans quantité", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        save();

        expect(screen.getByText("Indiquez les grammes par repas.")).toBeInTheDocument();
        expect(screen.getByTestId("editor-grams")).toHaveAttribute("aria-invalid", "true");
        expect(onSave).not.toHaveBeenCalled();
    });

    it("refuse d'enregistrer un autre aliment sans nom", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        fireEvent.click(screen.getByTestId("editor-food-other"));
        save();

        expect(screen.getByText("Indiquez l'aliment.")).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it("ne montre aucun message d'erreur avant un premier essai", () => {
        create();

        expect(screen.queryByText("Indiquez qui mange.")).not.toBeInTheDocument();
        expect(screen.queryByText("Indiquez les grammes par repas.")).not.toBeInTheDocument();
    });

    it("accepte un aliment au nom libre", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        fireEvent.click(screen.getByTestId("editor-food-other"));
        type("editor-food-name", " Thon ");
        save();

        expect(onSave.mock.calls[0][0]).toMatchObject({ food_type: "Thon", quantity_per_meal: 30 });
    });

    it("accepte une quantité à virgule et ne garde que les chiffres saisis", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "7,5 g");
        expect(screen.getByTestId("editor-grams")).toHaveValue("7,5");
        save();

        expect(onSave.mock.calls[0][0].quantity_per_meal).toBe(7.5);
    });

    it("envoie une note vide comme absente", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        type("editor-note", "   ");
        save();

        expect(onSave.mock.calls[0][0].note).toBeNull();
    });

    it("précise que la quantité vaut pour tout le groupe dès qu'il y a plusieurs animaux", () => {
        create();

        expect(screen.getByLabelText("Grammes par repas")).toBeInTheDocument();
        fireEvent.click(screen.getByTestId("editor-pet-3"));
        fireEvent.click(screen.getByTestId("editor-pet-4"));

        expect(screen.getByLabelText("Grammes par repas, pour tout le groupe")).toBeInTheDocument();
    });

    it("crée un menu pour un nouvel animal, avec son nom et son espèce", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-new-pet"));
        type("editor-new-pet-name", " Zorro ");
        type("editor-new-pet-species", "cat");
        type("editor-grams", "120");
        save();

        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({ pet_ids: [], quantity_per_meal: 120 }),
            { name: "Zorro", species: "cat" },
        );
    });

    it("un nouvel animal sans nom ne compte pas comme un animal", () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-new-pet"));
        type("editor-grams", "120");
        save();

        expect(screen.getByText("Indiquez qui mange.")).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it("dans un foyer sans animal, demande tout de suite le nom du premier", () => {
        create(vi.fn(), vi.fn(), []);

        expect(screen.getByTestId("editor-new-pet-name")).toBeInTheDocument();
    });

    it("n'a ni ordre, ni suspension, ni historique", () => {
        create();

        expect(screen.queryByTestId("editor-up")).not.toBeInTheDocument();
        expect(screen.queryByTestId("editor-suspend")).not.toBeInTheDocument();
    });
});

describe("modifier un menu", () => {
    const marley = paperLines()[1];

    const edit = (props: Partial<React.ComponentProps<typeof LineEditor>> = {}) => {
        const handlers = { onSave: vi.fn(), onClose: vi.fn(), onMove: vi.fn(), onToggleActive: vi.fn() };
        render(<LineEditor line={marley} pets={pets} canMoveUp canMoveDown {...handlers} {...props} />);
        return handlers;
    };

    it("reprend les animaux, les repas, la quantité, l'aliment et la note de la ligne", () => {
        edit({ line: { ...marley, note: "Séparer" } });

        expect(screen.getByRole("dialog", { name: "Modifier le menu" })).toBeInTheDocument();
        expect(screen.getByTestId("editor-pet-3")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-pet-4")).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByTestId("editor-slot-morning")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-slot-noon")).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByTestId("editor-grams")).toHaveValue("220");
        expect(screen.getByTestId("editor-food-patee")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-note")).toHaveValue("Séparer");
    });

    it("montre le nom d'un aliment qui n'est ni croquettes ni pâtée", () => {
        edit({ line: makeLine({ pets: [3], label: "Marley", slots: ["morning"], grams: 30, food: "Thon" }) });

        expect(screen.getByTestId("editor-food-other")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-food-name")).toHaveValue("Thon");
    });

    it("ne propose pas de créer un animal", () => {
        edit();

        expect(screen.queryByTestId("editor-new-pet")).not.toBeInTheDocument();
    });

    it("envoie le menu modifié", () => {
        const { onSave } = edit();

        type("editor-grams", "250");
        fireEvent.click(screen.getByTestId("editor-slot-morning"));
        save();

        expect(onSave).toHaveBeenCalledWith(
            {
                pet_ids: [3],
                meal_slots: ["evening"],
                food_type: "Pâtée",
                quantity_per_meal: 250,
                note: null,
            },
            undefined,
        );
    });

    it("monte et descend la ligne", () => {
        const { onMove } = edit();

        fireEvent.click(screen.getByTestId("editor-up"));
        fireEvent.click(screen.getByTestId("editor-down"));

        expect(onMove.mock.calls).toEqual([[-1], [1]]);
    });

    it("ne laisse pas monter la première ligne ni descendre la dernière", () => {
        edit({ canMoveUp: false, canMoveDown: false });

        expect(screen.getByTestId("editor-up")).toBeDisabled();
        expect(screen.getByTestId("editor-down")).toBeDisabled();
    });

    it("suspend le menu et ferme, sans rien enregistrer d'autre", () => {
        const { onToggleActive, onClose, onSave } = edit();

        expect(screen.getByTestId("editor-suspend")).toHaveTextContent("Suspendre ce menu");
        fireEvent.click(screen.getByTestId("editor-suspend"));

        expect(onToggleActive).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onSave).not.toHaveBeenCalled();
    });

    it("propose de reprendre un menu suspendu", () => {
        edit({ line: { ...marley, is_active: false } });

        expect(screen.getByTestId("editor-suspend")).toHaveTextContent("Reprendre ce menu");
    });

    it("raconte ce qui a changé dans les menus de la ligne, par qui", async () => {
        const changes: MenuChange[] = [
            { id: "c1", meal_slot: "evening", field: "quantity", old_value: "220", new_value: "250", by: "Camille", at: new Date().toISOString() },
            { id: "c2", meal_slot: null, field: "is_active", old_value: "1", new_value: "0", by: "Alex", at: new Date().toISOString() },
            { id: "c3", meal_slot: "morning", field: "created", old_value: null, new_value: "220 g de Pâtée", by: "Camille", at: new Date().toISOString() },
        ];
        const loadChanges = vi.fn().mockResolvedValue(changes);
        edit({ loadChanges });

        const history = await screen.findByTestId("editor-history");
        expect(loadChanges).toHaveBeenCalledWith([5, 6]);
        const told = [...history.querySelectorAll("li")].map((item) =>
            (item.textContent ?? "").replace(/\s+/g, " "),
        );
        expect(told[0]).toContain("Quantité (soir) : 220 g → 250 g, par Camille, aujourd'hui à ");
        expect(told[1]).toContain("Menu suspendu, par Alex, aujourd'hui");
        expect(told[2]).toContain("Menu créé (matin) : 220 g de Pâtée, par Camille");
    });

    it("se passe d'historique quand il ne peut pas être lu", async () => {
        const loadChanges = vi.fn().mockRejectedValue(new Error("Network Error"));
        edit({ loadChanges });

        await waitFor(() => expect(loadChanges).toHaveBeenCalled());
        expect(screen.queryByTestId("editor-history")).not.toBeInTheDocument();
    });
});

describe("le menu d'un seul animal, depuis sa fiche", () => {
    const marley = pets[2];

    it("ne demande pas qui mange et enregistre pour cet animal", () => {
        const onSave = vi.fn();
        render(<LineEditor pets={pets} forPet={marley} onClose={vi.fn()} onSave={onSave} />);

        expect(screen.getByTestId("editor-for-pet")).toHaveTextContent("Pour Marley");
        expect(screen.queryByTestId("editor-pets")).not.toBeInTheDocument();
        expect(screen.queryByTestId("editor-new-pet")).not.toBeInTheDocument();
        expect(screen.getByTestId("editor-save")).toHaveTextContent("Ajouter au menu de Marley");
        type("editor-grams", "90");
        save();

        expect(onSave).toHaveBeenCalledWith(
            { pet_ids: [3], meal_slots: ["morning", "evening"], food_type: "Croquettes", quantity_per_meal: 90, note: null },
            undefined,
        );
    });

    it("ne propose pas de changer l'ordre de la feuille", () => {
        const line = paperLines()[1];
        render(<LineEditor line={line} pets={pets} forPet={marley} onClose={vi.fn()} onSave={vi.fn()} onToggleActive={vi.fn()} />);

        expect(screen.queryByTestId("editor-up")).not.toBeInTheDocument();
        expect(screen.queryByTestId("editor-down")).not.toBeInTheDocument();
        expect(screen.getByTestId("editor-suspend")).toBeInTheDocument();
    });
});
