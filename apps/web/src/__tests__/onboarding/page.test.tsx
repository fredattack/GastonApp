import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OnboardingDraft, OnboardingReading, OnboardingRecord } from "@gastonapp/shared/types/onboarding";
import { EMPTY_DRAFT, setCount } from "@gastonapp/shared/utils/onboarding";
import { CompleteCard, ResumeCard } from "../../components/Onboarding/TodayCards";
import { useOnboardingRecord } from "../../hooks/useOnboardingRecord";
import OnboardingPage from "../../pages/Onboarding/OnboardingPage";

const api = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn(), forget: vi.fn(), understand: vi.fn(), createPets: vi.fn(), ask: vi.fn(), update: vi.fn(), stock: vi.fn(), setStock: vi.fn(), joinLink: vi.fn(), refreshPets: vi.fn() }));
const auth = vi.hoisted(() => ({ user: { id: 1, name: "Claire Dupont" } }));

vi.mock("../../services/OnboardingService", () => ({
    onboardingService: { get: api.get, save: api.save, forget: api.forget, understand: api.understand, createPets: api.createPets },
    assistantService: { ask: api.ask },
    petService: { update: api.update },
}));
vi.mock("../../services/ComfortService", () => ({ comfortService: { stock: api.stock, setStock: api.setStock } }));
vi.mock("../../services/HouseholdService", () => ({ householdService: { joinLink: api.joinLink }, joinUrl: (token: string) => `https://gaston.pet/rejoindre/${token}` }));
vi.mock("../../contexts/AuthContext", () => ({ useAuthContext: () => auth }));
vi.mock("../../contexts/PetsContext", () => ({ usePets: () => ({ pets: [], refreshPets: api.refreshPets }) }));

const reading = (said: Partial<OnboardingReading>): OnboardingReading => ({ status: "understood", message: null, counts: { dog: null, cat: null }, groups: [], pets: [], others: [], stock: [], ...said });
const dog = (name: string, breed: string) => ({ key: null, species: "dog" as const, name, breed, gender: null, birth_date: null, birth_date_is_approximate: false });
const two = (step: OnboardingDraft["step"], more: Partial<OnboardingDraft> = {}): OnboardingDraft => ({
    ...EMPTY_DRAFT,
    step,
    pets: setCount([], "dog", 2).map((item, index) => ({ ...item, name: ["Nala", "Oscar"][index], breed: "Golden retriever" })),
    ...more,
});
const record = (patch: Partial<OnboardingRecord> = {}): OnboardingRecord => ({ draft: null, created: {}, pets_count: 0, incomplete: [], ...patch });

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const Home = () => {
    const onboarding = useOnboardingRecord();
    return (
        <>
            <Where />
            {onboarding.record && onboarding.resuming && <ResumeCard record={onboarding.record} onLater={onboarding.later} />}
            {onboarding.record && !onboarding.resuming && <CompleteCard record={onboarding.record} />}
        </>
    );
};
const mount = (url = "/onboarding") =>
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/" element={<Home />} />
                <Route path="*" element={<Where />} />
            </Routes>
        </MemoryRouter>,
    );

const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole("button", { name }));
const say = async (phrase: string) => {
    fireEvent.change(await screen.findByLabelText("Votre phrase"), { target: { value: phrase } });
    await press("Envoyer");
};

beforeEach(() => {
    localStorage.clear();
    Object.values(api).forEach((mock) => mock.mockReset());
    api.get.mockResolvedValue(record());
    api.save.mockResolvedValue(undefined);
    api.stock.mockResolvedValue([{ food_type: "Croquettes", daily: 1000 }]);
    api.setStock.mockResolvedValue([]);
    api.createPets.mockResolvedValue({ created: { dog1: 1, dog2: 2 }, pets: [] });
});

