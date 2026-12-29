import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { MenuPayload, Sheet } from "@gastonapp/shared/types/sheet";
import PetMenuTab from "../../components/Pets/PetMenuTab";
import { loadCachedSheet } from "../../utils/sheetStore";
import { makeLine, makeSheet } from "../sheet/fixtures";

const api = vi.hoisted(() => ({
    getSheet: vi.fn(),
    saveMenu: vi.fn(),
    check: vi.fn(),
    uncheck: vi.fn(),
    changes: vi.fn(),
    getSettings: vi.fn(),
    updateSettings: vi.fn(),
    createPet: vi.fn(),
    getFoods: vi.fn(),
    addFood: vi.fn(),
}));

vi.mock("../../services/SheetService", () => ({
    sheetService: api,
    isNetworkError: (error: { response?: unknown }) => error?.response === undefined,
    apiErrorMessage: (_error: unknown, fallback: string) => fallback,
}));
vi.mock("../../contexts/AuthContext", () => ({
    useAuthContext: () => ({ user: { name: "Camille" } }),
}));
vi.mock("../../components/Sheet/VoiceSheet", () => ({
    default: ({
        onDone,
        examples,
        closeLabel,
    }: {
        onDone: () => void;
        examples?: string[];
        closeLabel?: string;
    }) => (
        <div data-testid="voice-sheet" data-close-label={closeLabel}>
            {examples?.map((example) => <span key={example}>{example}</span>)}
            <button type="button" data-testid="voice-done" onClick={onDone}>
                fait
            </button>
        </div>
    ),
}));


const ZORRO = 17;

const croquettes = (extra = {}) =>
    makeLine({
        pets: [ZORRO],
        label: "Zorro",
        slots: ["morning"],
        grams: 120,
        food: "Croquettes",
        firstSchedule: 40,
        extra,
    });

const serve = (lines = [croquettes()]): { sheet: Sheet } => {
    const state = { sheet: makeSheet(lines) };
    api.getSheet.mockImplementation(async () => state.sheet);
    return state;
};

const open = async () => {
    render(
        <MemoryRouter>
            <PetMenuTab petId={ZORRO} petName="Zorro" species="dog" />
        </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByTestId("pet-menu")).toHaveAttribute("data-status", "ready"));
};

