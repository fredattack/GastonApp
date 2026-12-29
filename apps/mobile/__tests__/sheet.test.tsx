import type { MealSlot, Sheet, SheetLine } from "@gastonapp/shared/types/sheet";
import { computeTotals, dayKey, DEFAULT_SETTINGS } from "@gastonapp/shared/utils/sheet";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { http } from "@/api/client";
import { storage } from "@/auth/storage";
import { shiftClock } from "@/sheet/clock";
import { sheetStore } from "@/sheet/store";

jest.mock("@expo-google-fonts/nunito", () => ({ useFonts: () => [true, null] }));
jest.mock("expo-secure-store", () => {
    const values = new Map<string, string>();
    return {
        getItemAsync: async (key: string) => values.get(key) ?? null,
        setItemAsync: async (key: string, value: string) => void values.set(key, value),
        deleteItemAsync: async (key: string) => void values.delete(key),
    };
});
jest.mock("expo-sqlite/kv-store", () => {
    const values = new Map<string, string>();
    return {
        __esModule: true,
        default: {
            getItemSync: (key: string) => values.get(key) ?? null,
            setItemSync: (key: string, value: string) => void values.set(key, value),
            removeItemSync: (key: string) => values.delete(key),
        },
    };
});

const user = { id: 1, name: "Jean", email: "jean@example.com", family_id: 1, family_role: "master" };

const line = (id: number, name: string, food: string, grams: number, slots: MealSlot[] = ["morning", "evening"]): SheetLine => ({
    id: `${id}:${food}:a`,
    label: name,
    pet_ids: [id],
    food_type: food,
    food_key: food.toLowerCase(),
    unit: "g",
    note: null,
    position: id,
    is_active: true,
    meals_per_day: slots.length,
    quantity_per_meal: grams,
    quantity_per_pet: null,
    daily_quantity: grams * slots.length,
    schedule_ids: slots.map((_, index) => id * 10 + index),
    meals: slots.map((slot, index) => ({
        slot,
        label: slot === "morning" ? "Matin" : "Soir",
        quantity: grams,
        schedule_ids: [id * 10 + index],
        total: 1,
        done: 0,
        check: null,
        pets: [{ pet_id: id, name, schedule_id: id * 10 + index, done: false, unfinished: false, log_id: null }],
    })),
});

const today = dayKey(new Date());

const makeSheet = (patch: Partial<Sheet> = {}): Sheet => {
    const lines = patch.lines ?? [line(1, "Rex", "Croquettes", 200), line(2, "Mina", "Patee", 80)];
    return {
        date: today,
        is_today: true,
        current_slot: "morning",
        generated_at: new Date().toISOString(),
        family: { id: 1, name: "Chez nous" },
        lines,
        totals: computeTotals(lines),
        last_change: null,
        pets: [],
        settings: DEFAULT_SETTINGS,
        ...patch,
    };
};

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const put = jest.spyOn(http, "put");
const down = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });

/** L'API du foyer, tenue en mémoire : deux téléphones liraient la même chose. */
const server = { sheet: makeSheet(), online: true };

const mark = (scheduleIds: number[], check: { by: string; at: string } | null) => {
    server.sheet = {
        ...server.sheet,
        lines: server.sheet.lines.map((item) => ({
            ...item,
            meals: item.meals.map((meal) =>
                meal.schedule_ids.some((id) => scheduleIds.includes(id)) ? { ...meal, check, done: check ? meal.total : 0 } : meal,
            ),
        })),
    };
};

const checkbox = (name: RegExp) => screen.findByRole("checkbox", { name });
const calls = (url: string) => post.mock.calls.filter(([called]) => called === url);

const open = async () => {
    const router = await renderRouter("./app", { initialUrl: "/" });
    await screen.findByTestId("meals-screen");
    return router;
};

