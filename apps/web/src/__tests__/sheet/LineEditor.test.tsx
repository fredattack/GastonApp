import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Food, FoodKind, MenuChange } from "@gastonapp/shared/types/sheet";
import { foodKey } from "@gastonapp/shared/utils/sheet";
import LineEditor from "../../components/Sheet/LineEditor";
import { forgetFoods } from "../../utils/foodStore";
import { demoPets, makeLine, paperLines } from "./fixtures";

const api = vi.hoisted(() => ({ getFoods: vi.fn(), addFood: vi.fn() }));

vi.mock("../../services/SheetService", () => ({ sheetService: api }));

const STARTERS: Food[] = [
    { id: 1, name: "Croquettes", brand: null, type: "croquettes", key: "croquettes" },
    { id: 2, name: "Pâtée", brand: null, type: "patee", key: "patee" },
];

const serveFoods = (extra: Food[] = []) => api.getFoods.mockResolvedValue([...STARTERS, ...extra]);

const food = (id: number, name: string, brand: string | null = null, type: FoodKind = "autre"): Food => ({
    id,
    name,
    brand,
    type,
    key: foodKey(name),
});

beforeEach(() => {
    localStorage.clear();
    forgetFoods();
    api.getFoods.mockReset();
    api.addFood.mockReset();
    serveFoods();
    api.addFood.mockImplementation(async (name: string, brand: string | null, type: FoodKind) =>
        food(99, name, brand, type),
    );
});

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

    it("accepte un aliment au nom libre, et l'ajoute aux aliments du foyer", async () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        fireEvent.click(screen.getByTestId("editor-food-other"));
        type("editor-food-name", " Thon ");
        save();

        await waitFor(() => expect(onSave).toHaveBeenCalled());
        expect(api.addFood).toHaveBeenCalledWith("Thon", null, "patee", null);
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

        expect(screen.getByTestId("editor-food-thon")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTestId("editor-food-thon")).toHaveTextContent("Thon");
        expect(screen.queryByTestId("editor-food-name")).not.toBeInTheDocument();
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

describe("la quantité d'un groupe : par animal, ou pour tout le groupe", () => {
    const cats = paperLines()[5];

    const pick = (...ids: number[]) =>
        ids.forEach((id) => fireEvent.click(screen.getByTestId(`editor-pet-${id}`)));

    const eightCats = () => pick(7, 8, 9, 10, 11, 12, 13, 14);

    it("ne propose pas le choix pour un animal seul", () => {
        create();
        pick(3);

        expect(screen.queryByTestId("editor-quantity-mode")).not.toBeInTheDocument();
        expect(screen.getByLabelText("Grammes par repas")).toBeInTheDocument();
    });

    it("ne propose pas le choix depuis la fiche d'un animal, même si la personne saisit par animal", () => {
        render(
            <LineEditor pets={pets} forPet={pets[2]} quantityMode="pet" onClose={vi.fn()} onSave={vi.fn()} />,
        );

        expect(screen.queryByTestId("editor-quantity-mode")).not.toBeInTheDocument();
        expect(screen.getByLabelText("Grammes par repas")).toBeInTheDocument();
    });

    it("propose le choix dès qu'il y a plusieurs animaux, sur « pour tout le groupe » au départ", () => {
        create();
        pick(3, 4);

        expect(screen.getByRole("radiogroup", { name: "La quantité est donnée" })).toBeInTheDocument();
        expect(screen.getByTestId("editor-mode-group")).toHaveAttribute("aria-checked", "true");
        expect(screen.getByTestId("editor-mode-pet")).toHaveAttribute("aria-checked", "false");
    });

    it("50 g par animal pour 8 animaux : 400 g pour le groupe, et c'est ce qui est enregistré", () => {
        const onSave = vi.fn();
        const onQuantityMode = vi.fn();
        render(<LineEditor pets={pets} onClose={vi.fn()} onSave={onSave} onQuantityMode={onQuantityMode} />);
        eightCats();

        fireEvent.click(screen.getByTestId("editor-mode-pet"));
        expect(onQuantityMode).toHaveBeenCalledWith("pet");
        expect(screen.getByLabelText("Grammes par repas, par animal")).toBeInTheDocument();

        type("editor-grams", "50");
        expect(screen.getByTestId("editor-grams-other")).toHaveTextContent(
            /^Soit 400\sg par repas pour les 8 animaux\.$/,
        );
        save();

        expect(onSave.mock.calls[0][0]).toMatchObject({ quantity_per_meal: 400 });
    });

    it("400 g pour le groupe de 8 : 50 g par animal", () => {
        const { onSave } = create();
        eightCats();

        type("editor-grams", "400");
        expect(screen.getByLabelText("Grammes par repas, pour tout le groupe")).toBeInTheDocument();
        expect(screen.getByTestId("editor-grams-other")).toHaveTextContent(
            /^Soit 50\sg par repas pour chacun des 8 animaux\.$/,
        );
        save();

        expect(onSave.mock.calls[0][0]).toMatchObject({ quantity_per_meal: 400 });
    });

    it("rouvre sur le dernier choix de la personne, avec la quantité dans cette unité", () => {
        render(<LineEditor line={cats} pets={pets} quantityMode="pet" onClose={vi.fn()} onSave={vi.fn()} />);

        expect(screen.getByTestId("editor-mode-pet")).toHaveAttribute("aria-checked", "true");
        expect(screen.getByTestId("editor-grams")).toHaveValue("6,25");
        expect(screen.getByTestId("editor-grams-other")).toHaveTextContent(/^Soit 50\sg par repas pour les 8 animaux\.$/);
    });

    it("changer de choix sans rien saisir garde le même menu : la quantité est convertie", () => {
        render(<LineEditor line={cats} pets={pets} onClose={vi.fn()} onSave={vi.fn()} />);
        expect(screen.getByTestId("editor-grams")).toHaveValue("50");

        fireEvent.click(screen.getByTestId("editor-mode-pet"));
        expect(screen.getByTestId("editor-grams")).toHaveValue("6,25");

        fireEvent.click(screen.getByTestId("editor-mode-group"));
        expect(screen.getByTestId("editor-grams")).toHaveValue("50");
    });

    it("changer de choix après avoir saisi garde le nombre saisi et le lit dans la nouvelle unité", () => {
        const { onSave } = create();
        eightCats();

        type("editor-grams", "50");
        fireEvent.click(screen.getByTestId("editor-mode-pet"));

        expect(screen.getByTestId("editor-grams")).toHaveValue("50");
        expect(screen.getByTestId("editor-grams-other")).toHaveAttribute("data-group", "400");
        save();
        expect(onSave.mock.calls[0][0]).toMatchObject({ quantity_per_meal: 400 });
    });

    it("la quantité calculée suit le nombre d'animaux", () => {
        create();
        pick(7, 8);
        fireEvent.click(screen.getByTestId("editor-mode-pet"));
        type("editor-grams", "12,35");
        expect(screen.getByTestId("editor-grams-other")).toHaveAttribute("data-group", "24.7");

        pick(9);
        expect(screen.getByTestId("editor-grams-other")).toHaveAttribute("data-group", "37.05");
    });

    it("quand le groupe ne se partage pas rond, dit ce qui sera vraiment servi", () => {
        create();
        pick(7, 8, 9);

        type("editor-grams", "100");

        expect(screen.getByTestId("editor-grams-other")).toHaveTextContent(
            /^Soit 33,33\sg par repas pour chacun des 3 animaux\. Au centième près : 99,99\sg en tout\.$/,
        );
    });

    it("un seul animal avec le choix « par animal » retenu : la quantité est la sienne", () => {
        const onSave = vi.fn();
        render(<LineEditor pets={pets} quantityMode="pet" onClose={vi.fn()} onSave={onSave} />);
        pick(3);
        type("editor-grams", "120");
        save();

        expect(screen.queryByTestId("editor-grams-other")).not.toBeInTheDocument();
        expect(onSave.mock.calls[0][0]).toMatchObject({ quantity_per_meal: 120 });
    });
});

describe("les aliments du foyer", () => {
    const royal = food(7, "Royal Canin Medium Adult", "Royal Canin", "croquettes");

    const names = () =>
        Array.from(screen.getByTestId("editor-foods").querySelectorAll("[data-food]")).map(
            (chip) => chip.getAttribute("data-food"),
        );

    it("propose les aliments du foyer, pas seulement croquettes et pâtée", async () => {
        serveFoods([royal, food(8, "Medium Adult", "Hill's")]);
        create();

        expect(await screen.findByTestId("editor-food-royal-canin-medium-adult")).toHaveTextContent(
            /^Royal Canin Medium Adult$/,
        );
        expect(screen.getByTestId("editor-food-medium-adult")).toHaveTextContent("Medium Adult · Hill's");
        expect(names()).toEqual(["Croquettes", "Pâtée", "Royal Canin Medium Adult", "Medium Adult"]);
    });

    it("un aliment du foyer se choisit d'un toucher", async () => {
        serveFoods([royal]);
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        fireEvent.click(await screen.findByTestId("editor-food-royal-canin-medium-adult"));
        save();

        expect(onSave.mock.calls[0][0]).toMatchObject({ food_type: "Royal Canin Medium Adult" });
        expect(api.addFood).not.toHaveBeenCalled();
    });

    it("cherche par nom ou par marque, sans tenir compte de la casse ni des accents", async () => {
        serveFoods([royal, food(8, "Bouchées", "Hill's", "patee")]);
        create();
        await screen.findByTestId("editor-food-bouchees");

        type("editor-food-search", "ROYAL");
        expect(names()).toEqual(["Royal Canin Medium Adult"]);

        type("editor-food-search", "hill");
        expect(names()).toEqual(["Bouchées"]);

        type("editor-food-search", "patee");
        expect(names()).toEqual(["Pâtée"]);
        expect(screen.getByTestId("editor-food-other")).toHaveTextContent("Ajouter un aliment");
    });

    it("une recherche sans résultat propose d'ajouter l'aliment, avec son nom déjà saisi", () => {
        create();

        type("editor-food-search", "Foin de Crau");

        expect(names()).toEqual([]);
        expect(screen.getByTestId("editor-foods-none")).toBeInTheDocument();
        expect(screen.getByTestId("editor-food-other")).toHaveTextContent("Ajouter « Foin de Crau »");

        fireEvent.click(screen.getByTestId("editor-food-other"));
        expect(screen.getByTestId("editor-food-name")).toHaveValue("Foin de Crau");
        expect(screen.getByTestId("editor-food-search")).toHaveValue("");
    });

    it("ajoute un aliment avec sa marque et son type, puis l'utilise pour le menu", async () => {
        const { onSave, onClose } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        fireEvent.click(screen.getByTestId("editor-food-other"));
        type("editor-food-name", "Royal Canin Medium Adult");
        type("editor-food-brand", " Royal Canin ");
        fireEvent.click(screen.getByTestId("editor-food-kind-croquettes"));
        save();

        await waitFor(() => expect(onSave).toHaveBeenCalled());
        expect(api.addFood).toHaveBeenCalledWith("Royal Canin Medium Adult", "Royal Canin", "croquettes", null);
        expect(onSave.mock.calls[0][0]).toMatchObject({ food_type: "Royal Canin Medium Adult" });
        expect(onClose).toHaveBeenCalled();
    });

    it("un nouvel aliment peut porter son conditionnement, facultatif", async () => {
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "400");
        fireEvent.click(screen.getByTestId("editor-food-other"));
        type("editor-food-name", "Boudin de dinde");
        fireEvent.click(screen.getByTestId("editor-food-packages-open"));
        fireEvent.click(screen.getByTestId("editor-food-packages-container-boudin"));
        type("editor-food-packages-size-0", "1000");
        save();

        await waitFor(() => expect(onSave).toHaveBeenCalled());
        expect(api.addFood).toHaveBeenCalledWith("Boudin de dinde", null, expect.any(String), { label: "boudin", sizes: [1000] });
    });

    it("devine le type au nom tant que la personne ne l'a pas choisi", () => {
        create();
        fireEvent.click(screen.getByTestId("editor-food-other"));

        type("editor-food-name", "Sachet fraîcheur");
        expect(screen.getByTestId("editor-food-kind-patee")).toHaveAttribute("aria-checked", "true");

        fireEvent.click(screen.getByTestId("editor-food-kind-autre"));
        type("editor-food-name", "Croquettes light");
        expect(screen.getByTestId("editor-food-kind-autre")).toHaveAttribute("aria-checked", "true");
    });

    it("« dur » quand « Dur » existe déjà : le même aliment, rien n'est ajouté", async () => {
        serveFoods([food(5, "Dur", null, "croquettes")]);
        const { onSave } = create();
        await screen.findByTestId("editor-food-dur");

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        fireEvent.click(screen.getByTestId("editor-food-other"));
        type("editor-food-name", " dur ");

        expect(screen.getByTestId("editor-food-known")).toHaveTextContent("« Dur » est déjà dans vos aliments");
        expect(screen.queryByTestId("editor-food-brand")).not.toBeInTheDocument();
        save();

        expect(onSave.mock.calls[0][0]).toMatchObject({ food_type: "Dur" });
        expect(api.addFood).not.toHaveBeenCalled();
    });

    it("chercher « dur » montre « Dur » et ne propose pas de le recréer", async () => {
        serveFoods([food(5, "Dur", null, "croquettes")]);
        create();
        await screen.findByTestId("editor-food-dur");

        type("editor-food-search", "dur");

        expect(names()).toEqual(["Dur"]);
        expect(screen.getByTestId("editor-food-other")).toHaveTextContent("Ajouter un aliment");
    });

    it("sans réseau, l'aliment saisi part quand même avec le menu", async () => {
        api.addFood.mockRejectedValue(new Error("Network Error"));
        const { onSave } = create();

        fireEvent.click(screen.getByTestId("editor-pet-3"));
        type("editor-grams", "30");
        fireEvent.click(screen.getByTestId("editor-food-other"));
        type("editor-food-name", "Foin");
        save();

        await waitFor(() => expect(onSave).toHaveBeenCalled());
        expect(onSave.mock.calls[0][0]).toMatchObject({ food_type: "Foin" });
    });

    it("sans catalogue joignable, croquettes et pâtée restent proposées", async () => {
        api.getFoods.mockRejectedValue(new Error("Network Error"));
        create();

        await waitFor(() => expect(api.getFoods).toHaveBeenCalled());
        expect(names()).toEqual(["Croquettes", "Pâtée"]);
    });

    it("au-delà de dix aliments, les suivants se cherchent par leur nom", async () => {
        serveFoods(Array.from({ length: 11 }, (_, index) => food(10 + index, `Aliment ${index + 1}`)));
        create();

        expect(await screen.findByTestId("editor-foods-more")).toHaveTextContent("3 autres aliments");
        expect(names()).toHaveLength(10);

        type("editor-food-search", "aliment 11");
        expect(names()).toEqual(["Aliment 11"]);
    });

    it("l'aliment de la ligne reste visible et choisi, même au-delà des dix premiers", async () => {
        serveFoods(Array.from({ length: 11 }, (_, index) => food(10 + index, `Aliment ${index + 1}`)));
        render(
            <LineEditor
                line={makeLine({ pets: [3], label: "Marley", slots: ["morning"], grams: 30, food: "Aliment 11" })}
                pets={pets}
                onClose={vi.fn()}
                onSave={vi.fn()}
            />,
        );

        expect(await screen.findByTestId("editor-food-aliment-11")).toHaveAttribute("aria-pressed", "true");
    });
});
