import type { AssistantReply } from "@gastonapp/shared/types/assistant";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { http } from "@/api/client";
import { localStore } from "@/device/localStore";
import { speech } from "@/voice/speech";
import { open, press, signIn, type } from "../test/app";
import { makeSheet, user } from "../test/fixtures";

type Listener = (event: unknown) => void;
const mockListeners = new Map<string, Set<Listener>>();

jest.mock("@/voice/speech", () => ({
    speech: {
        addListener: (name: string, listener: Listener) => {
            mockListeners.set(name, (mockListeners.get(name) ?? new Set()).add(listener));
            return { remove: () => mockListeners.get(name)?.delete(listener) };
        },
        requestPermissionsAsync: jest.fn(),
        start: jest.fn(),
        stop: jest.fn(),
        abort: jest.fn(),
    },
}));

const mic = jest.mocked(speech!);
const emit = (name: string, event: unknown = null) => act(async () => mockListeners.get(name)?.forEach((listener) => listener(event)));
const hear = (transcript: string, isFinal = false) => emit("result", { isFinal, results: [{ transcript, confidence: 1, segments: [] }] });

const CONSENT = `gaston.assistant.${user.id}`;

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const del = jest.spyOn(http, "delete");
const done: AssistantReply = { status: "executed", requestType: "batchMarkFeeding", conversationResponse: "C'est noté pour les chiens.", result: {} };
const askRation: AssistantReply = { status: "needs_confirmation", requestType: "updateFeedingSchedule", confirmationNeeded: { message: "Marley passera à 250 g de pâtée le soir." } };

const server = { answer: (async () => done) as () => Promise<AssistantReply>, conversations: [] as unknown[] };
const asked = () => post.mock.calls.filter(([url]) => url === "/ai").map(([, body]) => body as { prompt: string; confirmed: boolean; sessionId: string });
const stored = () => post.mock.calls.filter(([url]) => url.startsWith("/conversations"));

beforeEach(async () => {
    jest.clearAllMocks();
    mockListeners.clear();
    await signIn();
    localStore().setItem(CONSENT, "OpenAI");
    mic.requestPermissionsAsync.mockResolvedValue({ granted: true } as never);
    Object.assign(server, { answer: async () => done, conversations: [] });
    get.mockImplementation(async (url) => {
        if (url === "/auth/user") return { data: user };
        if (url === "/feeding/sheet") return { data: makeSheet({ pets: [{ id: 1, name: "Rex", species: "dog" }] }) };
        if (url === "/conversations") return { data: server.conversations };
        return { data: { data: [], treatments: [], stock: [], changes: [], foods: [], appointments: [], weights: [] } };
    });
    post.mockImplementation(async (url) => ({ data: url === "/ai" ? await server.answer() : { id: "c1" } }));
    del.mockResolvedValue({ data: null });
});

const write = async (phrase: string) => {
    await type("Votre phrase", phrase);
    await press("button", "Envoyer");
};

describe("l'accord avant la première phrase", () => {
    it("dit à qui partent les phrases et n'envoie rien avant l'accord", async () => {
        localStore().removeItem(CONSENT);
        await open("/assistant", "assistant-screen");
        expect(await screen.findByText(/envoie vos phrases à un service externe/)).toBeTruthy();
        expect(screen.queryByLabelText("Votre phrase")).toBeNull();
        await press("button", "J'accepte");
        await write("Rex a mangé");
        await waitFor(() => expect(asked()).toHaveLength(1));
        expect(localStore().getItem(CONSENT)).toBe("OpenAI");
    });

    it("se retire à tout moment", async () => {
        await open("/assistant", "assistant-screen");
        await press("button", "Ne plus envoyer mes phrases");
        expect(await screen.findByRole("button", { name: "J'accepte" })).toBeTruthy();
        expect(localStore().getItem(CONSENT)).toBeNull();
    });

    it("ne vaut pas pour une autre société", async () => {
        localStore().setItem(CONSENT, "Une autre");
        await open("/assistant", "assistant-screen");
        expect(await screen.findByRole("button", { name: "J'accepte" })).toBeTruthy();
    });
});