describe("onglet Alimentation de la fiche d'un animal", () => {
    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
        api.saveMenu.mockResolvedValue(undefined);
        api.changes.mockResolvedValue([]);
        api.getFoods.mockResolvedValue([
            { id: 1, name: "Croquettes", brand: null, type: "croquettes", key: "croquettes" },
            { id: 2, name: "Pâtée", brand: null, type: "patee", key: "patee" },
        ]);
    });

    it("lit le menu de l'animal dans la feuille, sans toucher à la feuille gardée sur l'appareil", async () => {
        serve();
        await open();

        expect(api.getSheet).toHaveBeenCalledWith(undefined, ZORRO);
        expect(loadCachedSheet()).toBeNull();
    });

    it("montre quoi, combien et à quel repas", async () => {
        serve([
            makeLine({
                pets: [ZORRO],
                label: "Zorro",
                slots: ["morning", "evening"],
                grams: 120,
                food: "Croquettes",
                firstSchedule: 40,
                extra: { note: "Dans le garage" },
            }),
        ]);
        await open();

        const line = screen.getByTestId("pet-menu-line");
        expect(screen.getByRole("heading", { name: "Le menu de Zorro" })).toBeInTheDocument();
        expect(within(line).getByTestId("pet-menu-food")).toHaveTextContent("Croquettes");
        expect(within(line).getByTestId("pet-menu-meal-morning")).toHaveTextContent(/Matin\s*120\sg/);
        expect(within(line).getByTestId("pet-menu-meal-evening")).toHaveTextContent(/Soir\s*120\sg/);
        expect(within(line).getByTestId("pet-menu-daily")).toHaveTextContent(/240\sg/);
        expect(within(line).getByTestId("pet-menu-note")).toHaveTextContent("Dans le garage");
        expect(line).toHaveAttribute("data-active", "true");
        expect(screen.queryByTestId("pet-menu-suspended")).not.toBeInTheDocument();
    });

    it("affiche la quantité au centième près, comme la feuille", async () => {
        serve([
            makeLine({ pets: [ZORRO], label: "Zorro", slots: ["morning"], grams: 6.25, food: "Croquettes", firstSchedule: 40 }),
        ]);
        await open();

        expect(screen.getByTestId("pet-menu-quantity")).toHaveTextContent(/^6,25\sg$/);
    });

    it("un animal qui a deux aliments a deux menus et un total par jour", async () => {
        serve([
            croquettes(),
            makeLine({ pets: [ZORRO], label: "Zorro", slots: ["evening"], grams: 80, food: "Pâtée", firstSchedule: 41 }),
        ]);
        await open();

        expect(screen.getAllByTestId("pet-menu-food").map((item) => item.textContent)).toEqual(["Croquettes", "Pâtée"]);
        expect(screen.getByTestId("pet-menu-total")).toHaveTextContent(/200\sg par jour/);
    });

    it("dit qu'un menu est suspendu, le range après les autres et propose de le reprendre", async () => {
        const suspended = makeLine({
            pets: [ZORRO],
            label: "Zorro",
            slots: ["morning"],
            grams: 120,
            food: "Croquettes",
            firstSchedule: 40,
            extra: { id: "17:croquettes:s", is_active: false, position: 1 },
        });
        const eaten = makeLine({
            pets: [ZORRO],
            label: "Zorro",
            slots: ["evening"],
            grams: 80,
            food: "Pâtée",
            firstSchedule: 41,
            extra: { position: 2 },
        });
        serve([suspended, eaten]);
        await open();

        const lines = screen.getAllByTestId("pet-menu-line");
        expect(lines.map((line) => line.getAttribute("data-active"))).toEqual(["true", "false"]);
        expect(within(lines[1]).getByTestId("pet-menu-suspended")).toHaveTextContent("Suspendu");
        expect(within(lines[1]).getByTestId("pet-menu-quantity")).toHaveTextContent(/120\sg/);
        expect(screen.queryByTestId("pet-menu-total")).not.toBeInTheDocument();

        fireEvent.click(within(lines[1]).getByTestId("pet-menu-resume"));

        await waitFor(() => expect(api.saveMenu).toHaveBeenCalledTimes(1));
        const payload = api.saveMenu.mock.calls[0][0] as MenuPayload;
        expect(payload).toMatchObject({ pet_ids: [ZORRO], meal_slots: ["morning"], is_active: true, replaces: [40] });
    });

    it("un animal sans menu : un état vide clair, avec de quoi le créer ou le dicter", async () => {
        serve([]);
        await open();

        const empty = screen.getByTestId("pet-menu-empty");
        expect(empty).toHaveTextContent("Zorro n'a pas encore de menu");
        expect(within(empty).getByTestId("pet-menu-create")).toHaveTextContent("Créer son menu");
        expect(within(empty).getByTestId("pet-menu-dictate")).toHaveTextContent("Dicter son menu");
        expect(screen.queryByTestId("pet-menu-lines")).not.toBeInTheDocument();
    });

    it("crée le menu pour cet animal seulement, sans demander qui mange", async () => {
        const state = serve([]);
        api.saveMenu.mockImplementation(async () => {
            state.sheet = makeSheet([croquettes()]);
        });
        await open();

        fireEvent.click(screen.getByTestId("pet-menu-create"));
        expect(screen.getByTestId("editor-for-pet")).toHaveTextContent("Pour Zorro");
        expect(screen.queryByTestId("editor-new-pet")).not.toBeInTheDocument();
        fireEvent.click(screen.getByTestId("editor-slot-evening"));
        fireEvent.change(screen.getByTestId("editor-grams"), { target: { value: "120" } });
        fireEvent.click(screen.getByTestId("editor-save"));

        await waitFor(() =>
            expect(api.saveMenu).toHaveBeenCalledWith({
                version: 2,
                pet_ids: [ZORRO],
                meal_slots: ["morning"],
                food_type: "Croquettes",
                group_quantity: 120,
                notes: null,
            }),
        );
        expect(await screen.findByTestId("pet-menu-quantity")).toHaveTextContent(/120\sg/);
        expect(api.getSheet).toHaveBeenLastCalledWith(undefined, ZORRO);
    });

    it("modifie le menu avec l'écran de la feuille, pour cet animal seulement", async () => {
        serve();
        await open();

        fireEvent.click(screen.getByTestId("pet-menu-edit"));
        expect(screen.getByRole("dialog", { name: "Modifier le menu" })).toBeInTheDocument();
        expect(screen.queryByTestId("editor-up")).not.toBeInTheDocument();
        fireEvent.change(screen.getByTestId("editor-grams"), { target: { value: "150" } });
        fireEvent.click(screen.getByTestId("editor-save"));

        await waitFor(() => expect(api.saveMenu).toHaveBeenCalledTimes(1));
        expect(api.saveMenu.mock.calls[0][0]).toMatchObject({
            pet_ids: [ZORRO],
            meal_slots: ["morning"],
            group_quantity: 150,
            replaces: [40],
        });
    });

    it("suspend un menu depuis l'écran de modification", async () => {
        serve();
        await open();

        fireEvent.click(screen.getByTestId("pet-menu-edit"));
        fireEvent.click(screen.getByTestId("editor-suspend"));

        await waitFor(() => expect(api.saveMenu).toHaveBeenCalledTimes(1));
        expect(api.saveMenu.mock.calls[0][0]).toMatchObject({ pet_ids: [ZORRO], is_active: false });
        expect(screen.getByTestId("sheet-notice")).toHaveTextContent("est suspendu");
    });

    it("ouvre la dictée avec des phrases au nom de l'animal, puis relit le menu", async () => {
        const state = serve([]);
        await open();

        fireEvent.click(screen.getByTestId("pet-menu-dictate"));
        const voice = screen.getByTestId("voice-sheet");
        expect(voice).toHaveTextContent("Zorro mange 120 grammes de croquettes le matin");
        expect(voice).toHaveAttribute("data-close-label", "Voir le menu de Zorro");

        state.sheet = makeSheet([croquettes()]);
        fireEvent.click(screen.getByTestId("voice-done"));

        expect(await screen.findByTestId("pet-menu-quantity")).toHaveTextContent(/120\sg/);
    });

    it("dit que le menu n'a pas pu être chargé et propose de réessayer", async () => {
        api.getSheet.mockRejectedValueOnce(Object.assign(new Error("500"), { response: { status: 500 } }));
        render(
            <MemoryRouter>
                <PetMenuTab petId={ZORRO} petName="Zorro" />
            </MemoryRouter>,
        );

        expect(await screen.findByTestId("pet-menu-error")).toHaveTextContent("Le menu n'a pas pu être chargé");
        api.getSheet.mockResolvedValue(makeSheet([croquettes()]));
        fireEvent.click(screen.getByTestId("pet-menu-retry"));

        expect(await screen.findByTestId("pet-menu-quantity")).toHaveTextContent(/120\sg/);
    });
});