beforeEach(async () => {
    jest.clearAllMocks();
    sheetStore.clear();
    server.sheet = makeSheet();
    server.online = true;
    await storage.set("auth_token", "jeton");
    await storage.set("auth_user", JSON.stringify(user));
    get.mockImplementation(async (url) => {
        if (!server.online) throw down();
        if (url === "/auth/user") return { data: user };
        if (url === "/feeding/sheet") return { data: server.sheet };
        if (url === "/feeding/foods") return { data: { foods: [] } };
        return { data: { id: 1, name: "Chez nous", members: [] } };
    });
    post.mockImplementation(async (url, body) => {
        if (!server.online) throw down();
        const { schedule_ids: ids, fed_at: at } = body as { schedule_ids: number[]; fed_at?: string };
        if (url === "/feeding/mark-batch") mark(ids, { by: "Jean", at: at ?? new Date().toISOString() });
        if (url === "/feeding/undo-mark") mark(ids, null);
        return { data: { proposal: null } };
    });
    put.mockImplementation(async () => {
        if (!server.online) throw down();
        return { data: {} };
    });
});

describe("la feuille des repas", () => {
    it("montre les lignes, les totaux du jour et ce qui est donné", async () => {
        mark([10], { by: "Marie", at: new Date().toISOString() });
        await open();

        expect(await screen.findByText("Rex")).toBeTruthy();
        expect(within(screen.getByTestId("totals")).getByText(/croquettes 400/)).toBeTruthy();
        expect(screen.getByText(/^Marie, /)).toBeTruthy();
        expect(screen.getByTestId("progress")).toHaveTextContent("1/2");
    });

    it("coche puis décoche un repas", async () => {
        await open();
        await fireEvent.press(await checkbox(/Rex, matin : pas encore donné/));

        expect(await checkbox(/Rex, matin : donné par Jean/)).toBeTruthy();
        expect(calls("/feeding/mark-batch")).toEqual([["/feeding/mark-batch", expect.objectContaining({ schedule_ids: [10], date: today })]]);

        await fireEvent.press(await checkbox(/Rex, matin : donné/));
        expect(await checkbox(/Rex, matin : pas encore donné/)).toBeTruthy();
        expect(calls("/feeding/undo-mark")).toHaveLength(1);
    });

    it("« tout est donné » coche le repas affiché, pas l'autre", async () => {
        await open();
        await fireEvent.press(await screen.findByRole("button", { name: "Tout est donné" }));

        await waitFor(() => expect(screen.getByTestId("progress")).toHaveTextContent("2/2"));
        await fireEvent.press(screen.getByRole("tab", { name: "Soir" }));
        expect(screen.getByTestId("progress")).toHaveTextContent("0/2");
    });

    it("change une quantité au pavé, puis l'annule", async () => {
        await open();
        await fireEvent.press(await screen.findByRole("button", { name: /Rex : .*Changer la quantité/ }));
        await fireEvent.press(screen.getByRole("button", { name: "Ajouter 10 grammes" }));
        await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));

        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/menus", expect.objectContaining({ replaces: [10, 11], group_quantity: 210 })));
        await fireEvent.press(await screen.findByRole("button", { name: "Annuler" }));
        await waitFor(() => expect(put).toHaveBeenLastCalledWith("/feeding/menus", expect.objectContaining({ group_quantity: 200 })));
    });

    it("note qui n'a pas tout fini", async () => {
        await open();
        await fireEvent.press(await screen.findByRole("button", { name: "Quelqu'un n'a pas tout fini ?" }));
        await fireEvent.press(screen.getByRole("checkbox", { name: "Mina n'a pas tout fini" }));
        await fireEvent.press(screen.getByRole("button", { name: "Enregistrer : 1 mangé, 1 pas fini" }));

        await waitFor(() => expect(post).toHaveBeenCalledWith("/feeding/mark-unfinished", { schedule_ids: [20], eaten_schedule_ids: [10, 20] }));
    });

    it("hier se lit mais ne se coche pas", async () => {
        await open();
        await screen.findByText("Rex");
        await fireEvent.press(screen.getByRole("button", { name: "Hier" }));

        await waitFor(() => expect(get).toHaveBeenCalledWith("/feeding/sheet", { params: { date: expect.any(String) } }));
        expect(await checkbox(/Rex, matin/)).toBeDisabled();
        expect(screen.queryByRole("button", { name: "Tout est donné" })).toBeNull();
    });

    it("dit qu'un traitement est prévu, tant qu'il ne se coche pas ici", async () => {
        const care = { treatment_id: 1, meal_slot: "morning" as const, pet_id: 1, pet_name: "Rex", medication: "Sirop", dose: "5 ml", instructions: null, ends_on: null, done: false, not_taken: false, dose_id: null, given_by: null, given_at: null };
        server.sheet = makeSheet({ care: { morning: [care], noon: [], evening: [] } });
        await open();

        expect(await screen.findByText("Rex : Sirop, 5 ml. Pas encore donné.")).toBeTruthy();
    });
});