describe("écrire à l'assistant", () => {
    it("note, relit la feuille, et mène aux repas", async () => {
        await open("/repas", "meals-screen");
        await press("button", /^Assistant/);
        await screen.findByTestId("assistant-screen");
        get.mockClear();
        await write("J'ai nourri les chiens ce matin");

        expect(await screen.findByText("C'est noté pour les chiens.")).toBeTruthy();
        expect(asked()[0]).toMatchObject({ prompt: "J'ai nourri les chiens ce matin", confirmed: false });
        await waitFor(() => expect(get).toHaveBeenCalledWith("/feeding/sheet", expect.anything()));
        await press("button", "Voir les repas");
        expect(await screen.findByTestId("meals-screen")).toBeTruthy();
    });

    it("garde la conversation, dans l'ordre et une seule fois", async () => {
        await open("/assistant", "assistant-screen");
        await write("J'ai nourri les chiens ce matin");
        await screen.findByText("C'est noté pour les chiens.");
        await write("et les chats");
        await waitFor(() => expect(stored()).toHaveLength(3));
        expect(stored()[0]).toEqual(["/conversations", { title: "J'ai nourri les chiens ce matin", messages: [expect.objectContaining({ role: "user" }), expect.objectContaining({ role: "assistant", content: "C'est noté pour les chiens." })] }]);
        expect(stored().slice(1).map(([url, body]) => [url, (body as { role: string }).role])).toEqual([["/conversations/c1/messages", "user"], ["/conversations/c1/messages", "assistant"]]);
        expect(asked()[1].sessionId).toBe(asked()[0].sessionId);
    });

    it("ne change une ration qu'après confirmation", async () => {
        server.answer = async () => askRation;
        await open("/assistant?animal=Marley", "assistant-screen");
        await fireEvent.press(await screen.findByText(/Marley mange 80 grammes/));
        await press("button", "Envoyer");
        expect(await screen.findByText("Marley passera à 250 g de pâtée le soir.")).toBeTruthy();
        server.answer = async () => ({ ...done, requestType: "updateFeedingSchedule", conversationResponse: "Le menu de Marley est à jour." });
        await press("button", "Confirmer");
        expect(await screen.findByText("Le menu de Marley est à jour.")).toBeTruthy();
        expect(asked()[1]).toMatchObject({ prompt: "Marley mange 80 grammes de pâtée le soir", confirmed: true });
        expect(screen.queryByRole("button", { name: "Confirmer" })).toBeNull();
    });

    it("« ne rien changer » n'envoie rien", async () => {
        server.answer = async () => askRation;
        await open("/assistant", "assistant-screen");
        await write("Marley mange 250 g de pâtée le soir");
        await press("button", "Ne rien changer");
        expect(await screen.findByText("Rien n'a été modifié.")).toBeTruthy();
        expect(asked()).toHaveLength(1);
        expect(screen.queryByRole("button", { name: "Confirmer" })).toBeNull();
    });

    it("une question en attente ne se confirme plus après une autre phrase", async () => {
        server.answer = async () => askRation;
        await open("/assistant", "assistant-screen");
        await write("Marley mange 250 g de pâtée le soir");
        await screen.findByRole("button", { name: "Confirmer" });
        server.answer = async () => done;
        await write("J'ai nourri les chiens");
        await screen.findByText("C'est noté pour les chiens.");
        expect(screen.queryByRole("button", { name: "Confirmer" })).toBeNull();
    });

    it("dit que rien n'est noté quand le serveur refuse", async () => {
        server.answer = async () => {
            throw { response: { status: 422, data: { status: "failed", message: "C'est noté.", conversationResponse: "Je ne connais pas Rexou." } } };
        };
        await open("/assistant", "assistant-screen");
        await write("J'ai nourri Rexou");
        expect(await screen.findByText("Rien n'a été noté. Je ne connais pas Rexou.")).toBeTruthy();
    });

    it("sans réponse à temps, ne prétend pas que rien n'est noté", async () => {
        server.answer = async () => {
            throw Object.assign(new Error("timeout"), { code: "ECONNABORTED" });
        };
        await open("/assistant", "assistant-screen");
        await write("J'ai nourri les chiens");
        expect(await screen.findByText(/c'est peut-être déjà noté/)).toBeTruthy();
    });

    it("rouvre et supprime une conversation gardée", async () => {
        server.conversations = [{ id: "c9", title: "Vermifuge", updatedAt: "2026-12-20T10:00:00+01:00", messages: [{ id: "m1", role: "user", content: "Quand vermifuger Rex ?", metadata: null, timestamp: "" }, { id: "m2", role: "assistant", content: "Tous les trois mois.", metadata: null, timestamp: "" }] }];
        await open("/assistant", "assistant-screen");
        await press("button", "Conversations gardées");
        await fireEvent.press(await screen.findByText("Vermifuge"));
        expect(await screen.findByText("Tous les trois mois.")).toBeTruthy();
        await write("et Mina ?");
        await waitFor(() => expect(stored()[0]?.[0]).toBe("/conversations/c9/messages"));

        await press("button", "Conversations gardées");
        await press("button", "Supprimer « Vermifuge »");
        await press("button", "Oui, supprimer");
        await waitFor(() => expect(del).toHaveBeenCalledWith("/conversations/c9"));
        await waitFor(() => expect(screen.queryByText("Tous les trois mois.")).toBeNull());
    });
});

describe("parler à l'assistant", () => {
    it("écoute, puis envoie quand on arrête", async () => {
        await open("/assistant", "assistant-screen");
        await press("button", "Parler");
        await waitFor(() => expect(mic.start).toHaveBeenCalledWith(expect.objectContaining({ lang: "fr-FR", contextualStrings: ["Rex", "Croquettes", "Patee"] })));
        await hear("j'ai nourri");
        expect(screen.getByLabelText("Votre phrase").props.value).toBe("j'ai nourri");
        await press("button", "Arrêter et envoyer");
        await hear("j'ai nourri les chiens", true);
        await emit("end");
        expect(await screen.findByText("C'est noté pour les chiens.")).toBeTruthy();
        expect(asked().map((body) => body.prompt)).toEqual(["j'ai nourri les chiens"]);
    });

    it("après un silence, garde la phrase sans l'envoyer", async () => {
        await open("/assistant", "assistant-screen");
        await press("button", "Parler");
        await waitFor(() => expect(mic.start).toHaveBeenCalled());
        await hear("tous ont mangé ce matin", true);
        await emit("end");
        expect(await screen.findByText("Vérifiez la phrase, puis envoyez-la.")).toBeTruthy();
        expect(asked()).toEqual([]);
        await press("button", "Envoyer");
        await waitFor(() => expect(asked()).toHaveLength(1));
    });

    it("explique un micro refusé et mène aux réglages", async () => {
        mic.requestPermissionsAsync.mockResolvedValue({ granted: false } as never);
        await open("/assistant", "assistant-screen");
        await press("button", "Parler");
        expect(await screen.findByText(/Le micro est refusé/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Ouvrir les réglages" })).toBeTruthy();
        expect(mic.start).not.toHaveBeenCalled();
    });

    it("complète la phrase déjà écrite au lieu de l'effacer", async () => {
        await open("/assistant", "assistant-screen");
        await fireEvent.changeText(screen.getByLabelText("Votre phrase"), "ce matin");
        await press("button", "Parler");
        await waitFor(() => expect(mic.start).toHaveBeenCalled());
        await hear("Rex a tout mangé", true);
        expect(screen.getByLabelText("Votre phrase").props.value).toBe("ce matin Rex a tout mangé");
        await press("button", "Arrêter et envoyer");
        await emit("end");
        await waitFor(() => expect(asked().map((body) => body.prompt)).toEqual(["ce matin Rex a tout mangé"]));
    });

    it("garde la phrase écrite si le micro est refusé", async () => {
        mic.requestPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
        await open("/assistant", "assistant-screen");
        await fireEvent.changeText(screen.getByLabelText("Votre phrase"), "ce matin");
        await press("button", "Parler");
        expect(await screen.findByText(/Le micro est refusé/)).toBeTruthy();
        expect(screen.getByLabelText("Votre phrase").props.value).toBe("ce matin");
    });

    it("dit qu'il n'a rien entendu, et peut recommencer", async () => {
        await open("/assistant", "assistant-screen");
        await press("button", "Parler");
        await waitFor(() => expect(mic.start).toHaveBeenCalled());
        await emit("error", { error: "no-speech", message: "" });
        await emit("end");
        expect(await screen.findByText(/Je n'ai rien entendu/)).toBeTruthy();
        await press("button", "Parler");
        await waitFor(() => expect(mic.start).toHaveBeenCalledTimes(2));
    });
});
