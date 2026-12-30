import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Share } from "react-native";
import { http } from "@/api/client";
import { storage } from "@/auth/storage";
import { loadApp } from "../test/loadApp";

loadApp();

// Comme sur iOS juste après la connexion : l'événement d'affichage n'arrive jamais.
jest.mock("expo-router", () => {
    const actual = jest.requireActual("expo-router");
    return Object.create(actual, { useFocusEffect: { value: () => undefined, enumerable: true } });
});
const mockOpened = jest.fn();
jest.mock("@/today/useDayExtras", () => {
    const { useEffect } = jest.requireActual("react");
    const actual = jest.requireActual("@/today/useDayExtras");
    return {
        useDayExtras: (...args: unknown[]) => {
            useEffect(() => mockOpened(), []);
            return actual.useDayExtras(...args);
        },
    };
});
jest.mock("@expo-google-fonts/nunito", () => ({ useFonts: () => [true, null] }));
jest.mock("expo-sqlite/kv-store", () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => undefined, removeItemSync: () => true } }));
jest.mock("expo-secure-store", () => {
    const values = new Map<string, string>();
    return {
        getItemAsync: async (key: string) => values.get(key) ?? null,
        setItemAsync: async (key: string, value: string) => void values.set(key, value),
        deleteItemAsync: async (key: string) => void values.delete(key),
    };
});

const user = { id: 1, name: "Jean", email: "jean@example.com", family_id: 1, family_role: "master" };
const household = { id: 1, name: "Jean", members: [{ id: 1, name: "Jean", role: "master", is_me: true }] };
const token = "a1B2".repeat(16);

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const remove = jest.spyOn(http, "delete");

const answer = (routes: Record<string, unknown>) =>
    get.mockImplementation(async (url) => {
        if (!(url in routes)) throw { response: { status: 404 } };
        const found = routes[url];
        if (found instanceof Error) throw found;
        return { data: found };
    });

const openHousehold = async () => fireEvent.press(await screen.findByLabelText("Onglet Plus"));

const open = (initialUrl = "/") => renderRouter("./app", { initialUrl });

beforeEach(async () => {
    jest.clearAllMocks();
    await storage.remove("auth_token");
    await storage.remove("auth_user");
    answer({ "/auth/user": user, "/family": household });
});

describe("session", () => {
    it("sans jeton, ouvre la connexion ; après connexion, ouvre l'accueil et garde le jeton", async () => {
        post.mockResolvedValue({ data: { data: { user, token: "jeton" } } });
        await open();

        await fireEvent.changeText(await screen.findByLabelText("Adresse e-mail"), " jean@example.com ");
        await fireEvent.changeText(screen.getByLabelText("Mot de passe"), "secret-secret");
        await fireEvent.press(screen.getByRole("button", { name: "Se connecter" }));

        expect(await screen.findByTestId("today-screen")).toBeTruthy();
        expect(post).toHaveBeenCalledWith("/auth/login", { email: "jean@example.com", password: "secret-secret" });
        expect(await storage.get("auth_token")).toBe("jeton");
        expect(http.defaults.headers.common.Authorization).toBe("Bearer jeton");
        // Le garde de session ouvre l'accueil ; l'ouvrir une seconde fois laissait iOS sur un écran fermé.
        expect(mockOpened).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(get).toHaveBeenCalledWith("/feeding/sheet", expect.anything()));
    });

    it("l'inscription ouvre l'accueil et lit la feuille", async () => {
        post.mockResolvedValue({ data: { data: { user, token: "jeton" } } });
        await open("/inscription");

        await fireEvent.changeText(await screen.findByLabelText("Votre prénom"), "Jean");
        await fireEvent.changeText(screen.getByLabelText("Votre adresse e-mail"), "jean@example.com");
        await fireEvent.changeText(screen.getByLabelText("Un mot de passe (8 caractères au moins)"), "secret-secret");
        await fireEvent.press(screen.getByRole("button", { name: "Créer mon foyer" }));

        expect(await screen.findByTestId("today-screen")).toBeTruthy();
        await waitFor(() => expect(get).toHaveBeenCalledWith("/feeding/sheet", expect.anything()));
    });

    it("affiche le refus de l'API", async () => {
        post.mockRejectedValue({ response: { status: 422, data: { errors: { email: ["Adresse e-mail ou mot de passe incorrect."] } } } });
        await open();

        await fireEvent.press(await screen.findByRole("button", { name: "Se connecter" }));

        expect(await screen.findByText("Adresse e-mail ou mot de passe incorrect.")).toBeTruthy();
    });

    it("sans réseau, garde la session avec la dernière personne connue", async () => {
        await storage.set("auth_token", "jeton");
        await storage.set("auth_user", JSON.stringify(user));
        answer({ "/auth/user": new Error("Network Error"), "/family": new Error("Network Error") });
        await open();

        expect(await screen.findByTestId("today-screen")).toBeTruthy();
        expect(await storage.get("auth_token")).toBe("jeton");
    });

    it("un jeton refusé ramène à la connexion et est oublié", async () => {
        await storage.set("auth_token", "perime");
        get.mockRejectedValue({ response: { status: 401 } });
        await open();

        expect(await screen.findByTestId("login-screen")).toBeTruthy();
        expect(await storage.get("auth_token")).toBeNull();
    });

    it("se déconnecte et oublie le jeton même si l'API ne répond pas", async () => {
        await storage.set("auth_token", "jeton");
        post.mockRejectedValue(new Error("Network Error"));
        await open();

        await openHousehold();
        await fireEvent.press(await screen.findByRole("button", { name: "Se déconnecter" }));

        expect(await screen.findByTestId("login-screen")).toBeTruthy();
        expect(await storage.get("auth_token")).toBeNull();
    });
});

