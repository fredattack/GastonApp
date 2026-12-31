import type { CareItem, Treatment } from "@gastonapp/shared/types/care";
import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import type { Sheet } from "@gastonapp/shared/types/sheet";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { renderRouter } from "expo-router/testing-library";
import { http, photoUri } from "@/api/client";
import { storage } from "@/auth/storage";
import { sheetStore } from "@/sheet/store";
import { dateToTyped, typeDate, typedToDate } from "@/ui/dateText";
import { line, makeSheet, user } from "../test/fixtures";
import { loadApp } from "../test/loadApp";

loadApp();

jest.mock("expo-image-picker", () => ({ requestCameraPermissionsAsync: jest.fn(), launchCameraAsync: jest.fn(), launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-image-manipulator", () => {
    const resize = jest.fn();
    const context = { resize, renderAsync: async () => ({ saveAsync: async () => ({ uri: "file:///petite.jpg" }) }) };
    return { SaveFormat: { JPEG: "jpeg" }, ImageManipulator: { manipulate: () => context, resize } };
});

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const put = jest.spyOn(http, "put");
const del = jest.spyOn(http, "delete");
const down = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });

const syrup: CareItem = {
    treatment_id: 1, meal_slot: "morning", pet_id: 1, pet_name: "Rex", medication: "Sirop", dose: "5 ml", instructions: null,
    ends_on: null, done: false, not_taken: false, dose_id: null, given_by: null, given_at: null,
};
const treatment: Treatment = {
    id: 1, pet_id: 1, pet_name: "Rex", medication: "Sirop", quantity: 5, unit: "ml", dose: "5 ml", meal_slots: ["morning"],
    instructions: null, starts_on: "2026-12-01", ends_on: null, is_active: true, is_over: false,
};
const pet = (id: number, name: string, species: string): HouseholdPet => ({ id, name, species, breed: null, birthDate: "2020-05-01", isActive: true, order: id, photo: null, photosCount: 0 });

const server = { sheet: makeSheet(), online: true, pets: [] as HouseholdPet[], treatments: [] as Treatment[] };
const withCare = (patch: Partial<CareItem> = {}): Sheet =>
    makeSheet({ care: { morning: [{ ...syrup, ...patch }], noon: [], evening: [] }, pets: [{ id: 1, name: "Rex", species: "dog" }, { id: 2, name: "Mina", species: "cat" }] });

const open = async (url: string, screenId: string) => {
    await renderRouter("./app", { initialUrl: url });
    await screen.findByTestId(screenId);
};
const press = async (role: "button" | "checkbox" | "radio", name: string | RegExp) => fireEvent.press(await screen.findByRole(role, { name }));
const type = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);

beforeEach(async () => {
    jest.clearAllMocks();
    sheetStore.clear();
    Object.assign(server, { sheet: withCare(), online: true, pets: [pet(1, "Rex", "dog"), pet(2, "Mina", "cat")], treatments: [treatment] });
    await storage.set("auth_token", "jeton");
    await storage.set("auth_user", JSON.stringify(user));
    const answer = (url: string): unknown => {
        if (url === "/auth/user") return user;
        if (url === "/feeding/sheet") return server.sheet;
        if (url === "/feeding/foods") return { foods: [{ id: 1, name: "Croquettes", brand: null, type: "croquettes", key: "croquettes" }] };
        if (url === "/pets") return { data: server.pets };
        if (url === "/treatments") return { treatments: server.treatments };
        if (url === "/health") return { appointments: [], weights: [] };
        if (url === "/feeding/stock") return { stock: [] };
        if (url === "/feeding/schedules/changes") return { changes: [] };
        if (url.endsWith("/photos")) return { data: [], profilePhotoId: null };
        return {};
    };
    get.mockImplementation(async (url) => {
        if (!server.online) throw down();
        return { data: answer(url) };
    });
    post.mockImplementation(async (url, body) => {
        if (!server.online) throw down();
        if (url === "/treatments/doses") {
            const refused = !!(body as { not_taken?: boolean }).not_taken;
            server.sheet = withCare({ done: true, not_taken: refused, given_by: "Jean", given_at: "2026-12-29T08:05:00+01:00" });
            return {
                data: {
                    proposal: refused ? { kind: "care", dose_ids: [9], pet_names: ["Rex"], meal_slot: "morning", suggested_at: "2026-12-29T10:00:00+01:00", message: "Redonner le sirop à Rex ?", reminder: null } : null,
                },
            };
        }
        if (url === "/treatments/reminders") return { data: { reminder: { id: 4, at: "2026-12-29T10:00:00+01:00", title: "Redonner Sirop à Rex", pet_names: ["Rex"], is_done: false } } };
        if (url === "/treatments") return { data: { treatments: [treatment] } };
        if (url === "/pets") return { data: pet(3, "Lulu", "rabbit") };
        if (url.endsWith("/photos")) {
            const photo = { id: "p1", url: "/api/v1-0-0/pet-photos/1/p1/large", thumbUrl: "/api/v1-0-0/pet-photos/1/p1/thumb" };
            return { data: { data: photo, pet: { ...pet(1, "Rex", "dog"), photo, photosCount: 1 } } };
        }
        return { data: { foods: [] } };
    });
    put.mockImplementation(async () => {
        if (!server.online) throw down();
        return { data: { ...server.pets[0], treatment } };
    });
    del.mockImplementation(async () => {
        if (!server.online) throw down();
        return { data: { deleted: 1, meals_erased: 0 } };
    });
});

