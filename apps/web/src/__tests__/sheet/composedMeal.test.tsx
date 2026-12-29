import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Food, SheetLine } from "@gastonapp/shared/types/sheet";
import { dueReminder } from "@gastonapp/shared/utils/sheet";
import LineEditor from "../../components/Sheet/LineEditor";
import SheetRow from "../../components/Sheet/SheetRow";
import { forgetFoods } from "../../utils/foodStore";
import { applyPending, menuPayload } from "../../utils/sheetStore";
import { demoPets, makeLine, makeSheet } from "./fixtures";

const api = vi.hoisted(() => ({ getFoods: vi.fn(), addFood: vi.fn() }));

vi.mock("../../services/SheetService", () => ({ sheetService: api }));

const FOODS: Food[] = [
    { id: 1, name: "Croquettes", brand: null, type: "croquettes", key: "croquettes" },
    { id: 2, name: "Pâtée", brand: null, type: "patee", key: "patee" },
    { id: 3, name: "Thon", brand: null, type: "autre", key: "thon" },
];

beforeEach(() => {
    localStorage.clear();
    forgetFoods();
    api.getFoods.mockReset();
    api.getFoods.mockResolvedValue(FOODS);
});

const LEWIS = 5;

const lewisCroquettes = (): SheetLine => {
    const line = makeLine({ pets: [LEWIS], label: "Lewis", slots: ["morning"], grams: 50, food: "Croquettes", firstSchedule: 501 });
    line.meals[0].pets = [{ pet_id: LEWIS, name: "Lewis", schedule_id: 501, done: false, unfinished: false, log_id: null }];
    return line;
};

const lewisPatee = (): SheetLine => {
    const line = makeLine({ pets: [LEWIS], label: "Lewis", slots: ["morning"], grams: 50, food: "Pâtée", firstSchedule: 502 });
    line.meals[0].pets = [{ pet_id: LEWIS, name: "Lewis", schedule_id: 502, done: false, unfinished: false, log_id: null }];
    line.meals[0].check_with = "Croquettes";
    return line;
};

const type = (testId: string, value: string, index = 0) =>
    fireEvent.change(screen.getAllByTestId(testId)[index], { target: { value } });