describe("compte", () => {
    it("l'inscription vérifie les champs avant d'appeler l'API", async () => {
        await open("/inscription");

        await fireEvent.press(await screen.findByRole("button", { name: "Créer mon foyer" }));

        expect(screen.getByText("Indiquez votre prénom.")).toBeTruthy();
        expect(post).not.toHaveBeenCalled();
    });

    it("la suppression demande le mot de passe et garde le compte si l'API refuse", async () => {
        await storage.set("auth_token", "jeton");
        remove.mockRejectedValueOnce({ response: { status: 422, data: { errors: { password: ["Le mot de passe est incorrect. Rien n'a été supprimé."] } } } });
        await open();

        await openHousehold();
        await fireEvent.press(await screen.findByRole("button", { name: "Supprimer mon compte" }));
        await fireEvent.changeText(screen.getByLabelText("Votre mot de passe, pour confirmer"), "faux");
        await fireEvent.press(screen.getByRole("button", { name: "Supprimer pour de bon" }));
        expect(await screen.findByText("Le mot de passe est incorrect. Rien n'a été supprimé.")).toBeTruthy();
        expect(await storage.get("auth_token")).toBe("jeton");

        remove.mockResolvedValueOnce({ data: {} });
        await fireEvent.press(screen.getByRole("button", { name: "Supprimer pour de bon" }));
        expect(await screen.findByTestId("login-screen")).toBeTruthy();
    });
});

describe("inviter", () => {
    const link = { token, url: `https://gaston.pet/rejoindre/${token}`, expires_at: "2027-01-06T10:00:00+01:00" };

    it("crée le lien, ouvre le partage, puis le coupe", async () => {
        await storage.set("auth_token", "jeton");
        answer({ "/auth/user": user, "/family": household, "/family/join-link": link });
        const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
        remove.mockResolvedValue({ data: {} });
        await open();
        await openHousehold();

        await fireEvent.press(await screen.findByRole("button", { name: "Inviter quelqu'un" }));

        expect(await screen.findByTestId("invite-link")).toHaveTextContent(link.url);
        expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining(link.url) }));
        await fireEvent.press(await screen.findByRole("button", { name: "Couper ce lien" }));
        expect(await screen.findByText("Le lien est coupé. Il ne permet plus de rejoindre le foyer.")).toBeTruthy();
        expect(remove).toHaveBeenCalledWith("/family/join-link");
        expect(screen.queryByTestId("invite-link")).toBeNull();
    });
});

