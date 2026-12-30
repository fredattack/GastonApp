import type { Sheet } from "@gastonapp/shared/types/sheet";
import { mealTimesError, planPhoneReminders, typeClock } from "@gastonapp/shared/utils/phoneReminders";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { renderRouter } from "expo-router/testing-library";
import { http } from "@/api/client";
import { storage } from "@/auth/storage";
import { localStore } from "@/device/localStore";
import { sheetStore } from "@/sheet/store";
import { line, makeSheet, user } from "../test/fixtures";
import { loadApp } from "../test/loadApp";

loadApp();

jest.mock("expo-constants", () => ({ __esModule: true, ...jest.requireActual("expo-constants"), default: { ...jest.requireActual("expo-constants").default } }));

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const put = jest.spyOn(http, "put");
const del = jest.spyOn(http, "delete");
const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
const cancel = jest.mocked(Notifications.cancelAllScheduledNotificationsAsync);
const permission = (granted: boolean, canAskAgain = true) => ({ granted, canAskAgain }) as never;

const KEY = "gaston.notifications";
const ALL_ON = JSON.stringify({ on: true, meals: true, reminders: true });
const times = { morning: "09:30", noon: "13:30", evening: "20:00" };
const server = { sheet: makeSheet({ meal_times: times }), online: true };

const open = async (url: string, id: string) => {
    const app = await renderRouter("./app", { initialUrl: url });
    await screen.findByTestId(id);
    return app;
};
const press = async (role: "button" | "checkbox", name: string | RegExp) => fireEvent.press(await screen.findByRole(role, { name }));
const linkToExpo = () => {
    Object.assign(Constants, { executionEnvironment: "standalone", expoConfig: { extra: { eas: { projectId: "projet" }, serverPush: true } } });
};

beforeEach(async () => {
    jest.clearAllMocks();
    sheetStore.clear();
    localStore().removeItem(KEY);
    Object.assign(server, { sheet: makeSheet({ meal_times: times }), online: true });
    Object.assign(Constants, { executionEnvironment: "storeClient", expoConfig: { extra: {} } });
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false));
    jest.mocked(Notifications.requestPermissionsAsync).mockImplementation(async () => {
        jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
        return permission(true);
    });
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(null);
    await storage.set("auth_token", "jeton");
    await storage.set("auth_user", JSON.stringify(user));
    get.mockImplementation(async (url) => {
        if (!server.online) throw Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });
        if (url === "/auth/user") return { data: user };
        if (url === "/feeding/sheet") return { data: server.sheet };
        if (url === "/feeding/foods") return { data: { foods: [] } };
        if (url === "/feeding/stock") return { data: { stock: [] } };
        if (url === "/treatments") return { data: { treatments: [] } };
        if (url === "/health") return { data: { appointments: [], weights: [] } };
        if (url === "/pets") return { data: { data: [] } };
        return { data: { members: [] } };
    });
    post.mockResolvedValue({ data: { foods: [] } });
    put.mockImplementation(async (_url, body) => ({ data: { meal_times: body } }));
    del.mockResolvedValue({ data: {} });
});

