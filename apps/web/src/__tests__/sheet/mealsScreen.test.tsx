import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { Food } from "@gastonapp/shared/types/sheet";
import { addedFoodsNotice, foodTakenElsewhere, linesInPetOrder, mealFoods, rowKeys } from "@gastonapp/shared/utils/sheet";
import DeleteMenuSheet from "../../components/Sheet/DeleteMenuSheet";
import LineEditor from "../../components/Sheet/LineEditor";
import LineMenu from "../../components/Sheet/LineMenu";
import PetOrderSheet from "../../components/Sheet/PetOrderSheet";
import { forgetFoods } from "../../utils/foodStore";
import { demoPets, IDS, makeLine, paperLines } from "./fixtures";

const api = vi.hoisted(() => ({ getFoods: vi.fn(), addFood: vi.fn() }));

vi.mock("../../services/SheetService", () => ({ sheetService: api }));

const STARTERS: Food[] = [
    { id: 1, name: "Croquettes", brand: null, type: "croquettes", key: "croquettes" },
    { id: 2, name: "Pâtée", brand: null, type: "patee", key: "patee" },
];

beforeEach(() => {
    localStorage.clear();
    forgetFoods();
    api.getFoods.mockReset();
    api.getFoods.mockResolvedValue(STARTERS);
});

const lineOf = (id: string) => paperLines().find((line) => line.id === id)!;
const suspended = () => ({ ...lineOf(IDS.lewis), is_active: false });