describe("la première connexion sur le site", () => {
    it("s'ouvre seule pour une personne sans animal, et demande son accord sans nommer le fournisseur", async () => {
        mount("/");
        expect(await screen.findByText("Bonjour Claire, je suis Gaston")).toBeInTheDocument();
        await press("Commencer avec Gaston");
        expect(screen.getByText(/il envoie vos phrases à un service externe/)).toBeInTheDocument();
        expect(screen.queryByText(/OpenAI/)).toBeNull();
        await press("Qui reçoit vos phrases ?");
        expect(within(screen.getByRole("dialog")).getByText(/OpenAI/)).toBeInTheDocument();
    });

    it("crée les fiches après une seule confirmation", async () => {
        mount();
        await press("Commencer avec Gaston");
        await press("J'accepte");
        api.understand
            .mockResolvedValueOnce(reading({ counts: { dog: 2, cat: null } }))
            .mockResolvedValueOnce(reading({ groups: [{ species: "dog", breed: "Golden retriever", count: 2 }] }))
            .mockResolvedValueOnce(reading({ pets: [dog("Nala", "Golden retriever"), dog("Oskar", "Golden retriever")] }));
        await say("deux chiens");
        await press("C'est bien ça");
        await say("deux goldens");
        expect(await screen.findByText("Le compte est bon, 2 sur 2.")).toBeInTheDocument();
        await say("Nala et Oscar");
        await press("Corriger Oskar");
        fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Oscar" } });
        await press("Enregistrer");
        await press("Oui, c'est juste");
        await press("Passer");
        expect(screen.getByText("À compléter plus tard : l'âge et le sexe des 2 chiens.")).toBeInTheDocument();
        expect(api.createPets).not.toHaveBeenCalled();
        await press("Créer les 2 fiches");
        expect(await screen.findByText("2 fiches créées.")).toBeInTheDocument();
        expect(api.createPets.mock.calls[0][0].map((pet: { name: string }) => pet.name)).toEqual(["Nala", "Oscar"]);
        expect(api.refreshPets).toHaveBeenCalled();
    });

    it("se remplit sans l'assistant, puis ouvre la page des repas", async () => {
        mount();
        await press("Remplir moi-même");
        await press("Un chien de plus");
        await press("Un chien de plus");
        fireEvent.change(screen.getByLabelText("Nom, chien 1"), { target: { value: "Nala" } });
        fireEvent.change(screen.getByLabelText("Race (facultatif), chien 1"), { target: { value: "Caniche" } });
        await press("Tout vérifier");
        expect(screen.getByRole("alert")).toHaveTextContent("Il manque un nom sur 2 chiens.");
        fireEvent.change(screen.getByLabelText("Nom, chien 2"), { target: { value: "Rex" } });
        expect(screen.getByLabelText("Race (facultatif), chien 2")).toHaveValue("Caniche");
        await press("Tout vérifier");
        await press("Créer les 2 fiches");
        await press(/^Les repas/);
        expect(await screen.findByTestId("where")).toHaveTextContent("/repas");
        expect(api.understand).not.toHaveBeenCalled();
    });

    it("garde la phrase sans réseau", async () => {
        localStorage.setItem("gaston.assistant.1", "OpenAI");
        api.get.mockResolvedValue(record({ draft: two("dog-names") }));
        mount();
        api.understand.mockRejectedValueOnce(Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK" })).mockResolvedValueOnce(reading({ pets: [dog("Oscar", "Caniche")] }));
        await say("Oscar est un caniche");
        expect(await screen.findByText(/Je n'ai pas reçu votre phrase/)).toBeInTheDocument();
        expect(screen.getByText("Vos 2 animaux sont gardés.")).toBeInTheDocument();
        await press("Réessayer");
        expect(await screen.findByText("Corrigé. Oscar : Caniche.")).toBeInTheDocument();
    });

    it("prépare les repas, les réserves et le lien, sans proposer de rappels", async () => {
        localStorage.setItem("gaston.assistant.1", "OpenAI");
        api.get.mockResolvedValue(record({ draft: two("meals"), pets_count: 2 }));
        mount();
        api.ask.mockResolvedValueOnce({ status: "needs_confirmation", confirmationNeeded: { rows: [{ who: "Nala et Oscar", lines: ["Matin et soir : 180 g"] }] } }).mockResolvedValueOnce({ status: "executed" });
        await say("180 grammes");
        expect(await screen.findByText("Matin et soir : 180 g")).toBeInTheDocument();
        await press("Confirmer");
        expect(await screen.findByText(/Un traitement en cours/)).toBeInTheDocument();
        await press("Passer");
        api.understand.mockResolvedValueOnce(reading({ stock: [{ food: "Croquettes", grams: 12000 }] }));
        await say("un sac de 12 kilos");
        expect(await screen.findByText(/environ 12 jours/)).toBeInTheDocument();
        await press("Confirmer");
        api.joinLink.mockResolvedValue({ token: "abc" });
        await press("Envoyer le lien");
        expect(await screen.findByTestId("onboarding-link")).toHaveTextContent("https://gaston.pet/rejoindre/abc");
        api.get.mockResolvedValue(record({ draft: { ...EMPTY_DRAFT, step: "finished" }, pets_count: 2 }));
        await press("Continuer");
        expect(await screen.findByTestId("where")).toHaveTextContent("/");
        await waitFor(() => expect(api.save.mock.lastCall?.[0].step).toBe("finished"));
    });
});

describe("la page Aujourd'hui pendant la première connexion", () => {
    it("propose de reprendre, ou de remettre à demain", async () => {
        api.get.mockResolvedValue(record({ draft: { ...EMPTY_DRAFT, step: "cat-breeds", pets: setCount(two("counts").pets, "cat", 3) } }));
        mount("/");
        const card = within(await screen.findByTestId("onboarding-resume"));
        expect(card.getByText("2 chiens")).toBeInTheDocument();
        expect(card.getByText("noms et races à dire")).toBeInTheDocument();
        await press("Plus tard");
        expect(screen.queryByTestId("onboarding-resume")).toBeNull();
    });

    it("complète les fiches", async () => {
        localStorage.setItem("gaston.assistant.1", "OpenAI");
        api.get.mockResolvedValue(record({ draft: { ...EMPTY_DRAFT, step: "finished" }, pets_count: 1, incomplete: [{ id: 5, species: "dog", name: "Tango", breed: null, gender: "male", birth_date: null, birth_date_is_approximate: false }] }));
        mount("/");
        expect(await screen.findByText("L'âge de Tango. Quand vous voulez.")).toBeInTheDocument();
        fireEvent.click(screen.getByTestId("onboarding-complete"));
        await press("Tango, mâle · âge à compléter");
        fireEvent.change(screen.getByLabelText(/Date de naissance/), { target: { value: "2021-06-01" } });
        fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Enregistrer" }));
        await press("Enregistrer");
        await waitFor(() => expect(api.update).toHaveBeenCalledWith(5, { gender: "male", birth_date: "2021-06-01", birth_date_is_approximate: false }));
    });
});