describe("ce que le téléphone programme lui-même", () => {
    const at = (clock: string) => new Date(`${makeSheet().date}T${clock}:00`);
    const all = { meals: true, reminders: true };
    const days = (sheet: Sheet, now: Date, choices = all) => planPhoneReminders(sheet, choices, now).map((item) => [item.id.replace(sheet.date, "jour"), item.body]);

    it("les repas à venir pas cochés, aujourd'hui et demain", () => {
        const plan = planPhoneReminders(makeSheet({ meal_times: { ...times, morning: "10:00" } }), all, at("09:00"));
        expect(plan).toHaveLength(4);
        expect(plan[0]).toMatchObject({ title: "Repas du matin", body: "Pas encore coché : Rex, Mina.", url: "/repas" });
        expect(plan[0].at).toEqual(at("10:00"));
        expect(plan[2].at.getDate()).not.toBe(plan[0].at.getDate());
    });

    it("pas un repas déjà coché, mais bien celui de demain", () => {
        const sheet = makeSheet();
        sheet.lines.forEach((line) => {
            line.meals[0].check = { by: "Jean", at: at("08:00").toISOString() };
        });
        expect(days(sheet, at("08:30"))).toHaveLength(3);
        expect(days(sheet, at("08:30"))[0][0]).toBe("repas:jour:evening");
    });

    it("un soin seul ouvre la santé, un rappel fait ne sonne plus", () => {
        const care = { treatment_id: 1, meal_slot: "evening" as const, pet_id: 1, pet_name: "Rex", medication: "Sirop", dose: "5 ml", instructions: null, ends_on: makeSheet().date, done: false, not_taken: false, dose_id: null, given_by: null, given_at: null };
        const reminder = { id: 7, at: at("18:00").toISOString(), title: "Donner le reste", pet_names: ["Rex"], is_done: false };
        const sheet = makeSheet({ lines: [], care: { morning: [], noon: [], evening: [care] }, leftover_reminders: [reminder, { ...reminder, id: 8, is_done: true }] });
        expect(days(sheet, at("09:00"))).toEqual([
            ["rappel:7", "Donner le reste"],
            ["repas:jour:evening", "Soins à donner : Rex (Sirop)."],
        ]);
        expect(planPhoneReminders(sheet, { meals: true, reminders: false }, at("09:00"))[0].url).toBe("/sante");
        expect(days(sheet, at("09:00"), { meals: false, reminders: false })).toEqual([]);
    });

    it("lit et vérifie une heure tapée", () => {
        expect(typeClock("1930")).toBe("19:30");
        expect(typeClock("19")).toBe("19");
        expect(mealTimesError(times)).toBeNull();
        expect(mealTimesError({ ...times, morning: "9:3" })).toMatch(/quatre chiffres/);
        expect(mealTimesError({ ...times, evening: "24:00" })).toMatch(/quatre chiffres/);
        expect(mealTimesError({ ...times, noon: "21:00" })).toMatch(/L'heure du soir/);
    });
});

describe("dans Expo Go, sans envoi par le serveur", () => {
    it("la page du jour propose, l'écran active, et le téléphone programme", async () => {
        await open("/", "today-screen");
        await press("button", "Choisir les notifications");
        await press("button", "Activer les notifications");

        await waitFor(() => expect(schedule).toHaveBeenCalled());
        expect(schedule.mock.calls[0][0]).toMatchObject({ content: { data: { url: "/repas" } }, trigger: { type: "date", channelId: "rappels" } });
        expect(screen.getByText(/c'est ce téléphone qui prépare les rappels/)).toBeTruthy();
        expect(put).not.toHaveBeenCalled();
    });

    it("un refus du téléphone n'est pas une panne de réseau", async () => {
        localStore().setItem(KEY, ALL_ON);
        jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
        schedule.mockRejectedValue(new Error("refus"));
        await open("/notifications", "notifications-screen");
        expect(await screen.findByText(/Le téléphone a refusé de préparer les rappels/)).toBeTruthy();
        await press("button", "Recevoir un essai");
        expect(await screen.findByText(/Le téléphone a refusé l'essai/)).toBeTruthy();
        expect(screen.queryByText(/Pas de réseau/)).toBeNull();
        schedule.mockResolvedValue("id");
    });

    it("trop de noms : une seule ponctuation à la fin", () => {
        const sheet = makeSheet({ lines: ["Rex", "Mina", "Pablo", "Zorro"].map((name, index) => line(index + 1, name, "Croquettes", 100)) });
        const [first] = planPhoneReminders(sheet, { meals: true, reminders: true }, new Date(`${sheet.date}T06:00:00`));
        expect(first.body).toBe("Pas encore coché : Rex, Mina, Pablo…");
    });

    it("« non merci » ne redemande plus", async () => {
        const app = await open("/", "today-screen");
        await press("button", "Non merci");
        expect(screen.queryByTestId("today-notifications")).toBeNull();
        await act(async () => app.unmount());
        await open("/", "today-screen");
        await screen.findByText("À faire maintenant");
        expect(screen.queryByTestId("today-notifications")).toBeNull();
    });

    it("cocher sans réseau retire le rappel de ce repas", async () => {
        localStore().setItem(KEY, ALL_ON);
        jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
        server.sheet = makeSheet({ meal_times: { morning: "23:57", noon: "23:58", evening: "23:59" } });
        await open("/repas", "meals-screen");
        await waitFor(() => expect(schedule).toHaveBeenCalledTimes(4));
        expect(schedule.mock.calls[0][0].content.body).toBe("Pas encore coché : Rex, Mina.");

        server.online = false;
        schedule.mockClear();
        await press("checkbox", /Rex, matin : pas encore donné/);
        await waitFor(() => expect(schedule.mock.calls[0]?.[0].content.body).toBe("Pas encore coché : Mina."));
    });

    it("« tout est donné » retire le rappel tout de suite, et reste connu sans réseau", async () => {
        localStore().setItem(KEY, ALL_ON);
        jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
        server.sheet = makeSheet({ meal_times: { morning: "23:57", noon: "23:58", evening: "23:59" } });
        await open("/repas", "meals-screen");
        await waitFor(() => expect(schedule).toHaveBeenCalledTimes(4));
        post.mockImplementation(async () => {
            const given = makeSheet({ meal_times: server.sheet.meal_times });
            given.lines.forEach((line) => {
                line.meals[0].check = { by: "Jean", at: new Date().toISOString() };
            });
            server.sheet = given;
            return { data: {} };
        });
        schedule.mockClear();
        await press("button", "Tout est donné");
        await waitFor(() => expect(schedule.mock.calls[0]?.[0].content.title).toBe("Repas du soir"));
        expect(sheetStore.loadCachedSheet()?.sheet.lines[0].meals[0].check?.by).toBe("Jean");
    });

    it("se déconnecter annule tout", async () => {
        localStore().setItem(KEY, ALL_ON);
        jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
        await open("/foyer", "household-screen");
        await fireEvent.press(screen.getByLabelText("Onglet Repas"));
        await waitFor(() => expect(schedule).toHaveBeenCalled());
        await fireEvent.press(await screen.findByLabelText("Onglet Plus"));
        cancel.mockClear();
        schedule.mockClear();
        await press("button", "Se déconnecter");
        await screen.findByTestId("login-screen");
        await waitFor(() => expect(cancel).toHaveBeenCalled());
        expect(schedule).not.toHaveBeenCalled();
    });
});

describe("avec l'envoi par le serveur", () => {
    beforeEach(linkToExpo);

    it("enregistre le téléphone et ses choix, sans rien programmer ici", async () => {
        await open("/notifications", "notifications-screen");
        await press("button", "Activer les notifications");
        const device = { token: "ExponentPushToken[telephone]", platform: "ios", meals: true, reminders: true };
        await waitFor(() => expect(put).toHaveBeenCalledWith("/push-devices", device));

        await fireEvent(await screen.findByRole("switch", { name: /^Rendez-vous et rappels/ }), "valueChange", false);
        await waitFor(() => expect(put).toHaveBeenCalledWith("/push-devices", { ...device, reminders: false }));
        expect(schedule).not.toHaveBeenCalled();

        await press("button", "Ne plus en recevoir ici");
        await waitFor(() => expect(del).toHaveBeenCalledWith("/push-devices", { data: { token: device.token } }));
        expect(await screen.findByRole("button", { name: "Activer les notifications" })).toBeTruthy();
    });

    it("dit quand le serveur n'a pas pu être prévenu", async () => {
        put.mockRejectedValue(new Error("Network Error"));
        await open("/notifications", "notifications-screen");
        await press("button", "Activer les notifications");
        expect(await screen.findByText(/Pas encore enregistré/)).toBeTruthy();
    });
});

it("bloquées dans le téléphone : l'écran mène aux réglages", async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false, false));
    await open("/notifications", "notifications-screen");
    expect(await screen.findByRole("button", { name: "Ouvrir les réglages" })).toBeTruthy();
});

it("les heures du foyer s'enregistrent après contrôle", async () => {
    await open("/notifications", "notifications-screen");
    await fireEvent.changeText(await screen.findByLabelText("Soir"), "1200");
    await press("button", "Enregistrer les heures");
    expect(screen.getByText(/L'heure du soir vient après/)).toBeTruthy();
    expect(put).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Soir"), "2115");
    await press("button", "Enregistrer les heures");
    await waitFor(() => expect(put).toHaveBeenCalledWith("/family/meal-times", { ...times, evening: "21:15" }));
    expect(await screen.findByText("Les heures du foyer sont enregistrées.")).toBeTruthy();
});

it("toucher une notification ouvre son écran, et seulement un écran connu", async () => {
    const touched = (url: string) => ({ notification: { request: { content: { data: { url } } } } }) as never;
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(touched("/sante"));
    const app = await open("/", "health-screen");
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
    await act(async () => app.unmount());

    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(touched("https://ailleurs.test"));
    await open("/", "today-screen");
});
