import type { CalendarEntry } from "@gastonapp/shared/types/calendar";
import { addDays } from "@gastonapp/shared/utils/calendar";
import { houseToday } from "@gastonapp/shared/utils/care";
import { planPhoneReminders } from "@gastonapp/shared/utils/phoneReminders";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { http } from "@/api/client";
import { open, press, signIn, type } from "../test/app";
import { makeSheet, user } from "../test/fixtures";

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const put = jest.spyOn(http, "put");
const del = jest.spyOn(http, "delete");
const down = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });

const today = houseToday();
const tomorrow = addDays(today, 1);
const typed = (day: string) => day.split("-").reverse().join("/");
const pet = (id: number, name: string) => ({ id, name, species: "dog", breed: null, birthDate: null, isActive: true, order: id, photo: null, photosCount: 0 });
const entry = (patch: Partial<CalendarEntry> = {}): CalendarEntry => ({
    id: 5, master_id: null, title: "Vaccin annuel", type: "vaccination", petId: [1], start_date: `${today}T14:30:00+01:00`, end_date: null, series_start: null,
    is_full_day: false, is_recurring: false, is_done: false, notes: "Prendre le carnet", recurrence: null, ...patch,
});
const occurrence = (patch: Partial<CalendarEntry> = {}) =>
    entry({
        id: null, master_id: 8, title: "Toilettage", type: "grooming", notes: null, is_recurring: true,
        series_start: `${addDays(today, -7)}T10:00:00+01:00`, start_date: `${today}T10:00:00+01:00`, recurrence: { frequency_type: "weekly", frequency: 1 }, ...patch,
    });

const server = { online: true, events: [] as CalendarEntry[], pets: [pet(1, "Rex"), pet(2, "Mina")] };

beforeEach(async () => {
    jest.clearAllMocks();
    await signIn();
    Object.assign(server, { online: true, events: [entry()], pets: [pet(1, "Rex"), pet(2, "Mina")] });
    get.mockImplementation(async (url) => {
        if (url === "/auth/user") return { data: user };
        if (url === "/feeding/sheet") return { data: makeSheet() };
        if (!server.online) throw down();
        if (url === "/events/for-calendar") return { data: { data: server.events } };
        if (url === "/pets") return { data: { data: server.pets } };
        if (url === "/health") return { data: { appointments: [{ id: 5, title: "Vaccin annuel", type: "vaccination", start_date: `${tomorrow}T14:30:00+01:00`, pet_names: ["Rex"], is_overdue: false }], weights: [] } };
        return { data: { treatments: [], stock: [], changes: [], foods: [] } };
    });
    post.mockResolvedValue({ data: {} });
    put.mockResolvedValue({ data: {} });
    del.mockResolvedValue({ data: {} });
});