describe("la page Aujourd'hui", () => {
    it("compte les repas et les soins, et dit ce qui presse", async () => {
        await open("/", "today-screen");

        expect(await screen.findByLabelText("0 sur 2 repas du matin")).toBeTruthy();
        expect(screen.getByLabelText("0 sur 1 soin du matin")).toBeTruthy();
        expect(screen.getByTestId("today-unchecked")).toHaveTextContent(/2 repas du matin à donner · Rex, Mina/);
    });

    it("sans menu, montre quand même le soin qui attend, et ne dit pas que tout est à jour", async () => {
        server.sheet = { ...withCare(), lines: [], current_slot: "evening", care: { morning: [], noon: [], evening: [{ ...syrup, meal_slot: "evening" }] } };
        await open("/", "today-screen");

        expect(await screen.findByTestId("today-pending-care")).toHaveTextContent("1 soin à donner · Rex (Sirop)");
        expect(screen.getByText(/· soir$/)).toBeTruthy();
        expect(screen.queryByText(/Rien de prévu|Tout est à jour/)).toBeNull();
    });

    it("sans menu, ni soin, ni rendez-vous, invite à commencer", async () => {
        server.sheet = { ...makeSheet(), lines: [] };
        server.treatments = [];
        await open("/", "today-screen");
        expect(await screen.findByText("Rien de prévu pour l'instant")).toBeTruthy();
    });

    it("mène aux repas", async () => {
        await open("/", "today-screen");
        await fireEvent.press(await screen.findByTestId("today-unchecked"));
        expect(await screen.findByTestId("meals-screen")).toBeTruthy();
    });

    it("s'ouvre sans réseau avec la dernière feuille connue", async () => {
        sheetStore.saveCachedSheet(server.sheet);
        server.online = false;
        await open("/", "today-screen");

        expect(await screen.findByTestId("offline")).toBeTruthy();
        expect(screen.getByLabelText("0 sur 2 repas du matin")).toBeTruthy();
    });
});

it("plusieurs onglets ouverts n'envoient la file hors ligne qu'une fois", async () => {
    await open("/repas", "meals-screen");
    await screen.findByText("Mina");
    await fireEvent.press(screen.getByLabelText("Onglet Aujourd'hui"));
    await screen.findByTestId("today-screen");
    await fireEvent.press(screen.getByLabelText("Onglet Repas"));
    server.online = false;
    await press("checkbox", /Rex, matin : pas encore donné/);
    await waitFor(() => expect(sheetStore.loadQueue()).toHaveLength(1));

    server.online = true;
    post.mockClear();
    await fireEvent.press(screen.getByLabelText("Onglet Aujourd'hui"));
    await fireEvent.press(await screen.findByLabelText("Onglet Repas"));
    await waitFor(() => expect(sheetStore.loadQueue()).toEqual([]));
    expect(post.mock.calls.filter(([url]) => url === "/feeding/mark-batch")).toHaveLength(1);
});