describe("repas composé : l'éditeur", () => {
    it("compose un repas de plusieurs aliments, chacun avec ses grammes, en un seul envoi", async () => {
        const onSave = vi.fn();
        render(<LineEditor pets={demoPets()} onClose={vi.fn()} onSave={onSave} />);
        await waitFor(() => expect(api.getFoods).toHaveBeenCalled());

        fireEvent.click(screen.getByTestId(`editor-pet-${LEWIS}`));
        fireEvent.click(screen.getByTestId("editor-slot-evening"));
        type("editor-grams", "50");
        fireEvent.click(screen.getByTestId("editor-add-portion"));
        type("editor-portion-food", "patee");
        type("editor-portion-grams", "40");
        fireEvent.click(screen.getByTestId("editor-save"));

        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({
                pet_ids: [LEWIS],
                meal_slots: ["morning"],
                food_type: "Croquettes",
                quantity_per_meal: 50,
                portions: [{ food_type: "Pâtée", quantity_per_meal: 40 }],
            }),
            undefined,
        );
    });

    it("refuse deux fois le même aliment, ou un aliment ajouté sans grammes", async () => {
        const onSave = vi.fn();
        render(<LineEditor pets={demoPets()} onClose={vi.fn()} onSave={onSave} />);
        await waitFor(() => expect(api.getFoods).toHaveBeenCalled());
        fireEvent.click(screen.getByTestId(`editor-pet-${LEWIS}`));
        type("editor-grams", "50");
        fireEvent.click(screen.getByTestId("editor-add-portion"));
        type("editor-portion-food", "croquettes");
        type("editor-portion-grams", "10");
        fireEvent.click(screen.getByTestId("editor-save"));
        expect(screen.getByText("Le même aliment apparaît deux fois dans ce repas.")).toBeInTheDocument();

        type("editor-portion-food", "thon");
        type("editor-portion-grams", "");
        fireEvent.click(screen.getByTestId("editor-save"));
        expect(screen.getByText("Indiquez les grammes de chaque aliment ajouté.")).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it("dit, sans rien remplacer, les aliments que le repas a déjà", async () => {
        render(<LineEditor pets={demoPets()} existing={[lewisCroquettes()]} onClose={vi.fn()} onSave={vi.fn()} />);
        await waitFor(() => expect(api.getFoods).toHaveBeenCalled());
        fireEvent.click(screen.getByTestId(`editor-pet-${LEWIS}`));
        fireEvent.click(screen.getByTestId("editor-slot-evening"));
        fireEvent.click(screen.getByTestId("editor-food-patee"));

        expect(screen.getByTestId("editor-replaces")).toHaveTextContent(
            "Lewis a déjà « Croquettes » au matin : « Pâtée » s'y ajoutera. Pour remplacer, modifiez ce menu.",
        );
    });

    it("refuse de changer une ligne vers un aliment que le repas a déjà sur une autre ligne", async () => {
        const onSave = vi.fn();
        const croquettes = lewisCroquettes();
        render(
            <LineEditor line={croquettes} existing={[croquettes, lewisPatee()]} pets={demoPets()} onClose={vi.fn()} onSave={onSave} />,
        );
        await waitFor(() => expect(api.getFoods).toHaveBeenCalled());

        fireEvent.click(screen.getByTestId("editor-food-patee"));

        expect(screen.getByTestId("editor-food-taken")).toHaveTextContent(
            "Lewis a déjà « Pâtée » au matin. Pour changer sa quantité, modifiez cette ligne-là.",
        );
        fireEvent.click(screen.getByTestId("editor-save"));
        expect(onSave).not.toHaveBeenCalled();
    });
});

describe("repas composé : une case par animal et par repas", () => {
    const row = (line: SheetLine, onToggle = vi.fn()) =>
        render(
            <SheetRow
                line={line}
                slot="morning"
                showChecks
                pending={new Set()}
                onQuantity={vi.fn()}
                onEdit={vi.fn()}
                onToggle={onToggle}
            />,
        );

    it("la ligne du second aliment n'offre pas de seconde case : elle dit avec quoi elle se coche", () => {
        row(lewisPatee());

        expect(screen.queryByTestId("line-check")).not.toBeInTheDocument();
        expect(screen.getByTestId("line-check-with")).toHaveAttribute("data-checked", "false");
        expect(screen.getByTestId("line-checked-with")).toHaveTextContent("avec croquettes");
    });

    it("cocher la case de Lewis coche aussi son second aliment, et décocher les décoche", () => {
        const sheet = makeSheet([lewisCroquettes(), lewisPatee()]);
        const check = {
            kind: "check" as const,
            line_id: sheet.lines[0].id,
            slot: "morning" as const,
            schedule_ids: [501],
            pet_ids: [LEWIS],
            date: sheet.date,
            checked_at: "2026-11-28T07:40:00+01:00",
            by: "Camille",
        };

        const checked = applyPending(sheet, [check]);
        expect(checked.lines.map((line) => !!line.meals[0].check)).toEqual([true, true]);

        const unchecked = applyPending(checked, [{ ...check, kind: "uncheck" as const }]);
        expect(unchecked.lines.map((line) => !!line.meals[0].check)).toEqual([false, false]);
    });

    it("le rappel des repas non cochés compte une case par animal, pas une par aliment", () => {
        const reminder = dueReminder([lewisCroquettes(), lewisPatee()], new Date("2026-11-28T09:45:00+01:00"));

        expect(reminder?.missing).toBe(1);
    });
});

describe("repas composé : la file hors ligne est versionnée", () => {
    const line = lewisCroquettes();

    it("un geste de la règle 2 envoie les aliments en portions, avec la version", () => {
        const payload = menuPayload(
            {
                kind: "update",
                line_id: line.id,
                pet_ids: [LEWIS],
                meal_slots: ["morning"],
                replaces: [501],
                rule: 2,
                draft: { food_type: "Croquettes", quantity_per_meal: 50, portions: [{ food_type: "Thon", quantity_per_meal: 20 }] },
            },
            line,
        );

        expect(payload).toEqual({
            pet_ids: [LEWIS],
            meal_slots: ["morning"],
            replaces: [501],
            version: 2,
            portions: [
                { food_type: "Croquettes", group_quantity: 50 },
                { food_type: "Thon", group_quantity: 20 },
            ],
        });
    });

    it("un geste mis en file avant la règle 2 part sans version : le serveur lui garde l'ancienne règle", () => {
        const payload = menuPayload(
            { kind: "update", line_id: line.id, pet_ids: [LEWIS], meal_slots: ["morning"], replaces: [501], draft: { food_type: "Pâtée" } },
            line,
        );

        expect(payload).toEqual({ pet_ids: [LEWIS], meal_slots: ["morning"], replaces: [501], food_type: "Pâtée" });
    });
});