describe("le bouton « ... » d'une ligne", () => {
    const open = (line = lineOf(IDS.marley), onAction = vi.fn()) => {
        render(<LineMenu line={line} onAction={onAction} />);
        fireEvent.click(screen.getByRole("button", { name: `Actions pour ${line.label}` }));
        return onAction;
    };

    const entries = () =>
        within(screen.getByRole("menu")).getAllByRole("menuitem").map((item) => item.textContent);

    it("propose Reprendre en premier pour un menu suspendu, puis Modifier, Dupliquer et Supprimer", () => {
        open(suspended());

        expect(entries()).toEqual([
            "Reprendre",
            "Modifier",
            "Dupliquer",
            "Changer l'ordre des animaux",
            "Supprimer",
        ]);
    });

    it("propose Suspendre et jamais Reprendre pour un menu en service", () => {
        open();

        expect(entries()).toEqual([
            "Modifier",
            "Dupliquer",
            "Suspendre",
            "Changer l'ordre des animaux",
            "Supprimer",
        ]);
    });

    it("dit qu'il ouvre une liste, et la ferme une fois l'action choisie", () => {
        const onAction = open();
        const button = screen.getByTestId("line-menu");
        expect(button).toHaveAttribute("aria-haspopup", "menu");
        expect(button).toHaveAttribute("aria-expanded", "true");

        fireEvent.click(screen.getByTestId("line-menu-duplicate"));

        expect(onAction).toHaveBeenCalledWith("duplicate", expect.objectContaining({ id: IDS.marley }));
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        expect(button).toHaveAttribute("aria-expanded", "false");
    });

    it("se parcourt au clavier et se ferme par Échap, le focus revenant sur « ... »", () => {
        open();
        const menu = screen.getByRole("menu");
        expect(document.activeElement).toBe(screen.getByTestId("line-menu-edit"));

        fireEvent.keyDown(menu, { key: "ArrowDown" });
        expect(document.activeElement).toBe(screen.getByTestId("line-menu-duplicate"));
        fireEvent.keyDown(menu, { key: "ArrowUp" });
        fireEvent.keyDown(menu, { key: "ArrowUp" });
        expect(document.activeElement).toBe(screen.getByTestId("line-menu-delete"));

        fireEvent.keyDown(menu, { key: "Escape" });
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        expect(document.activeElement).toBe(screen.getByTestId("line-menu"));
    });

    it("se ferme quand on touche ailleurs", () => {
        open();
        fireEvent.pointerDown(document.body);
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });

    it("suit son bouton quand la page défile, et ne se ferme que si le bouton sort de l'écran", () => {
        open();
        const button = screen.getByTestId("line-menu");
        const at = (top: number) =>
            vi.spyOn(button, "getBoundingClientRect").mockReturnValue({
                top, bottom: top + 52, left: 300, right: 344, width: 44, height: 52, x: 300, y: top, toJSON: () => ({}),
            });

        at(100);
        act(() => { fireEvent.scroll(document); });
        expect(screen.getByRole("menu").style.top).toBe("158px");

        at(-200);
        act(() => { fireEvent.scroll(document); });
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
});

describe("supprimer un menu", () => {
    it("demande confirmation, dit que les repas cochés partent avec, et propose de suspendre plutôt", async () => {
        const onDelete = vi.fn().mockResolvedValue(true);
        const onSuspend = vi.fn();
        const onClose = vi.fn();
        render(
            <DeleteMenuSheet line={lineOf(IDS.marley)} onClose={onClose} onDelete={onDelete} onSuspend={onSuspend} />,
        );

        const dialog = screen.getByRole("dialog", { name: "Supprimer ce menu ?" });
        expect(dialog).toHaveTextContent("Marley : pâtée");
        expect(dialog).toHaveTextContent("avec les repas déjà cochés");
        expect(onDelete).not.toHaveBeenCalled();

        await act(async () => {
            fireEvent.click(screen.getByTestId("delete-menu-confirm"));
        });

        expect(onDelete).toHaveBeenCalledTimes(1);
        expect(onSuspend).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });

    it("« Suspendre plutôt » suspend sans supprimer", () => {
        const onDelete = vi.fn();
        const onSuspend = vi.fn();
        render(<DeleteMenuSheet line={lineOf(IDS.marley)} onClose={vi.fn()} onDelete={onDelete} onSuspend={onSuspend} />);

        fireEvent.click(screen.getByTestId("delete-menu-suspend"));

        expect(onSuspend).toHaveBeenCalled();
        expect(onDelete).not.toHaveBeenCalled();
    });

    it("Annuler ne supprime rien ; un menu déjà suspendu n'a pas « Suspendre plutôt »", () => {
        const onDelete = vi.fn();
        const onClose = vi.fn();
        render(<DeleteMenuSheet line={suspended()} onClose={onClose} onDelete={onDelete} />);

        expect(screen.queryByTestId("delete-menu-suspend")).not.toBeInTheDocument();
        fireEvent.click(screen.getByTestId("delete-menu-cancel"));

        expect(onClose).toHaveBeenCalled();
        expect(onDelete).not.toHaveBeenCalled();
    });

    it("reste ouvert si la suppression a échoué", async () => {
        const onClose = vi.fn();
        render(
            <DeleteMenuSheet line={lineOf(IDS.marley)} onClose={onClose} onDelete={vi.fn().mockResolvedValue(false)} />,
        );

        await act(async () => {
            fireEvent.click(screen.getByTestId("delete-menu-confirm"));
        });

        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByTestId("delete-menu-confirm")).not.toBeDisabled();
    });
});

describe("l'ordre des animaux", () => {
    const pets = demoPets().slice(0, 4);
    const names = () =>
        within(screen.getByTestId("pet-order-list"))
            .getAllByRole("listitem")
            .map((item) => item.getAttribute("data-pet"));

    it("monte et descend un animal par ses flèches, puis enregistre l'ordre", () => {
        const onSave = vi.fn();
        render(<PetOrderSheet pets={pets} onClose={vi.fn()} onSave={onSave} />);
        const [first, second, third] = pets.map((pet) => pet.name);

        fireEvent.click(screen.getByRole("button", { name: `Descendre ${first}` }));
        expect(names()).toEqual([second, first, third, pets[3].name]);
        expect(screen.getByTestId("pet-order-live")).toHaveTextContent(`${first} : place 2 sur 4.`);

        fireEvent.click(screen.getByRole("button", { name: `Monter ${third}` }));
        expect(names()).toEqual([second, third, first, pets[3].name]);

        fireEvent.click(screen.getByTestId("pet-order-save"));
        expect(onSave).toHaveBeenCalledWith([pets[1].id, pets[2].id, pets[0].id, pets[3].id]);
    });

    it("le premier ne monte pas, le dernier ne descend pas", () => {
        render(<PetOrderSheet pets={pets} onClose={vi.fn()} onSave={vi.fn()} />);

        expect(screen.getByRole("button", { name: `Monter ${pets[0].name}` })).toBeDisabled();
        expect(screen.getByRole("button", { name: `Descendre ${pets[3].name}` })).toBeDisabled();
    });

    it("se déplace au clavier depuis la poignée", () => {
        render(<PetOrderSheet pets={pets} onClose={vi.fn()} onSave={vi.fn()} />);
        const handle = screen.getAllByTestId("pet-order-handle")[0];

        fireEvent.keyDown(handle, { key: "ArrowDown" });
        fireEvent.keyDown(screen.getAllByTestId("pet-order-handle")[1], { key: "ArrowDown" });

        expect(names()).toEqual([pets[1].name, pets[2].name, pets[0].name, pets[3].name]);
    });

    it("se glisse au doigt ou à la souris par la poignée", () => {
        render(<PetOrderSheet pets={pets} onClose={vi.fn()} onSave={vi.fn()} />);
        const rows = within(screen.getByTestId("pet-order-list")).getAllByRole("listitem");
        rows.forEach((row, index) => {
            row.getBoundingClientRect = () =>
                ({ top: index * 60, bottom: index * 60 + 56, height: 56, left: 0, right: 300, width: 300, x: 0, y: index * 60 }) as DOMRect;
        });
        const handle = within(rows[0]).getByTestId("pet-order-handle");
        handle.setPointerCapture = vi.fn();

        fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientY: 20 });
        expect(rows[0].className).toContain("border-feuille-sauge");
        fireEvent.pointerMove(handle, { pointerId: 1, clientY: 150 });
        fireEvent.pointerUp(handle, { pointerId: 1, clientY: 150 });

        expect(names()).toEqual([pets[1].name, pets[2].name, pets[0].name, pets[3].name]);
        expect(screen.getByTestId("pet-order-live")).toHaveTextContent(`${pets[0].name} : place 3 sur 4.`);
    });
});

