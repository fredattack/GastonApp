import type { OnboardingDraft, OnboardingReading, OnboardingRecord } from "@gastonapp/shared/types/onboarding";
import { EMPTY_DRAFT, memoryKey, setCount } from "@gastonapp/shared/utils/onboarding";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { http } from "@/api/client";
import { localStore } from "@/device/localStore";
import { open, press, signIn, type } from "../test/app";
import { makeSheet, user } from "../test/fixtures";

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const put = jest.spyOn(http, "put");
const CONSENT = `gaston.assistant.${user.id}`;

const reading = (said: Partial<OnboardingReading>): OnboardingReading => ({ status: "understood", message: null, counts: { dog: null, cat: null }, groups: [], pets: [], others: [], stock: [], ...said });
const pet = (name: string, breed: string) => ({ key: null, species: "dog" as const, name, breed, gender: null, birth_date: null, birth_date_is_approximate: false });
const down = () => Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK" });

const server: { record: OnboardingRecord; readings: (OnboardingReading | Error)[]; ai: unknown[] } = { record: { draft: null, created: {}, pets_count: 0, incomplete: [] }, readings: [], ai: [] };
const saved = () => put.mock.calls.filter(([url]) => url === "/onboarding").map(([, body]) => (body as { draft: OnboardingDraft }).draft);
const calls = (url: string) => post.mock.calls.filter(([called]) => called === url).map(([, body]) => body as Record<string, unknown>);

beforeEach(async () => {
    jest.clearAllMocks();
    await signIn();
    localStore().removeItem(CONSENT);
    localStore().removeItem(memoryKey(user.id));
    localStore().removeItem(`gaston.onboarding.plus-tard.${user.id}`);
    localStore().removeItem("gaston.notifications");
    Object.assign(server, { record: { draft: null, created: {}, pets_count: 0, incomplete: [] }, readings: [], ai: [] });
    get.mockImplementation(async (url) => {
        if (url === "/auth/user") return { data: user };
        if (url === "/onboarding") return { data: server.record };
        if (url === "/feeding/sheet") return { data: makeSheet({ pets: [], lines: [] }) };
        if (url === "/feeding/stock") return { data: { stock: [{ food_type: "Croquettes", daily: 1000, remaining: null, days_left: null }] } };
        if (url === "/family/join-link") return { data: { token: "t", url: "https://gaston.pet/rejoindre/t", expires_at: "2027-01-10T10:00:00+01:00" } };
        return { data: { data: [], treatments: [], stock: [], changes: [], foods: [], appointments: [], weights: [] } };
    });
    post.mockImplementation(async (url, body) => {
        if (url === "/onboarding/understand") {
            const next = server.readings.shift();
            if (next instanceof Error) throw next;
            return { data: next };
        }
        if (url === "/onboarding/pets") return { data: { created: Object.fromEntries((body as { pets: { key: string }[] }).pets.map((item, index) => [item.key, index + 1])), pets: [] } };
        if (url === "/ai") return { data: server.ai.shift() };
        return { data: {} };
    });
    put.mockResolvedValue({ data: {} });
});

const say = async (phrase: string) => {
    await type("Votre phrase", phrase);
    await press("button", "Envoyer");
};

const two = (step: OnboardingDraft["step"], more: Partial<OnboardingDraft> = {}): OnboardingDraft => ({
    ...EMPTY_DRAFT,
    step,
    pets: setCount([], "dog", 2).map((item, index) => ({ ...item, name: ["Nala", "Oscar"][index], breed: "Golden retriever" })),
    ...more,
});

const resume = (draft: OnboardingDraft, petsCount = 0) => {
    server.record = { ...server.record, draft, pets_count: petsCount };
};