describe("les soins", () => {
    it("se cochent depuis la feuille", async () => {
        await open("/repas", "meals-screen");
        await press("checkbox", "Rex, Sirop, matin : à donner");

        expect(post).toHaveBeenCalledWith("/treatments/doses", { doses: [{ treatment_id: 1, meal_slot: "morning" }] });
        expect(await screen.findByText(/^Donné par Jean à /)).toBeTruthy();
    });

    it("« pas pris » propose un rappel, enregistré comme un rappel de soin", async () => {
        await open("/sante", "health-screen");
        await press("button", "Rex, Sirop : pas pris");

        expect(post).toHaveBeenCalledWith("/treatments/doses", { doses: [{ treatment_id: 1, meal_slot: "morning" }], not_taken: true });
        await press("button", "Ajouter le rappel");
        await waitFor(() => expect(post).toHaveBeenCalledWith("/treatments/reminders", expect.objectContaining({ dose_ids: [9] })));
    });

    it("sans réseau, le soin reste à donner et l'écran le dit", async () => {
        await open("/sante", "health-screen");
        const box = await screen.findByRole("checkbox", { name: "Rex, Sirop, matin : à donner" });
        server.online = false;
        await fireEvent.press(box);

        expect(await screen.findByText("Pas de réseau. Réessayez dans un moment.")).toBeTruthy();
        expect(screen.getByRole("checkbox", { name: "Rex, Sirop, matin : à donner" })).not.toBeChecked();
    });

    it("ajoute un traitement avec une fraction et un dernier jour", async () => {
        await open("/sante", "health-screen");
        await press("button", "Ajouter un traitement");
        await press("button", "Ajouter le traitement");
        expect(screen.getByText("Choisissez au moins un animal.")).toBeTruthy();

        await press("checkbox", "Mina");
        await type("Médicament", "Cortivet");
        await press("radio", "Quantité ½");
        await type("Dernier jour du traitement (facultatif)", "0501");
        await press("button", "Ajouter le traitement");
        expect(screen.getByText(/Le dernier jour doit être une date complète/)).toBeTruthy();

        await type("Dernier jour du traitement (facultatif)", "05012027");
        await press("button", "Ajouter le traitement");
        await waitFor(() =>
            expect(post).toHaveBeenCalledWith("/treatments", expect.objectContaining({ pet_ids: [2], medication: "Cortivet", quantity: 0.5, unit: "comprimé", meal_slots: ["morning"], ends_on: "2027-01-05" })),
        );
    });
});

describe("les menus", () => {
    it("s'ajoutent après contrôle, avec leur part par animal", async () => {
        await open("/repas", "meals-screen");
        await press("button", "Ajouter un menu");
        await press("button", "Ajouter à la feuille");
        expect(screen.getByText("Indiquez qui mange.")).toBeTruthy();

        await press("checkbox", "Rex");
        await press("checkbox", "Mina");
        await press("radio", "Par animal");
        await type("Grammes par repas, par animal", "50g");
        await press("button", "Ajouter à la feuille");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/menus", expect.objectContaining({ pet_ids: [1, 2], food_type: "Croquettes", group_quantity: 100, meal_slots: ["morning", "evening"] })));
    });

    it("se modifient et se suppriment depuis la ligne", async () => {
        await open("/repas", "meals-screen");
        await fireEvent.press(await screen.findByTestId(/^open-1:/));
        await press("button", "Modifier");
        await type("Grammes par repas", "150");
        await press("button", "Enregistrer");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/menus", expect.objectContaining({ group_quantity: 150, replaces: [10, 11] })));

        await fireEvent.press(await screen.findByTestId(/^open-1:/));
        await press("button", "Supprimer");
        expect(del).not.toHaveBeenCalled();
        await press("button", "Supprimer pour de bon");
        await waitFor(() => expect(del).toHaveBeenCalledWith("/feeding/menus", { data: { schedule_ids: [10, 11] } }));
    });

    it("l'ordre des animaux s'enregistre pour le foyer", async () => {
        await open("/repas", "meals-screen");
        await fireEvent.press(await screen.findByTestId(/^open-1:/));
        await press("button", "Changer l'ordre des animaux");
        await press("button", "Descendre Rex");
        await press("button", "Enregistrer cet ordre");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/feeding/pet-order", { pet_ids: [2, 1] }));
    });
});

