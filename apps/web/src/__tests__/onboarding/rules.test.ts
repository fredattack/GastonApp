import { describe, expect, it, vi } from "vitest";
import type { DraftPet, OnboardingDraft, OnboardingReading, OnboardingRecord } from "@gastonapp/shared/types/onboarding";
import {
    applyReading,
    detailText,
    EMPTY_DRAFT,
    groupsOf,
    missingText,
    namedPets,
    resumeLines,
    setCount,
    settledStep,
    stepAfter,
    stepText,
    typeName,
} from "@gastonapp/shared/utils/onboarding";
import { createOnboardingEngine, stockDays } from "@gastonapp/shared/utils/onboardingEngine";

const reading = (said: Partial<OnboardingReading>): OnboardingReading => ({ status: "understood", message: null, counts: { dog: null, cat: null }, groups: [], pets: [], others: [], stock: [], ...said });
const said = (species: "dog" | "cat", name: string | null, known: Partial<OnboardingReading["pets"][number]> = {}) => ({ key: null, species, name, breed: null, gender: null, birth_date: null, birth_date_is_approximate: false, ...known });

const BREEDS = reading({ groups: [{ species: "dog", breed: "Golden retriever", count: 3 }, { species: "dog", breed: "Berger australien", count: 2 }] });
const NAMES = reading({ pets: [...["Nala", "Oscar", "Praline"].map((name) => said("dog", name, { breed: "Golden retriever" })), ...["Ruby", "Tango"].map((name) => said("dog", name, { breed: "Berger australien" }))] });
const CATS = reading({
    groups: [{ species: "cat", breed: "Maine coon", count: 4 }, { species: "cat", breed: "Sacré de Birmanie", count: 2 }],
    pets: [...["Isis", "Loki", "Moka", "Plume"].map((name) => said("cat", name, { breed: "Maine coon" })), said("cat", "Neige", { breed: "Sacré de Birmanie" })],
});

const five = () => setCount([], "dog", 5);
const dogs = () => applyReading(applyReading(five(), BREEDS), NAMES);
const shape = (pets: DraftPet[], species: "dog" | "cat") => groupsOf(pets, species).map((group) => [group.label, group.pets.map((pet) => pet.name)]);