describe("rejoindre un foyer", () => {
    beforeEach(() => {
        answer({ "/auth/user": user, "/family": household, [`/join/${token}`]: { family_name: "Chez nous", invited_by: "Marie", expires_at: "" } });
    });

    it("sans compte, s'inscrit avec le jeton du lien", async () => {
        post.mockResolvedValue({ data: { data: { user, token: "jeton" } } });
        await open(`/rejoindre/${token}`);

        expect(await screen.findByText("Marie vous invite à rejoindre « Chez nous »")).toBeTruthy();
        await fireEvent.changeText(screen.getByLabelText("Votre prénom"), "Jean");
        await fireEvent.changeText(screen.getByLabelText("Votre adresse e-mail"), "jean@example.com");
        await fireEvent.changeText(screen.getByLabelText("Un mot de passe (8 caractères au moins)"), "secret-secret");
        await fireEvent.press(screen.getByRole("button", { name: "Rejoindre le foyer" }));

        await waitFor(() => expect(post).toHaveBeenCalledWith("/auth/register", expect.objectContaining({ join_token: token })));
        expect(await screen.findByTestId("today-screen")).toBeTruthy();
    });

    it("avec un compte, se connecte puis retrouve l'invitation", async () => {
        post.mockResolvedValue({ data: { data: { user, token: "jeton" } } });
        await open(`/rejoindre/${token}`);

        await fireEvent.press(await screen.findByRole("button", { name: "J'ai déjà un compte" }));
        await fireEvent.changeText(await screen.findByLabelText("Adresse e-mail"), "jean@example.com");
        await fireEvent.changeText(screen.getByLabelText("Mot de passe"), "secret-secret");
        await fireEvent.press(screen.getByRole("button", { name: "Se connecter" }));

        expect(await screen.findByText("Vous êtes connecté en tant que Jean.")).toBeTruthy();
    });

    it("prévient de ce qu'on laisse, et laisse refuser", async () => {
        await storage.set("auth_token", "jeton");
        answer({ "/auth/user": user, "/family": household, "/pets": { data: [{ name: "Rex" }, { name: "Mina" }] }, [`/join/${token}`]: { family_name: "Chez nous", invited_by: "Marie", expires_at: "" } });
        await open(`/rejoindre/${token}`);

        expect(await screen.findByText(/Vos animaux y restent \(Rex, Mina\)/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Quitter mon foyer et rejoindre celui-ci" })).toBeTruthy();
        await fireEvent.press(screen.getByRole("button", { name: "Garder mon foyer" }));

        expect(await screen.findByTestId("today-screen")).toBeTruthy();
        expect(post).not.toHaveBeenCalledWith("/family/join", expect.anything());
    });

    it("prévient aussi quand le foyer actuel n'a pas pu être lu", async () => {
        await storage.set("auth_token", "jeton");
        await open(`/rejoindre/${token}`);

        expect(await screen.findByText(/Vous quitterez votre foyer actuel/)).toBeTruthy();
    });

    it("déjà dans ce foyer, n'annonce aucun départ", async () => {
        await storage.set("auth_token", "jeton");
        answer({ "/auth/user": user, "/family": household, "/pets": { data: [{ name: "Rex" }] }, [`/join/${token}`]: { family_name: "Chez nous", invited_by: "Marie", expires_at: "", already_in: true } });
        await open(`/rejoindre/${token}`);

        await fireEvent.press(await screen.findByRole("button", { name: "Ouvrir Gaston" }));
        expect(await screen.findByTestId("today-screen")).toBeTruthy();
    });

    it("connecté, rejoint puis relit la personne", async () => {
        await storage.set("auth_token", "jeton");
        answer({ "/auth/user": user, "/family": household, "/pets": { data: [] }, [`/join/${token}`]: { family_name: "Chez nous", invited_by: "Marie", expires_at: "" } });
        post.mockResolvedValue({ data: {} });
        await open(`/rejoindre/${token}`);

        await fireEvent.press(await screen.findByRole("button", { name: "Rejoindre ce foyer" }));

        await waitFor(() => expect(post).toHaveBeenCalledWith("/family/join", { token }));
        expect(await screen.findByTestId("today-screen")).toBeTruthy();
    });

    it("après avoir collé un lien puis s'être inscrit, la déconnexion ramène à la connexion", async () => {
        post.mockResolvedValue({ data: { data: { user, token: "jeton" } } });
        await open();
        await fireEvent.press(await screen.findByRole("button", { name: "J'ai reçu un lien pour rejoindre un foyer" }));
        await fireEvent.changeText(await screen.findByLabelText("Lien reçu"), `https://gaston.pet/rejoindre/${token}`);
        await fireEvent.press(screen.getByRole("button", { name: "Continuer" }));

        await fireEvent.changeText(await screen.findByLabelText("Votre prénom"), "Jean");
        await fireEvent.changeText(screen.getByLabelText("Votre adresse e-mail"), "jean@example.com");
        await fireEvent.changeText(screen.getByLabelText("Un mot de passe (8 caractères au moins)"), "secret-secret");
        await fireEvent.press(screen.getByRole("button", { name: "Rejoindre le foyer" }));
        await openHousehold();
        await fireEvent.press(await screen.findByRole("button", { name: "Se déconnecter" }));

        expect(await screen.findByTestId("login-screen")).toBeTruthy();
        expect(screen.queryByTestId("paste-link-screen")).toBeNull();
    });

    it("dit qu'un lien n'est plus valable", async () => {
        await open(`/rejoindre/${"z".repeat(64)}`);
        expect(await screen.findByText("Ce lien n'est plus valable")).toBeTruthy();
    });
});