describe("sans réseau", () => {
    it("coche en mode avion, garde la coche après une fermeture, et l'envoie une fois au retour du réseau", async () => {
        const first = await open();
        await screen.findByText("Rex");
        server.online = false;
        await fireEvent.press(await checkbox(/Rex, matin : pas encore donné/));
        expect(await screen.findByTestId("offline")).toHaveTextContent(/1 changement en attente d'envoi/);
        expect(screen.getByText("en attente")).toBeTruthy();
        await act(async () => first.unmount());

        const second = await open();
        expect(await checkbox(/Rex, matin : donné par Jean/)).toBeTruthy();
        expect(screen.getByTestId("offline")).toBeTruthy();
        await act(async () => second.unmount());

        server.online = true;
        post.mockClear();
        await open();
        await waitFor(() => expect(calls("/feeding/mark-batch")).toHaveLength(1));
        await waitFor(() => expect(screen.queryByTestId("offline")).toBeNull());
        expect(server.sheet.lines[0].meals[0].check?.by).toBe("Jean");
        expect(sheetStore.loadQueue()).toEqual([]);
    });

    it("« tout est donné » en mode avion attend aussi, puis part au retour du réseau", async () => {
        await open();
        await screen.findByText("Rex");
        server.online = false;
        await fireEvent.press(screen.getByRole("button", { name: "Tout est donné" }));
        await waitFor(() => expect(screen.getByTestId("progress")).toHaveTextContent("2/2"));
        expect(sheetStore.loadQueue()).toHaveLength(2);

        server.online = true;
        await fireEvent.press(await checkbox(/Rex, matin : donné/));
        await waitFor(() => expect(sheetStore.loadQueue()).toEqual([]));
        expect(server.sheet.lines.map((item) => !!item.meals[0].check)).toEqual([false, true]);
    });

    it("sans feuille connue, le dit et propose de réessayer", async () => {
        server.online = false;
        await open();
        expect(await screen.findByText("Pas de réseau")).toBeTruthy();

        server.online = true;
        await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
        expect(await screen.findByText("Rex")).toBeTruthy();
    });

    it("à la déconnexion, oublie la feuille et la file", async () => {
        await open();
        await screen.findByText("Rex");
        server.online = false;
        await fireEvent.press(await checkbox(/Rex, matin/));
        await waitFor(() => expect(sheetStore.loadQueue()).toHaveLength(1));

        await fireEvent.press(screen.getByLabelText("Onglet Foyer"));
        await fireEvent.press(await screen.findByRole("button", { name: "Se déconnecter" }));
        await screen.findByTestId("login-screen");
        expect(sheetStore.loadQueue()).toEqual([]);
        expect(sheetStore.loadCachedSheet()).toBeNull();
    });
});

it("décale l'heure d'un rappel sans changer de jour", () => {
    expect(shiftClock("14:10", 15)).toBe("14:25");
    expect(shiftClock("00:05", -15)).toBe("00:00");
    expect(shiftClock("23:50", 15)).toBe("23:50");
});
