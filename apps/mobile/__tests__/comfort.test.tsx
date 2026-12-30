import { historyLabel } from "@gastonapp/shared/utils/comfort";
import type { StockEstimate } from "@gastonapp/shared/api/comfort";
import type { Sheet } from "@gastonapp/shared/types/sheet";
import type { OpeningRow } from "@gastonapp/shared/utils/boxes";
import { DEFAULT_SETTINGS } from "@gastonapp/shared/utils/sheet";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Keyboard } from "react-native";
import { useKeepAwake } from "expo-keep-awake";
import { http } from "@/api/client";
import { open, press, signIn, type } from "../test/app";
import { line, makeSheet, today, user } from "../test/fixtures";

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const put = jest.spyOn(http, "put");
const down = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });

const stockOf = (patch: Partial<StockEstimate> = {}): StockEstimate => ({
    key: "croquettes", food_type: "Croquettes", daily: 400, measured: null, measured_on: null, remaining: null, days_left: null, opened: null, ...patch,
});
const row: OpeningRow = {
    key: "patee", food_key: "patee", food_type: "Pâtée", unit: "g", quantity: 160, food_id: 3, food_type_kind: "wet", packages: { label: "boîte", sizes: [400] }, opened: 100,
    plan: { available: 100, missing: 60, containers: [{ size: 400, count: 1 }], leftover: 340 },
} as unknown as OpeningRow;

const server = { online: true, sheet: makeSheet() as Sheet, stock: [stockOf()] };

beforeEach(async () => {
    jest.clearAllMocks();
    await signIn();
    Object.assign(server, { online: true, sheet: makeSheet(), stock: [stockOf()] });
    get.mockImplementation(async (url) => {
        if (!server.online) throw down();
        if (url === "/auth/user") return { data: user };
        if (url === "/feeding/sheet") return { data: server.sheet };
        if (url === "/feeding/stock") return { data: { stock: server.stock } };
        if (url === "/feeding/sheet/history")
            return {
                data: {
                    days: [
                        { date: today, expected: 6, done: 5, status: "partial", by: ["Jean", "Lou"] },
                        { date: "2026-01-02", expected: 6, done: 0, status: "none", by: [] },
                    ],
                },
            };
        return { data: { members: [], data: [], treatments: [], changes: [], foods: [], appointments: [], weights: [] } };
    });
    post.mockImplementation(async (url) => {
        if (!server.online) throw down();
        return { data: url === "/feeding/opening-plan" ? { foods: [row] } : {} };
    });
    put.mockImplementation(async (url) => {
        if (!server.online) throw down();
        return { data: url.startsWith("/feeding/stock") ? { stock: [stockOf({ measured: 12500, measured_on: today, remaining: 12500, days_left: 31 })] } : { settings: server.sheet.settings } };
    });
});