describe("dupliquer un menu", () => {
    const pets = demoPets();

    it("ouvre l'éditeur prérempli avec le même animal, le même aliment, les mêmes repas et la même quantité", () => {
        render(
            <LineEditor template={lineOf(IDS.marley)} existing={paperLines()} pets={pets} onClose={vi.fn()} onSave={vi.fn()} />,
        );

        expect(screen.getByRole("dialog", { name: "Dupliquer le menu" })).toBeInTheDocument();
        expect(screen.getByTestId("editor-copy-of")).toHaveTextContent("Copie du menu de Marley");
        expect(screen.getByTestId("editor-pet-3")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-slot-morning")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-slot-evening")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-grams")).toHaveValue("220");
        expect(screen.getByTestId("editor-food-patee")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-save")).toHaveTextContent("Ajouter à la feuille");
    });

    it("pour le même animal, dit que l'aliment y est déjà ; pour un autre animal libre, rien", () => {
        render(
            <LineEditor template={lineOf(IDS.marley)} existing={paperLines()} pets={pets} onClose={vi.fn()} onSave={vi.fn()} />,
        );
        expect(screen.getByTestId("editor-replaces")).toHaveTextContent(
            "Marley a déjà « Pâtée » au matin, Marley a déjà « Pâtée » au soir : « Pâtée » y est : sa quantité sera remplacée là où l'aliment est déjà.",
        );

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        fireEvent.click(screen.getByTestId("editor-pet-5"));
        fireEvent.click(screen.getByTestId("editor-slot-morning"));

        expect(screen.queryByTestId("editor-replaces")).not.toBeInTheDocument();
    });

    it("enregistre une copie pour l'animal choisi, sans toucher au menu d'origine", () => {
        const onSave = vi.fn();
        render(
            <LineEditor template={lineOf(IDS.marley)} existing={paperLines()} pets={pets} onClose={vi.fn()} onSave={onSave} />,
        );

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        fireEvent.click(screen.getByTestId("editor-pet-5"));
        fireEvent.click(screen.getByTestId("editor-slot-morning"));
        fireEvent.click(screen.getByTestId("editor-save"));

        expect(onSave).toHaveBeenCalledWith(
            {
                pet_ids: [5],
                meal_slots: ["evening"],
                food_type: "Pâtée",
                quantity_per_meal: 220,
                note: null,
            },
            undefined,
        );
    });
});

describe("outils de l'écran des repas", () => {
    it("une ligne prend la place de son premier animal dans l'ordre du foyer", () => {
        const lines = paperLines();
        const ordered = linesInPetOrder(lines, [6, 15, 3, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 16]);

        expect(ordered.map((line) => line.label)).toEqual([
            "Athos",
            "Mina & Suki",
            "Marley",
            "Pepper & Salt",
            "Pablo",
            "Lewis",
            "8 chats",
        ]);
        expect(ordered.map((line) => line.position)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });

    it("liste tous les aliments déjà donnés au repas, sans les menus suspendus", () => {
        const lines = [
            makeLine({ pets: [5], label: "Lewis", slots: ["morning"], grams: 10, food: "Croquettes", extra: { id: "5:croquettes:a" } }),
            makeLine({ pets: [5], label: "Lewis", slots: ["morning"], grams: 10, food: "Pâtée", extra: { id: "5:patee:a" } }),
            makeLine({ pets: [5], label: "Lewis", slots: ["morning"], grams: 10, food: "Thon", extra: { id: "5:thon:s", is_active: false } }),
        ];
        const present = mealFoods(lines, [5], ["morning", "evening"], [{ id: 5, name: "Lewis" }]);

        expect(present).toEqual([{ pet: "Lewis", slot: "morning", foods: ["Croquettes", "Pâtée"] }]);
        expect(addedFoodsNotice(present, ["Riz"])).toBe(
            "Lewis a déjà « Croquettes » et « Pâtée » au matin : « Riz » s'y ajoutera. Pour remplacer, modifiez ce menu.",
        );
        expect(foodTakenElsewhere(present, ["pâtée"])).toBe(
            "Lewis a déjà « Pâtée » au matin. Pour changer sa quantité, modifiez cette ligne-là.",
        );
        expect(foodTakenElsewhere(mealFoods(lines, [5], ["morning"], [], "5:patee:a"), ["Pâtée"])).toBeNull();
    });

    it("une ligne garde sa clé d'affichage quand elle passe de suspendue à active", () => {
        const suspendedLewis = makeLine({ pets: [5], label: "Lewis", slots: ["morning"], grams: 10, food: "Pâtée", extra: { id: "5:patee:s", is_active: false } });
        const activeLewis = { ...suspendedLewis, id: "5:patee:a", is_active: true };

        expect(rowKeys([suspendedLewis]).get("5:patee:s")).toBe(rowKeys([activeLewis]).get("5:patee:a"));
    });

    it("deux lignes qui ne diffèrent que par leur état gardent des clés distinctes", () => {
        const active = makeLine({ pets: [5], label: "Lewis", slots: ["morning"], grams: 10, food: "Pâtée", extra: { id: "5:patee:a" } });
        const suspended = { ...active, id: "5:patee:s", is_active: false };

        const keys = rowKeys([active, suspended]);

        expect(new Set(keys.values()).size).toBe(2);
    });
});
