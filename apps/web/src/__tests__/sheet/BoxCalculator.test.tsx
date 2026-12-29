import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Food } from "@gastonapp/shared/types/sheet";
import BoxCalculator from "../../components/Sheet/BoxCalculator";
import TotalsBar from "../../components/Sheet/TotalsBar";
import { commitFoods, forgetFoods } from "../../utils/foodStore";
import { makeLine } from "./fixtures";
import { openingServer } from "./openingServer";

const sheetApi = vi.hoisted(() => ({ getFoods: vi.fn(), addFood: vi.fn(), setFoodPackages: vi.fn() }));
const comfortApi = vi.hoisted(() => ({ stock: vi.fn(), setOpened: vi.fn(), openingPlan: vi.fn() }));

vi.mock("../../services/SheetService", () => ({
    sheetService: sheetApi,
    apiErrorMessage: (_: unknown, fallback: string) => fallback,
}));
vi.mock("../../services/ComfortService", () => ({ comfortService: comfortApi }));

const catalog: Food[] = [
    { id: 1, name: "Croquettes", brand: null, type: "croquettes", key: "croquettes", packages: { label: "boudin", sizes: [1000] } },
    { id: 2, name: "Pâtée", brand: null, type: "patee", key: "patee", packages: { label: "boîte", sizes: [800] } },
    { id: 3, name: "Thon", brand: null, type: "patee", key: "thon", packages: null },
];

const lines = [
    makeLine({ pets: [1, 2], label: "Chiens", slots: ["morning", "evening"], grams: 2150, food: "Pâtée" }),
    makeLine({ pets: [3], label: "Athos", slots: ["morning", "evening"], grams: 1450, food: "Croquettes" }),
    makeLine({ pets: [4], label: "Mina", slots: ["evening"], grams: 120, food: "Thon" }),
    makeLine({ pets: [5], label: "Lapin", slots: ["morning"], grams: 2, food: "Foin", extra: { unit: "poignée" } }),
];

const serve = (served: typeof lines, stored: Record<string, number> = {}) =>
    comfortApi.openingPlan.mockImplementation(openingServer(served, catalog, stored));

const open = async (slot: "morning" | "evening" = "morning") => {
    render(<BoxCalculator slots={["morning", "evening"]} initialSlot={slot} onClose={vi.fn()} />);
    await screen.findByTestId("box-save");
};

const result = (key: string) => screen.getByTestId(`box-result-${key}`);

const shows = (testId: string, text: string) =>
    waitFor(() => expect(screen.getByTestId(testId).textContent).toContain(text));

const reads = (testId: string, text: string) =>
    waitFor(() => expect(screen.getByTestId(testId).textContent).toBe(text));

beforeEach(() => {
    localStorage.clear();
    forgetFoods();
    commitFoods(catalog);
    sheetApi.getFoods.mockResolvedValue(catalog);
    sheetApi.setFoodPackages.mockReset();
    comfortApi.stock.mockResolvedValue([]);
    comfortApi.setOpened.mockReset().mockResolvedValue([]);
    comfortApi.openingPlan.mockReset();
    serve(lines);
});

describe("la ligne des totaux", () => {
    it("porte le bouton seulement quand l'écran des repas le demande", () => {
        const totals = { by_food: [{ key: "patee", food_type: "Pâtée", unit: "g", quantity: 100 }], all: 100 };
        const { rerender } = render(<TotalsBar totals={totals} />);
        expect(screen.queryByTestId("totals-calculate")).toBeNull();

        const onCalculate = vi.fn();
        rerender(<TotalsBar totals={totals} onCalculate={onCalculate} />);
        fireEvent.click(screen.getByTestId("totals-calculate"));
        expect(onCalculate).toHaveBeenCalled();
        expect(screen.getByTestId("total-patee").textContent).toBe("100\u00a0g");
    });
});