describe("le calendrier", () => {
    it("montre le jour, et ce qui y est prévu", async () => {
        await open("/calendrier", "calendar-screen");
        const card = await screen.findByTestId("event-5");
        expect(card).toHaveTextContent(/14:30 · Vaccin annuel/);
        await waitFor(() => expect(card).toHaveTextContent(/Vaccin · Rex/));
        expect(screen.getByTestId(`day-${today}`).props.accessibilityLabel).toMatch(/1 événement$/);

        await fireEvent.press(screen.getByTestId(`day-${tomorrow}`));
        expect(await screen.findByText("Rien de noté ce jour-là.")).toBeTruthy();
    });

    it("s'ouvre au jour demandé, et change de mois", async () => {
        await open("/calendrier?jour=2027-03-15", "calendar-screen");
        expect(screen.getByTestId("calendar-month")).toHaveTextContent("mars 2027");
        await waitFor(() => expect(get).toHaveBeenCalledWith("/events/for-calendar", { params: { filters: { start_date: "2027-01-29 00:00:00", end_date: "2027-04-04 23:59:59" } } }));
        await press("button", "Mois suivant");
        expect(screen.getByTestId("calendar-month")).toHaveTextContent("avril 2027");
    });

    it("ajoute un rendez-vous qui se répète", async () => {
        await open("/calendrier", "calendar-screen");
        await press("button", "Ajouter au calendrier");
        const sheet = within(await screen.findByTestId("event-create"));
        const save = () => fireEvent.press(sheet.getByRole("button", { name: "Ajouter au calendrier" }));
        await save();
        expect(await screen.findByText(/Donnez un nom/)).toBeTruthy();
        await type("Quoi ?", "Vermifuge");
        await fireEvent.press(sheet.getByRole("radio", { name: "Vermifuge" }));
        await save();
        expect(await screen.findByText("Choisissez au moins un animal.")).toBeTruthy();
        await fireEvent.press(sheet.getByRole("checkbox", { name: "Tous" }));
        await type("Quel jour ?", typed(tomorrow));
        await type("Heure", "0915");
        await fireEvent.press(sheet.getByRole("radio", { name: "Tous les 3 mois" }));
        await save();

        await waitFor(() =>
            expect(post).toHaveBeenCalledWith(
                "/events",
                expect.objectContaining({
                    title: "Vermifuge", type: "deworming", petId: [1, 2], start_date: `${tomorrow} 09:15:00`, is_recurring: true,
                    recurrence: expect.objectContaining({ frequency_type: "monthly", frequency: 3 }),
                }),
            ),
        );
        expect(await screen.findByText("« Vermifuge » est au calendrier.")).toBeTruthy();
        expect(screen.queryByTestId("event-create")).toBeNull();
    });

    it("note comme fait", async () => {
        await open("/calendrier", "calendar-screen");
        await fireEvent.press(await screen.findByTestId("event-5"));
        expect(await screen.findByText("Prendre le carnet")).toBeTruthy();
        await press("button", "C'est fait");
        await waitFor(() => expect(post).toHaveBeenCalledWith("/events/change-done-status", { id: 5, is_done: true, date: `${today}T14:30:00+01:00` }));
    });

    it("déplace une seule date d'une série, sans proposer de répétition", async () => {
        server.events = [occurrence()];
        await open("/calendrier", "calendar-screen");
        await fireEvent.press(await screen.findByTestId("event-8"));
        await press("button", "Modifier ce jour-là");
        expect(await screen.findByText(/Seule cette date change/)).toBeTruthy();
        expect(screen.queryByText("Se répète ?")).toBeNull();
        await type("Heure", "1600");
        await press("button", "Enregistrer");
        await waitFor(() =>
            expect(put).toHaveBeenCalledWith("/events/8", expect.objectContaining({ scope: "single", occurrence_date: today, start_date: `${today} 16:00:00`, is_recurring: false })),
        );
    });

    it("modifie toute la série depuis son premier jour, et garde un rythme inhabituel", async () => {
        server.events = [occurrence({ recurrence: { frequency_type: "weekly", frequency: 5, days: ["monday"] } })];
        await open("/calendrier", "calendar-screen");
        await fireEvent.press(await screen.findByTestId("event-8"));
        await press("button", "Modifier toute la série");
        expect(await screen.findByRole("radio", { name: "Toutes les 5 semaines", checked: true })).toBeTruthy();
        await press("button", "Enregistrer");
        await waitFor(() =>
            expect(put).toHaveBeenCalledWith(
                "/events/8",
                expect.objectContaining({ scope: "series", start_date: `${addDays(today, -7)} 10:00:00`, recurrence: expect.objectContaining({ frequency: 5, days: ["monday"] }) }),
            ),
        );
    });

    it("demande avant de supprimer, une date ou toute la série", async () => {
        server.events = [occurrence()];
        await open("/calendrier", "calendar-screen");
        await fireEvent.press(await screen.findByTestId("event-8"));
        await press("button", "Supprimer ce jour-là");
        expect(await screen.findByText(/Les autres dates restent/)).toBeTruthy();
        await press("button", "Annuler");
        expect(del).not.toHaveBeenCalled();
        await press("button", "Supprimer toute la série");
        expect(await screen.findByText(/à toutes ses dates/)).toBeTruthy();
        await press("button", "Oui, supprimer");
        await waitFor(() => expect(del).toHaveBeenCalledWith("/events/8", { params: { scope: "series" } }));
    });

    it("sans réseau, le dit et permet de réessayer", async () => {
        server.online = false;
        await open("/calendrier", "calendar-screen");
        await press("button", "Réessayer");
        server.online = true;
        await press("button", "Réessayer");
        expect(await screen.findByTestId("event-5")).toBeTruthy();
    });

    it("s'ouvre depuis un rendez-vous de la santé", async () => {
        await open("/sante", "health-screen");
        await fireEvent.press(await screen.findByText(/Vaccin annuel/));
        expect(await screen.findByTestId("calendar-screen")).toBeTruthy();
        expect(screen.getByTestId(`day-${tomorrow}`).props.accessibilityState).toMatchObject({ selected: true });
    });
});

describe("les rappels du calendrier préparés par le téléphone", () => {
    const plan = (entries: CalendarEntry[]) =>
        planPhoneReminders(makeSheet({ lines: [], pets: [{ id: 1, name: "Rex", species: "dog" }] }), { meals: true, reminders: true }, new Date(`${today}T00:00:00+01:00`), entries).map(({ at, title, body, url }) => [
            at.toISOString(), title, body, url,
        ]);

    it("sonnent une heure avant un rendez-vous, et à l'heure pour un rappel", () => {
        expect(plan([entry(), entry({ id: 6, type: "reminder", title: "Peser Rex", start_date: `${today}T18:00:00+01:00` })])).toEqual([
            [new Date(`${today}T13:30:00+01:00`).toISOString(), "À 14:30", "Vaccin annuel : Rex", "/calendrier"],
            [new Date(`${today}T18:00:00+01:00`).toISOString(), "Rappel", "Peser Rex", "/calendrier"],
        ]);
    });

    it("se taisent pour ce qui est fait", () => {
        expect(plan([entry({ is_done: true })])).toEqual([]);
    });
});