describe("les règles de la première connexion", () => {
    it("range les races puis les noms dans les places annoncées", () => {
        expect(shape(applyReading(five(), BREEDS), "dog")).toEqual([
            ["Golden retriever", [null, null, null]],
            ["Berger australien", [null, null]],
        ]);
        expect(shape(dogs(), "dog")).toEqual([
            ["Golden retriever", ["Nala", "Oscar", "Praline"]],
            ["Berger australien", ["Ruby", "Tango"]],
        ]);
    });

    it("prend tout d'un coup, et voit le nom qui manque", () => {
        const pets = applyReading(setCount(dogs(), "cat", 6), CATS);
        expect(shape(pets, "cat")).toEqual([
            ["Maine coon", ["Isis", "Loki", "Moka", "Plume"]],
            ["Sacré de Birmanie", ["Neige", null]],
        ]);
        expect(settledStep("cat-breeds", pets)).toBe("cat-names");
        expect(stepText("cat-names", pets).question).toBe("Il manque un nom. Comment s'appelle l'autre chat (Sacré de Birmanie)\u00a0?");
        const full = applyReading(pets, reading({ pets: [said("cat", "Saphir")] }));
        expect(shape(full, "cat")[1]).toEqual(["Sacré de Birmanie", ["Neige", "Saphir"]]);
        expect(full).toHaveLength(11);
    });

    it("corrige une race sans changer le nombre d'animaux", () => {
        const pets = applyReading(dogs(), reading({ pets: [said("dog", "ruby", { breed: "golden retrievers" })] }));
        expect(pets).toHaveLength(5);
        expect(shape(pets, "dog").map(([label, names]) => [label, names?.length])).toEqual([
            ["Golden retriever", 4],
            ["Berger australien", 1],
        ]);
    });

    it("corrige les nombres d'une race pas encore nommée", () => {
        const pets = applyReading(applyReading(five(), BREEDS), reading({ groups: [{ species: "dog", breed: "Golden retriever", count: 2 }, { species: "dog", breed: "Berger australien", count: 3 }] }));
        expect(shape(pets, "dog").map(([label, names]) => [label, names?.length])).toEqual([
            ["Golden retriever", 2],
            ["Berger australien", 3],
        ]);
    });

    it("ajoute une place quand il y a un animal de plus que prévu", () => {
        expect(applyReading(dogs(), reading({ pets: [said("dog", "Zoé", { breed: "Caniche" })] })).map((pet) => pet.name)).toEqual(["Nala", "Oscar", "Praline", "Ruby", "Tango", "Zoé"]);
    });

    it("retire d'abord les places dont on ne sait rien", () => {
        const pets = applyReading(five(), reading({ pets: [said("dog", "Nala")] }));
        expect(setCount(pets, "dog", 1).map((pet) => pet.name)).toEqual(["Nala"]);
    });

    it("reprend la race de l'animal précédent à la main", () => {
        let pets = typeName(setCount([], "dog", 2), "dog1", "Nala").map((pet) => (pet.key === "dog1" ? { ...pet, breed: "Caniche" } : pet));
        pets = typeName(pets, "dog2", "R");
        expect(pets[1]).toMatchObject({ name: "R", breed: "Caniche" });
        expect(typeName(pets.map((pet) => ({ ...pet, breed: "Teckel" })), "dog2", "Rex")[1].breed).toBe("Teckel");
    });

    it("ne redemande pas ce qui est déjà dit", () => {
        const known = dogs().map((pet) => ({ ...pet, gender: "male" as const, birth_date: "2020-01-01" }));
        expect(stepAfter("counts", known)).toBe("dog-breeds");
        expect(stepAfter("dog-names", known)).toBe("review");
        expect(stepAfter("dog-names", dogs())).toBe("dog-details");
        expect(stepAfter("dog-details", setCount(dogs(), "cat", 1))).toBe("cat-breeds");
        expect(stepAfter("counts", setCount([], "cat", 1))).toBe("cat-breeds");
        expect(stepText("cat-breeds", setCount([], "cat", 1)).question).toBe("Commençons par votre chat. De quelle race\u00a0?");
    });

    it("dit ce qui reste à compléter en une phrase", () => {
        const pets = applyReading(setCount(dogs(), "cat", 6), CATS).map((pet) => (pet.species === "dog" ? { ...pet, gender: "male" as const, birth_date: pet.name === "Tango" ? null : "2020-01-01" } : { ...pet, name: pet.name ?? "Saphir" }));
        expect(missingText(pets)).toBe("l'âge de Tango, l'âge et le sexe des 6 chats");
        expect(missingText([{ species: "dog", name: "Rex", gender: "male", birth_date: "2020-01-01" }])).toBeNull();
    });

    it("dit l'âge à peu près, ou la date exacte", () => {
        const pet = { ...dogs()[0], gender: "female" as const, birth_date: "2020-12-31", birth_date_is_approximate: true };
        const now = new Date("2026-12-31T12:00:00");
        expect(detailText(pet, now)).toBe("femelle · 6 ans environ");
        expect(detailText({ ...pet, birth_date: "2025-05-12", birth_date_is_approximate: false }, now)).toBe("femelle · 12 mai 2025");
        expect(detailText({ ...pet, birth_date: null }, now)).toBe("femelle · âge à compléter");
    });

    it("donne un nom provisoire à ceux qui n'en ont pas", () => {
        expect(namedPets(setCount(setCount([], "dog", 1), "cat", 2)).map((pet) => pet.name)).toEqual(["Chien sans nom", "Chat sans nom", "Chat sans nom 2"]);
    });

    it("rappelle où en était la personne", () => {
        const draft: OnboardingDraft = { ...EMPTY_DRAFT, step: "cat-breeds", pets: setCount(dogs(), "cat", 6) };
        expect(resumeLines(draft)).toEqual([
            { label: "5 chiens", detail: "notés" },
            { label: "6 chats", detail: "noms et races à dire" },
        ]);
    });
});