describe("quoi sortir pour ce repas", () => {
    it("demande le calcul au serveur pour le repas affiché", async () => {
        await open("evening");
        expect(comfortApi.openingPlan).toHaveBeenCalledWith(expect.objectContaining({ slots: ["evening"] }));
    });

    it("l'exemple de Fred : 2 boîtes, restera 50 g ; 2 boudins, restera 850 g", async () => {
        await open();
        fireEvent.change(screen.getByTestId("box-opened-patee"), { target: { value: "600" } });
        fireEvent.change(screen.getByTestId("box-opened-croquettes"), { target: { value: "300" } });

        await reads("box-need-patee", "2150\u00a0g");
        await shows("box-result-patee", "Sortir 2\u00a0boîtes de 800\u00a0g");
        await shows("box-result-patee", "Restera 50\u00a0g après le repas");
        await shows("box-result-croquettes", "Sortir 2\u00a0boudins de 1\u00a0kg");
        await shows("box-result-croquettes", "Restera 850\u00a0g après le repas");
        expect(comfortApi.openingPlan).toHaveBeenLastCalledWith(
            expect.objectContaining({
                opened: expect.arrayContaining([
                    { key: "patee", quantity: 600 },
                    { key: "croquettes", quantity: 300 },
                ]),
            }),
        );
    });

    it("part du repas de l'onglet affiché, et la journée donne le total du jour", async () => {
        await open("evening");
        expect(screen.queryByTestId("box-food-foin|poignée")).toBeNull();
        expect(screen.getByTestId("box-need-thon").textContent).toBe("120\u00a0g");

        fireEvent.click(screen.getByTestId("box-scope-day"));
        await reads("box-need-patee", "4300\u00a0g");
        expect(screen.getByTestId("box-need-thon").textContent).toBe("120\u00a0g");
    });

    it("une ligne qui n'est pas en grammes est montrée sans calcul", async () => {
        await open();
        const row = screen.getByTestId("box-food-foin|poignée");
        expect(within(row).getByTestId("box-no-calc-foin|poignée").textContent).toContain("poignée");
        expect(within(row).queryByTestId("box-opened-foin|poignée")).toBeNull();
    });

    it("préremplit le reste ouvert gardé par le foyer", async () => {
        serve(lines, { patee: 600 });
        await open();
        await waitFor(() => expect((screen.getByTestId("box-opened-patee") as HTMLInputElement).value).toBe("600"));
        expect(result("patee").textContent).toContain("2\u00a0boîtes");
    });

    it("sans conditionnement, les grammes à prendre ; la taille saisie calcule aussitôt et est gardée", async () => {
        sheetApi.setFoodPackages.mockImplementation(async (id: number, packages: Food["packages"]) => ({ ...catalog[2], id, packages }));
        const onClose = vi.fn();
        render(<BoxCalculator slots={["morning", "evening"]} initialSlot="evening" onClose={onClose} />);
        await shows("box-result-thon", "120\u00a0g à prendre");

        fireEvent.click(screen.getByTestId("box-pack-thon"));
        fireEvent.click(screen.getByTestId("box-packages-thon-container-sachet"));
        fireEvent.change(screen.getByTestId("box-packages-thon-size-0"), { target: { value: "85" } });
        await shows("box-result-thon", "Sortir 2\u00a0sachets de 85\u00a0g");
        await shows("box-result-thon", "Restera 50\u00a0g");

        fireEvent.click(screen.getByTestId("box-save"));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(sheetApi.setFoodPackages).toHaveBeenCalledWith(3, { label: "sachet", sizes: [85] });
        expect(comfortApi.setOpened).toHaveBeenCalledWith(
            expect.arrayContaining([
                { food_type: "Thon", quantity: 50 },
                { food_type: "Pâtée", quantity: 250 },
                { food_type: "Croquettes", quantity: 550 },
            ]),
        );
    });

    it("deux tailles : la combinaison au plus petit surplus", async () => {
        await open("evening");
        fireEvent.click(screen.getByTestId("box-pack-patee"));
        fireEvent.click(screen.getByTestId("box-packages-patee-add-size"));
        fireEvent.change(screen.getByTestId("box-packages-patee-size-0"), { target: { value: "600" } });
        fireEvent.change(screen.getByTestId("box-packages-patee-size-1"), { target: { value: "800" } });
        fireEvent.change(screen.getByTestId("box-opened-patee"), { target: { value: "1000" } });
        await shows("box-result-patee", "Sortir 2\u00a0boîtes de 600\u00a0g");
    });

    it("le reste suffit : rien à ouvrir", async () => {
        await open();
        fireEvent.change(screen.getByTestId("box-opened-croquettes"), { target: { value: "1500" } });
        await shows("box-result-croquettes", "Rien à ouvrir");
        await shows("box-result-croquettes", "Restera 50\u00a0g");
    });

    it("dit quand l'enregistrement échoue et reste ouverte", async () => {
        comfortApi.setOpened.mockRejectedValue(new Error("Network Error"));
        const onClose = vi.fn();
        render(<BoxCalculator slots={["morning"]} initialSlot="morning" onClose={onClose} />);
        fireEvent.click(await screen.findByTestId("box-save"));
        await screen.findByTestId("box-error");
        expect(onClose).not.toHaveBeenCalled();
    });

    it("dit quand le calcul est impossible", async () => {
        comfortApi.openingPlan.mockRejectedValue(new Error("Network Error"));
        render(<BoxCalculator slots={["morning"]} initialSlot="morning" onClose={vi.fn()} />);
        await screen.findByTestId("box-plan-error");
        expect(screen.queryByTestId("box-save")).toBeNull();
    });
});