it("l'onglet Plus mène à chaque écran", async () => {
    await open("/foyer", "household-screen");
    for (const name of ["Calendrier", "Réserves", "Historique", "Mode mur, sur une tablette", "Affichage de la feuille", "Notifications"]) {
        expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    await press("button", "Historique");
    expect(await screen.findByTestId("history-screen")).toBeTruthy();
});

it.each([
    ["Calendrier", "calendar-screen"],
    ["Réserves", "stock-screen"],
    ["Historique", "history-screen"],
    ["Affichage de la feuille", "display-screen"],
])("« Retour » depuis %s ramène à Plus, d'où l'on vient", async (name, id) => {
    await open("/foyer", "household-screen");
    await press("button", name);
    await screen.findByTestId(id);
    await press("button", "Retour");
    expect(await screen.findByTestId("household-screen")).toBeTruthy();
    expect(screen.queryByTestId("today-screen")).toBeNull();
});

it("un jour sans menu ne se dit pas « rien de coché »", () => {
    expect(historyLabel({ date: "2026-01-02", expected: 0, done: 0, status: "none", by: [] })).toBe("Aucun menu ce jour-là");
    expect(historyLabel({ date: "2026-01-02", expected: 2, done: 0, status: "none", by: [] })).toBe("Rien de coché");
});

describe("les réserves", () => {
    it("notent les kilos et disent combien de jours il reste", async () => {
        const dismiss = jest.spyOn(Keyboard, "dismiss");
        await open("/reserves", "stock-screen");
        expect(await screen.findByText("Réserve pas encore notée.")).toBeTruthy();
        await press("button", "Enregistrer");
        expect(await screen.findByText(/en kilos\. Exemple/)).toBeTruthy();
        await type("Il reste, en kilos (croquettes)", "12,5");
        await press("button", "Enregistrer");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/stock", { food_type: "Croquettes", quantity: 12500 }));
        expect(await screen.findByText("Il reste environ 31 jours")).toBeTruthy();
        expect(dismiss).toHaveBeenCalled();
    });

    it("permettent de réessayer sans réseau", async () => {
        server.online = false;
        await open("/reserves", "stock-screen");
        await screen.findByRole("button", { name: "Réessayer" });
        server.online = true;
        await press("button", "Réessayer");
        expect(await screen.findByText("Croquettes")).toBeTruthy();
    });
});

describe("quoi sortir", () => {
    it("calcule, puis garde les restes", async () => {
        await open("/repas", "meals-screen");
        await press("button", "Quoi sortir pour ce repas ?");
        const dialog = within(await screen.findByTestId("box-calculator"));
        expect(await screen.findByText(/^Sortir 1 boîte/)).toBeTruthy();
        expect(post).toHaveBeenLastCalledWith("/feeding/opening-plan", { slots: ["morning"], opened: [], packages: [] });

        await fireEvent.press(dialog.getByRole("checkbox", { name: "Toute la journée" }));
        await type("Déjà ouvert, en grammes (pâtée)", "50");
        await waitFor(() => expect(post).toHaveBeenLastCalledWith("/feeding/opening-plan", { slots: ["morning", "evening"], opened: [{ key: "patee", quantity: 50 }], packages: [] }));

        await press("button", "Garder les restes et fermer");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/stock/opened", { opened: [{ food_type: "Pâtée", quantity: 340 }] }));
        await waitFor(() => expect(screen.queryByTestId("box-calculator")).toBeNull());
    });
});

it("l'historique dit ce qui a été donné, et par qui", async () => {
    await open("/historique", "history-screen");
    expect(await screen.findByTestId(`history-${today}`)).toHaveTextContent(/^Aujourd'hui.*Donné en partie : 5 repas sur 6, par Jean et Lou$/);
    expect(screen.getByTestId("history-2026-01-02")).toHaveTextContent(/Rien de coché$/);
});

describe("l'affichage", () => {
    it("enregistre un choix et une option", async () => {
        await open("/affichage", "display-screen");
        await press("radio", "Très grand");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/settings", expect.objectContaining({ text_size: "xlarge" })));
        await fireEvent(screen.getByRole("switch", { name: "Afficher les totaux du jour" }), "valueChange", !DEFAULT_SETTINGS.show_totals);
        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/settings", expect.objectContaining({ show_totals: !DEFAULT_SETTINGS.show_totals })));
    });
});

describe("le mode mur", () => {
    it("reste allumé, et coche un repas", async () => {
        await open("/mur", "wall-screen");
        expect(useKeepAwake).toHaveBeenCalled();
        await press("checkbox", "Rex : marquer comme donné");
        await waitFor(() => expect(post).toHaveBeenCalledWith("/feeding/mark-batch", expect.objectContaining({ schedule_ids: [10] })));
        expect(await screen.findByRole("checkbox", { name: /Rex : donné par/ })).toBeTruthy();
    });

    it("ne laisse pas cocher un aliment servi avec un autre", async () => {
        const linked = line(2, "Mina", "Huile", 5);
        linked.meals[0].check_with = "Croquettes";
        server.sheet = makeSheet({ lines: [line(1, "Rex", "Croquettes", 200), linked] });
        await open("/mur", "wall-screen");
        expect(await screen.findByLabelText("Mina : se coche avec croquettes")).toBeTruthy();
        expect(screen.queryByRole("checkbox", { name: /^Mina/ })).toBeNull();
    });

    it("dit quand se donne une ligne qui n'est pas de ce repas", async () => {
        server.sheet = makeSheet({ lines: [line(1, "Rex", "Croquettes", 200), line(2, "Mina", "Patee", 80, ["evening"])] });
        await open("/mur", "wall-screen");
        expect(await screen.findByTestId("wall-2:Patee:a")).toHaveTextContent(/soir$/);
        expect(screen.queryByRole("checkbox", { name: /^Mina/ })).toBeNull();
    });

    it("ramène à Plus quand on en vient", async () => {
        await open("/foyer", "household-screen");
        await press("button", "Mode mur, sur une tablette");
        await press("button", "Quitter le mode mur");
        expect(await screen.findByTestId("household-screen")).toBeTruthy();
    });

    it("ouvert directement, se quitte vers l'accueil", async () => {
        await open("/mur", "wall-screen");
        await press("button", "Quitter le mode mur");
        expect(await screen.findByTestId("today-screen")).toBeTruthy();
    });
});