const setup = (record: Partial<OnboardingRecord> = {}, waiting: string | null = null) => {
    let kept = waiting;
    const onboarding = {
        get: vi.fn().mockResolvedValue({ draft: null, created: {}, pets_count: 0, incomplete: [], ...record }),
        save: vi.fn().mockResolvedValue(undefined),
        forget: vi.fn().mockResolvedValue(undefined),
        understand: vi.fn(),
        createPets: vi.fn(),
    };
    const assistant = { ask: vi.fn() };
    const comfort = { stock: vi.fn().mockResolvedValue([]), setStock: vi.fn().mockResolvedValue([]) };
    const pets = { update: vi.fn().mockResolvedValue({}) };
    const onWritten = vi.fn();
    const memory = { read: () => kept, write: (value: string | null) => { kept = value; } };
    const engine = createOnboardingEngine({ onboarding, assistant, comfort, pets, memory, reminders: true, onWritten } as unknown as Parameters<typeof createOnboardingEngine>[0]);
    return { engine, onboarding, assistant, comfort, pets, onWritten, memory };
};

describe("le déroulé de la première connexion", () => {
    it("garde chaque réponse et ne crée rien avant la confirmation", async () => {
        const { engine, onboarding, onWritten } = setup();
        await engine.load();
        engine.begin("assistant");
        onboarding.understand.mockResolvedValueOnce(reading({ counts: { dog: 5, cat: 0 } }));
        await engine.send("cinq chiens");
        engine.next();
        onboarding.understand.mockResolvedValueOnce(BREEDS);
        await engine.send("trois goldens et deux bergers");
        expect(engine.getState().draft.step).toBe("dog-names");
        onboarding.understand.mockResolvedValueOnce(NAMES);
        await engine.send("Nala, Oscar...");
        engine.next();
        engine.next();
        expect(engine.getState().draft.step).toBe("review");
        await engine.settled();
        expect(onboarding.save.mock.lastCall?.[0].pets).toHaveLength(5);
        expect(onboarding.createPets).not.toHaveBeenCalled();

        onboarding.createPets.mockResolvedValue({ created: { dog1: 11, dog2: 12, dog3: 13, dog4: 14, dog5: 15 }, pets: [] });
        await engine.createPets();
        expect(onWritten).toHaveBeenCalledOnce();
        expect(engine.getState().draft).toMatchObject({ step: "created", pets: [{ id: 11 }, {}, {}, {}, { id: 15 }] });
    });

    it("garde la phrase quand il n'y a pas de réseau, puis la renvoie", async () => {
        const { engine, onboarding } = setup();
        await engine.load();
        engine.begin("assistant");
        onboarding.understand.mockRejectedValueOnce(new Error("Network Error"));
        await engine.send("cinq chiens");
        expect(engine.getState()).toMatchObject({ unsent: "cinq chiens", busy: null, note: { tone: "offline" } });
        onboarding.understand.mockResolvedValueOnce(reading({ counts: { dog: 5, cat: null } }));
        await engine.retry();
        expect(engine.getState()).toMatchObject({ unsent: null, note: null });
        expect(engine.getState().draft.pets).toHaveLength(5);
    });

    it("reprend les réponses que le serveur n'avait pas reçues", async () => {
        const waiting = JSON.stringify({ ...EMPTY_DRAFT, step: "dog-names", pets: dogs() });
        const { engine, onboarding, memory } = setup({ draft: { ...EMPTY_DRAFT, step: "counts" } }, waiting);
        await engine.load();
        expect(engine.getState().draft.step).toBe("dog-names");
        await engine.settled();
        expect(onboarding.save).toHaveBeenCalledOnce();
        expect(memory.read()).toBeNull();
    });

    it("n'oublie pas les réponses quand le serveur ne répond pas", async () => {
        const { engine, onboarding, memory } = setup();
        await engine.load();
        onboarding.save.mockRejectedValue(new Error("Network Error"));
        engine.setCount("dog", 3);
        await engine.settled();
        expect(JSON.parse(memory.read() ?? "{}").pets).toHaveLength(3);
    });

    it("ne recommence pas si les fiches ont déjà été créées", async () => {
        const { engine } = setup({ draft: { ...EMPTY_DRAFT, step: "review", pets: dogs() }, created: { dog1: 1 }, pets_count: 5 });
        await engine.load();
        expect(engine.getState().draft.step).toBe("created");
    });

    it("n'écrit les menus qu'après confirmation, puis passe à la suite", async () => {
        const { engine, assistant } = setup({ draft: { ...EMPTY_DRAFT, step: "meals", pets: dogs() }, pets_count: 5 });
        await engine.load();
        assistant.ask.mockResolvedValueOnce({ status: "needs_confirmation", confirmationNeeded: { rows: [{ who: "Les 5 chiens", lines: ["Repas du matin : 180 g"] }] } });
        await engine.send("180 grammes");
        expect(engine.getState().review?.rows).toHaveLength(1);
        assistant.ask.mockResolvedValueOnce({ status: "executed" });
        await engine.confirm();
        expect(assistant.ask).toHaveBeenLastCalledWith("180 grammes", expect.objectContaining({ confirmed: true, review: true }));
        expect(engine.getState().draft).toMatchObject({ step: "care", done: ["meals"] });
    });

    it("remplit les réserves dites et compte les jours", async () => {
        const { engine, onboarding, comfort } = setup({ draft: { ...EMPTY_DRAFT, step: "care" }, pets_count: 5 });
        comfort.stock.mockResolvedValue([{ food_type: "Croquettes", daily: 1640 }]);
        await engine.load();
        engine.next();
        await vi.waitFor(() => expect(engine.getState().stock).toHaveLength(1));
        onboarding.understand.mockResolvedValue(reading({ stock: [{ food: "croquettes", grams: 12000 }] }));
        await engine.send("un sac de 12 kilos");
        expect(engine.getState().stock[0].kilos).toBe("12");
        expect(stockDays(engine.getState().stock[0])).toBe(7);
        await engine.saveStock();
        expect(comfort.setStock).toHaveBeenCalledWith("Croquettes", 12000);
        expect(engine.getState().draft.step).toBe("people");
    });

    it("complète les fiches créées, seulement celles qui changent", async () => {
        const incomplete = [
            { id: 5, species: "dog" as const, name: "Tango", breed: null, gender: "male" as const, birth_date: null, birth_date_is_approximate: false },
            { id: 6, species: "cat" as const, name: "Neige", breed: null, gender: null, birth_date: null, birth_date_is_approximate: false },
        ];
        const { engine, onboarding, pets } = setup({ draft: { ...EMPTY_DRAFT, step: "finished" }, incomplete, pets_count: 2 });
        await engine.load(true);
        onboarding.understand.mockResolvedValue(reading({ pets: [said("dog", "Tango", { birth_date: "2021-12-31", birth_date_is_approximate: true }), said("dog", "Inconnu")] }));
        await engine.send("Tango a cinq ans");
        expect(engine.getState().draft.pets).toHaveLength(2);
        await engine.saveCompleted();
        expect(pets.update.mock.calls).toEqual([[5, { gender: "male", birth_date: "2021-12-31", birth_date_is_approximate: true }]]);
        expect(engine.getState().draft.step).toBe("finished");
        expect(onboarding.save).not.toHaveBeenCalled();
    });

    it("à la main, passe les étapes qui se dictent", async () => {
        const { engine } = setup({ draft: { ...EMPTY_DRAFT, mode: "manual", step: "created", pets: dogs() }, pets_count: 5 });
        await engine.load();
        engine.goTo("stock");
        engine.next();
        engine.next();
        engine.next();
        expect(engine.getState().draft.step).toBe("finished");
    });
});