describe("la première connexion", () => {
    it("s'ouvre seule, demande l'accord, puis crée les fiches après une seule confirmation", async () => {
        await open("/", "onboarding-screen");
        expect(await screen.findByText(/^Bonjour Jean, je suis Gaston$/)).toBeTruthy();
        await press("button", "Commencer avec Gaston");
        expect(await screen.findByText(/il envoie vos phrases à un service externe/)).toBeTruthy();
        expect(screen.queryByText(/OpenAI/)).toBeNull();
        await press("button", "Qui reçoit vos phrases ?");
        expect(await screen.findByText(/OpenAI/)).toBeTruthy();
        await press("button", "Fermer la fenêtre");
        await press("button", "J'accepte");

        server.readings = [
            reading({ counts: { dog: 2, cat: null } }),
            reading({ groups: [{ species: "dog", breed: "Golden retriever", count: 2 }] }),
            reading({ pets: [pet("Nala", "Golden retriever"), pet("Oskar", "Golden retriever")] }),
        ];
        await say("deux chiens");
        expect(await screen.findByText("2 animaux. C'est bien ça ?")).toBeTruthy();
        await press("button", "C'est bien ça");
        await say("deux goldens");
        expect(await screen.findByText("Le compte est bon, 2 sur 2.")).toBeTruthy();
        await say("Nala et Oscar");
        await press("button", "Corriger Oskar");
        await type("Nom", "Oscar");
        await press("button", "Enregistrer");
        await press("button", "Oui, c'est juste");
        await press("button", "Passer");
        expect(await screen.findByText(/À compléter plus tard : l'âge et le sexe des 2 chiens/)).toBeTruthy();
        expect(calls("/onboarding/pets")).toHaveLength(0);
        await press("button", "Créer les 2 fiches");
        expect(await screen.findByText("2 fiches créées.")).toBeTruthy();
        expect((calls("/onboarding/pets")[0].pets as { name: string }[]).map((item) => item.name)).toEqual(["Nala", "Oscar"]);
        await waitFor(() => expect(saved().at(-1)?.step).toBe("created"));
    });

    it("se remplit sans l'assistant quand on refuse", async () => {
        await open("/bienvenue", "onboarding-screen");
        await press("button", "Commencer avec Gaston");
        await press("button", "Non merci, je remplis moi-même");
        await press("button", "Un chien de plus");
        await press("button", "Un chien de plus");
        await type("Nom, chien 1", "Nala");
        await type("Race, chien 1", "Caniche");
        await press("button", "Tout vérifier");
        expect(await screen.findByText("Il manque un nom sur 2 chiens.")).toBeTruthy();
        await type("Nom, chien 2", "Rex");
        expect(screen.getByLabelText("Race, chien 2").props.value).toBe("Caniche");
        await press("button", "Tout vérifier");
        await press("button", "Créer les 2 fiches");
        expect(await screen.findByText("2 fiches créées.")).toBeTruthy();
        expect(screen.queryByLabelText("Votre phrase")).toBeNull();
        expect(calls("/onboarding/understand")).toHaveLength(0);
        await press("button", /^Les repas/);
        expect(await screen.findByTestId("meals-screen")).toBeTruthy();
    });

    it("garde la phrase sans réseau", async () => {
        localStore().setItem(CONSENT, "OpenAI");
        resume(two("dog-names"));
        await open("/bienvenue", "onboarding-screen");
        server.readings = [down(), reading({ pets: [{ ...pet("Oscar", "Caniche") }] })];
        await say("Oscar est un caniche");
        expect(await screen.findByText(/Pas de réseau. Je n'ai pas reçu votre phrase/)).toBeTruthy();
        expect(screen.getByText("Vos 2 animaux sont gardés.")).toBeTruthy();
        await press("button", "Réessayer");
        expect(await screen.findByText("Corrigé. Oscar : Caniche.")).toBeTruthy();
    });

    it("montre les menus avant de les écrire, puis passe à la suite", async () => {
        localStore().setItem(CONSENT, "OpenAI");
        resume(two("created", { done: [] }), 2);
        await open("/bienvenue", "onboarding-screen");
        await press("button", /^Les repas/);
        server.ai = [{ status: "needs_confirmation", confirmationNeeded: { message: "", rows: [{ who: "Nala et Oscar", lines: ["Matin et soir : 180 g de croquettes"] }] } }, { status: "executed" }];
        await say("180 grammes matin et soir");
        expect(within(await screen.findByTestId("onboarding-review")).getByText("Matin et soir : 180 g de croquettes")).toBeTruthy();
        expect(screen.getByText("Les conseils de Gaston ne remplacent pas l'avis d'un vétérinaire.")).toBeTruthy();
        await press("button", "Confirmer");
        expect(await screen.findByText(/Un traitement en cours/)).toBeTruthy();
        expect(calls("/ai").map((body) => [body.confirmed, body.review])).toEqual([
            [false, true],
            [true, true],
        ]);

        await press("button", "Passer");
        server.readings = [reading({ stock: [{ food: "Croquettes", grams: 12000 }] })];
        await say("un sac de 12 kilos");
        expect(await screen.findByText(/environ 12 jours/)).toBeTruthy();
        await press("button", "Confirmer");
        expect(await screen.findByText("Quelqu'un s'occupe des animaux avec vous ?")).toBeTruthy();
        await press("button", "Continuer");
        await fireEvent(await screen.findByLabelText("Un rendez-vous approche"), "valueChange", false);
        await press("button", "Activer ces rappels");
        await waitFor(() => expect(saved().at(-1)?.step).toBe("finished"));
        expect(JSON.parse(localStore().getItem("gaston.notifications") ?? "{}")).toMatchObject({ on: true, meals: true, reminders: false });
        expect(await screen.findByTestId("today-screen")).toBeTruthy();
    });
});

describe("la page Aujourd'hui pendant la première connexion", () => {
    it("propose de reprendre, ou de remettre à demain", async () => {
        resume({ ...EMPTY_DRAFT, step: "cat-breeds", pets: setCount(two("counts").pets, "cat", 3) });
        await open("/", "today-screen");
        const card = within(await screen.findByTestId("onboarding-resume"));
        expect(card.getByText("2 chiens")).toBeTruthy();
        expect(card.getByText("noms et races à dire")).toBeTruthy();
        await press("button", "Plus tard");
        expect(screen.queryByTestId("onboarding-resume")).toBeNull();
        expect(await screen.findByText("Rien de prévu pour l'instant")).toBeTruthy();
    });

    it("propose de compléter les fiches", async () => {
        localStore().setItem(CONSENT, "OpenAI");
        server.record = {
            draft: { ...EMPTY_DRAFT, step: "finished" },
            created: {},
            pets_count: 2,
            incomplete: [{ id: 5, species: "dog", name: "Tango", breed: null, gender: "male", birth_date: null, birth_date_is_approximate: false }],
        };
        await open("/", "today-screen");
        expect(await screen.findByText("L'âge de Tango. Quand vous voulez.")).toBeTruthy();
        await fireEvent.press(screen.getByTestId("onboarding-complete"));
        server.readings = [reading({ pets: [{ ...pet("Tango", ""), breed: null, birth_date: "2021-12-31", birth_date_is_approximate: true }] })];
        await say("Tango a cinq ans");
        await press("button", /Tango, mâle · \d ans environ/);
        await press("button", "Fermer la fenêtre");
        await press("button", "Enregistrer");
        await waitFor(() => expect(put).toHaveBeenCalledWith("/pets/5", { gender: "male", birth_date: "2021-12-31", birth_date_is_approximate: true }));
    });
});