describe("quoi sortir pour plusieurs repas (D-84)", () => {
    const day = [
        makeLine({ pets: [1], label: "Marley", slots: ["morning"], grams: 700, food: "Pâtée" }),
        makeLine({ pets: [2], label: "Pepper", slots: ["noon"], grams: 300, food: "Pâtée" }),
        makeLine({ pets: [3], label: "Salt", slots: ["evening"], grams: 500, food: "Pâtée" }),
        makeLine({ pets: [4], label: "Athos", slots: ["morning", "evening"], grams: 400, food: "Croquettes" }),
        makeLine({ pets: [5], label: "Porthos", slots: ["evening"], grams: 500, food: "Croquettes" }),
    ];
    const openDay = async (slot: "morning" | "noon" | "evening") => {
        serve(day);
        render(<BoxCalculator slots={["morning", "noon", "evening"]} initialSlot={slot} onClose={vi.fn()} />);
        await screen.findByTestId("box-save");
    };
    const fill = () => fireEvent.change(screen.getByTestId("box-opened-patee"), { target: { value: "100" } });
    const chip = (slot: string) => screen.getByTestId(`box-scope-${slot}`);

    it.each([
        { start: "morning", add: [], title: "ce repas", patee: ["700", "1\u00a0boîte de 800", "200\u00a0g après le repas"], croquettes: ["400", "1\u00a0boudin de 1\u00a0kg", "600\u00a0g après le repas"] },
        { start: "noon", add: [], title: "ce repas", patee: ["300", "1\u00a0boîte de 800", "600\u00a0g après le repas"], croquettes: null },
        { start: "evening", add: [], title: "ce repas", patee: ["500", "1\u00a0boîte de 800", "400\u00a0g après le repas"], croquettes: ["900", "1\u00a0boudin de 1\u00a0kg", "100\u00a0g après le repas"] },
        { start: "morning", add: ["evening"], title: "ces repas", patee: ["1200", "2\u00a0boîtes de 800", "500\u00a0g après ces repas"], croquettes: ["1300", "2\u00a0boudins de 1\u00a0kg", "700\u00a0g après ces repas"] },
        { start: "noon", add: ["morning", "evening"], title: "ces repas", patee: ["1500", "2\u00a0boîtes de 800", "200\u00a0g après ces repas"], croquettes: ["1300", "2\u00a0boudins de 1\u00a0kg", "700\u00a0g après ces repas"] },
    ] as const)("$start + $add : besoin et à sortir justes", async ({ start, add, title, patee, croquettes }) => {
        await openDay(start);
        add.forEach((slot) => fireEvent.click(chip(slot)));
        fill();

        expect(screen.getByTestId("box-calculator").textContent).toContain(`Quoi sortir pour ${title} ?`);
        await reads("box-need-patee", `${patee[0]}\u00a0g`);
        await shows("box-result-patee", `Sortir ${patee[1]}`);
        await shows("box-result-patee", `Restera ${patee[2]}`);
        if (croquettes) {
            await reads("box-need-croquettes", `${croquettes[0]}\u00a0g`);
            await shows("box-result-croquettes", `Sortir ${croquettes[1]}`);
            await shows("box-result-croquettes", `Restera ${croquettes[2]}`);
        } else {
            expect(screen.queryByTestId("box-food-croquettes")).toBeNull();
        }
    });

    it("à l'ouverture, seul le repas affiché est allumé ; « Toute la journée » allume les trois", async () => {
        await openDay("noon");
        expect(chip("morning").getAttribute("aria-checked")).toBe("false");
        expect(chip("noon").getAttribute("aria-checked")).toBe("true");
        expect(chip("evening").getAttribute("aria-checked")).toBe("false");
        expect(chip("day").getAttribute("aria-checked")).toBe("false");

        fireEvent.click(chip("day"));
        ["morning", "noon", "evening", "day"].forEach((slot) => expect(chip(slot).getAttribute("aria-checked")).toBe("true"));
        await reads("box-need-patee", "1500\u00a0g");
        await reads("box-need-croquettes", "1300\u00a0g");
    });

    it("le dernier repas allumé ne s'éteint pas ; un repas se rallume et s'éteint seul", async () => {
        await openDay("morning");
        fireEvent.click(chip("morning"));
        expect(chip("morning").getAttribute("aria-checked")).toBe("true");
        await reads("box-need-patee", "700\u00a0g");

        fireEvent.click(chip("evening"));
        fireEvent.click(chip("morning"));
        expect(chip("morning").getAttribute("aria-checked")).toBe("false");
        await reads("box-need-patee", "500\u00a0g");
        expect(screen.getByTestId("box-calculator").textContent).toContain("Quoi sortir pour ce repas ?");
    });

    it("garde le reste calculé sur la somme des repas choisis", async () => {
        const onClose = vi.fn();
        serve(day);
        render(<BoxCalculator slots={["morning", "noon", "evening"]} initialSlot="morning" onClose={onClose} />);
        await screen.findByTestId("box-save");
        fireEvent.click(chip("evening"));
        fill();
        await shows("box-result-patee", "Restera 500\u00a0g");
        await shows("box-result-croquettes", "Restera 700\u00a0g");
        fireEvent.click(screen.getByTestId("box-save"));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(comfortApi.setOpened).toHaveBeenCalledWith(
            expect.arrayContaining([
                { food_type: "Pâtée", quantity: 500 },
                { food_type: "Croquettes", quantity: 700 },
            ]),
        );
    });
});