describe("les animaux", () => {
    it("s'ouvrent depuis la liste et leur fiche s'enregistre sans toucher à la date de naissance", async () => {
        await open("/animaux", "pets-screen");
        await press("button", /^Rex, Chien/);
        await screen.findByTestId("pet-screen");
        await type("Race (facultatif)", "Beagle");
        await press("button", "Enregistrer");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/pets/1", { name: "Rex", species: "dog", breed: "Beagle", gender: null, birth_date: "2020-05-01", is_active: true }));
    });

    it("s'ajoutent, puis la fiche propose le menu", async () => {
        server.pets.push(pet(3, "Lulu", "rabbit"));
        server.sheet = makeSheet({ lines: [] });
        await open("/animal/nouveau", "new-pet-screen");
        await press("button", "Ajouter l'animal");
        expect(screen.getByText("Le nom est obligatoire")).toBeTruthy();
        await type("Nom", "Lulu");
        await press("radio", "Lapin");
        await press("button", "Ajouter l'animal");

        expect(await screen.findByText("Lulu n'a pas encore de menu")).toBeTruthy();
        expect(post).toHaveBeenCalledWith("/pets", expect.objectContaining({ name: "Lulu", species: "rabbit" }));
    });

    it("la feuille n'est jamais remplacée par le menu d'un seul animal", async () => {
        await open("/repas", "meals-screen");
        await screen.findByText("Mina");
        await fireEvent.press(screen.getByLabelText("Onglet Animaux"));
        await press("button", /^Rex, Chien/);
        const all = server.sheet;
        server.sheet = makeSheet({ lines: [line(1, "Rex", "Croquettes", 200)] });
        await press("radio", "Menu");
        await waitFor(() => expect(get).toHaveBeenCalledWith("/feeding/sheet", { params: { pet_id: 1 } }));
        expect(sheetStore.loadCachedSheet()?.sheet.lines).toHaveLength(2);

        server.sheet = all;
        await press("button", "Retour");
        await fireEvent.press(await screen.findByLabelText("Onglet Repas"));
        expect(await within(screen.getByTestId("meals-screen")).findByText("Mina")).toBeTruthy();
    });

    it("la photo prise devient celle du profil, réduite", async () => {
        jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: true } as never);
        jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValue({ canceled: false, assets: [{ uri: "file:///grande.jpg", width: 4032, height: 3024 }] } as never);
        const append = jest.spyOn(FormData.prototype, "append");
        await open("/animal/1", "pet-screen");
        await fireEvent.press((await screen.findAllByRole("button", { name: "Prendre une photo" }))[0]);

        await waitFor(() => expect(post).toHaveBeenCalledWith("/pets/1/photos", expect.any(FormData), expect.objectContaining({ headers: { "Content-Type": "multipart/form-data" } })));
        expect(append).toHaveBeenCalledWith("photo", { uri: "file:///petite.jpg", name: "photo.jpg", type: "image/jpeg" });
        expect(append).toHaveBeenCalledWith("as_profile", "1");
        expect(jest.requireMock("expo-image-manipulator").ImageManipulator.resize).toHaveBeenCalledWith({ width: 1600 });
        expect(await screen.findByLabelText("Photo de Rex")).toBeTruthy();
    });

    it("appareil photo refusé : l'écran dit quoi faire", async () => {
        jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: false } as never);
        await open("/animal/1", "pet-screen");
        await fireEvent.press((await screen.findAllByRole("button", { name: "Prendre une photo" }))[0]);
        expect(await screen.findByText(/L'appareil photo est bloqué/)).toBeTruthy();
    });

    it("se suppriment après confirmation seulement", async () => {
        await open("/animal/1", "pet-screen");
        await press("button", "Supprimer Rex");
        expect(del).not.toHaveBeenCalled();
        await press("button", "Oui, supprimer pour de bon");
        await waitFor(() => expect(del).toHaveBeenCalledWith("/pets/1"));
    });
});

it("lit une date tapée", () => {
    expect(typeDate("05122026")).toBe("05/12/2026");
    expect(typedToDate("05/12/2026")).toBe("2026-12-05");
    expect(typedToDate("31/02/2026")).toBeNull();
    expect(typedToDate("05/12")).toBeNull();
    expect(typedToDate("")).toBe("");
    expect(dateToTyped("2020-05-01")).toBe("01/05/2020");
});

it("garde l'adresse complète d'une photo", () => {
    expect(photoUri("https://exemple.test/a.jpg")).toBe("https://exemple.test/a.jpg");
    expect(photoUri(null)).toBeUndefined();
});
