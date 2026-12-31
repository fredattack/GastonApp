import type { createAssistantService } from "../api/assistant";
import type { createComfortService } from "../api/comfort";
import { apiErrorMessage, isNetworkError } from "../api/errors";
import type { OnboardingService } from "../api/onboarding";
import type { createPetService } from "../api/pets";
import type { ReviewRow } from "../types/assistant";
import type { AfterStep, DraftPet, OnboardingDraft, OnboardingMode, OnboardingSpecies, OnboardingStep } from "../types/onboarding";
import { replyWhenNothingDone } from "./assistant";
import { gramsFromKilos } from "./comfort";
import {
    aboutOf,
    AFTER_STEPS,
    applyReading,
    changeNote,
    draftPetOf,
    editPet,
    EMPTY_DRAFT,
    manualStepAfter,
    namedPets,
    sameKey,
    setCount,
    settledStep,
    stepAfter,
    typeName,
} from "./onboarding";

export interface StockRow {
    food: string;
    /** Ce que les menus en demandent par jour, en grammes. */
    daily: number;
    /** En kilos, tel que la personne l'a écrit. */
    kilos: string;
}

export interface OnboardingState {
    status: "loading" | "ready" | "error";
    draft: OnboardingDraft;
    busy: "thinking" | "saving" | null;
    /** La dernière phrase de la personne à cette étape. */
    said: string | null;
    /** Ce que Gaston ajoute à sa question : une correction, un refus, une panne. */
    note: { tone: "info" | "ask" | "error" | "offline"; text: string } | null;
    /** La phrase n'est pas partie : elle est gardée pour réessayer. */
    unsent: string | null;
    /** Ce que l'assistant va écrire si la personne confirme. */
    review: { prompt: string; rows: ReviewRow[] } | null;
    stock: StockRow[];
}

/** La mémoire de l'appareil, pour les réponses que le serveur n'a pas encore reçues. */
export interface DraftMemory {
    read(): string | null;
    write(value: string | null): void;
}

interface Dependencies {
    onboarding: OnboardingService;
    assistant: ReturnType<typeof createAssistantService>;
    comfort: ReturnType<typeof createComfortService>;
    pets: ReturnType<typeof createPetService>;
    memory: DraftMemory;
    /** Le site ne peut pas envoyer de rappels : cette étape n'y existe pas. */
    reminders: boolean;
    /** Des animaux, des menus ou des soins viennent d'être écrits : le reste de l'application se relit. */
    onWritten: () => void;
}

const START: OnboardingState = { status: "loading", draft: EMPTY_DRAFT, busy: null, said: null, note: null, unsent: null, review: null, stock: [] };
const OFFLINE = "Pas de réseau. Je n'ai pas reçu votre phrase. Elle reste ici, vous ne devez pas la répéter.";
const SLOW = "Je mets trop de temps à répondre. Votre phrase reste ici, vous ne devez pas la répéter.";
const kilosOf = (grams: number): string => String(grams / 1000).replace(".", ",");
const isAfter = (step: OnboardingStep): step is AfterStep => (AFTER_STEPS as string[]).includes(step);

/** Déroule la première connexion : une question à la fois, et rien d'écrit avant une confirmation. */
export const createOnboardingEngine = ({ onboarding, assistant, comfort, pets: petService, memory, reminders, onWritten }: Dependencies) => {
    let state = START;
    let sending: Promise<void> | null = null;
    let latest: OnboardingDraft | null = null;
    /** Les animaux à compléter, tels qu'ils étaient à l'ouverture. */
    let before: DraftPet[] = [];
    let session = "";
    const listeners = new Set<() => void>();
    /** Les menus et les soins se dictent ; à la main, ils ont déjà leurs écrans dans l'application. */
    const steps = () => AFTER_STEPS.filter((step) => (reminders || step !== "reminders") && (state.draft.mode === "assistant" || (step !== "meals" && step !== "care")));

    const set = (change: Partial<OnboardingState>) => {
        state = { ...state, ...change };
        listeners.forEach((listener) => listener());
    };

    /** Envoie la dernière version ; ce qui change pendant l'envoi part juste après. */
    const upload = async () => {
        while (latest) {
            const draft = latest;
            latest = null;
            try {
                await onboarding.save(draft);
                if (memory.read() === JSON.stringify(draft)) memory.write(null);
            } catch {
                // Sans réseau, la mémoire de l'appareil garde les réponses jusqu'au prochain changement.
            }
        }
        sending = null;
    };

    /** Garde les réponses sur l'appareil tout de suite, puis sur le serveur. */
    const keep = (change: Partial<OnboardingDraft>) => {
        const draft = { ...state.draft, ...change };
        set({ draft });
        if (draft.step === "complete") return;
        memory.write(JSON.stringify(draft));
        latest = draft;
        sending ??= upload();
    };

    const goTo = (step: OnboardingStep, change: Partial<OnboardingDraft> = {}) => {
        set({ said: null, note: null, unsent: null, review: null });
        keep({ ...change, step, phrase: null });
        if (step === "stock") loadStock();
    };

    const loadStock = async () => {
        try {
            const foods = await comfort.stock();
            const typed = new Map(state.stock.map((row) => [sameKey(row.food), row.kilos]));
            set({ stock: foods.map((food) => ({ food: food.food_type, daily: food.daily, kilos: typed.get(sameKey(food.food_type)) ?? "" })) });
        } catch {
            set({ stock: [] });
        }
    };

    const failed = (phrase: string, error: unknown) => {
        const code = (error as { code?: string } | null)?.code;
        const late = code === "ECONNABORTED" || code === "ETIMEDOUT";
        const text = late ? SLOW : isNetworkError(error) ? OFFLINE : apiErrorMessage(error, "Je n'ai pas pu lire votre phrase. Réessayez, ou continuez à la main.");
        set({ busy: null, unsent: phrase, note: { tone: "offline", text } });
        keep({ phrase });
    };

    const understand = async (phrase: string) => {
        const { step, pets } = state.draft;
        const about = aboutOf(step);
        if (!about) return;
        const reading = await onboarding.understand(about, phrase, pets, about === "stock" ? state.stock.map((row) => row.food) : undefined);
        if (state.draft.step !== step) return;
        if (reading.status === "capped" || reading.status === "error") {
            set({ busy: null, unsent: phrase, note: { tone: "error", text: reading.message ?? "Réessayez, ou continuez à la main." } });
            return;
        }
        if (reading.status === "unclear") {
            set({ busy: null, note: { tone: "ask", text: reading.message ?? "Je n'ai pas compris. Pouvez-vous le dire autrement ?" } });
            return;
        }
        if (about === "stock") {
            let stock = state.stock;
            for (const { food, grams } of reading.stock) {
                const has = stock.some((row) => sameKey(row.food) === sameKey(food));
                stock = has ? stock.map((row) => (sameKey(row.food) === sameKey(food) ? { ...row, kilos: kilosOf(grams) } : row)) : [...stock, { food, daily: 0, kilos: kilosOf(grams) }];
            }
            set({ busy: null, stock });
            return;
        }
        const next = applyReading(pets, reading, step === "complete");
        const note = changeNote(pets, next, reading, step);
        const same = JSON.stringify(next) === JSON.stringify(pets);
        set({
            busy: null,
            note: note ? { tone: "info", text: note } : same && step !== "counts" ? { tone: "ask", text: "Je n'ai rien trouvé à changer. Pouvez-vous le dire autrement ?" } : null,
        });
        keep({ pets: next, step: settledStep(step, next), phrase: null });
    };

    const askAssistant = async (phrase: string) => {
        const { step } = state.draft;
        const reply = await assistant.ask(phrase, { review: true, sessionId: session });
        if (state.draft.step !== step) return;
        const rows = reply.confirmationNeeded?.rows;
        if (reply.status === "needs_confirmation" && rows) {
            set({ busy: null, review: { prompt: phrase, rows } });
            return;
        }
        if (reply.status === "executed") {
            set({ busy: null, note: { tone: "info", text: reply.conversationResponse || reply.message || "C'est noté." } });
            return;
        }
        set({ busy: null, note: { tone: "ask", text: replyWhenNothingDone(reply, "Je n'ai pas compris. Pouvez-vous le dire autrement ?") } });
    };

    const send = async (text: string) => {
        const phrase = text.trim();
        if (!phrase || state.busy) return;
        set({ busy: "thinking", said: phrase, note: null, unsent: null, review: null });
        try {
            await (state.draft.step === "meals" || state.draft.step === "care" ? askAssistant(phrase) : understand(phrase));
        } catch (error) {
            failed(phrase, error);
        }
        if (state.busy === "thinking") set({ busy: null });
    };

    /** Une écriture : un seul envoi à la fois, et l'erreur se lit à l'écran. */
    const write = async (work: () => Promise<void>, fallback: string) => {
        if (state.busy) return;
        set({ busy: "saving", note: null });
        try {
            await work();
        } catch (error) {
            set({ note: { tone: "error", text: isNetworkError(error) ? "Pas de réseau. Vos réponses sont gardées, réessayez dans un moment." : apiErrorMessage(error, fallback) } });
        }
        set({ busy: null });
    };

    const nextAfter = (done: AfterStep[]): OnboardingStep => {
        const all = steps();
        const from = all.indexOf(state.draft.step as AfterStep) + 1;
        return [...all.slice(from), ...all.slice(0, from)].find((step) => !done.includes(step)) ?? "finished";
    };

    /** L'étape est faite ou passée : la suivante s'ouvre. */
    const leaveAfter = () => {
        const { step } = state.draft;
        if (!isAfter(step)) return;
        const done = [...state.draft.done.filter((item) => item !== step), step];
        goTo(nextAfter(done), { done });
    };

    return {
        getState: () => state,
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },

        /** Reprend là où la personne en était, sur n'importe quel appareil. */
        async load(completing = false) {
            set({ ...START });
            session = `onboarding-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
            try {
                const record = await onboarding.get();
                const waiting = memory.read();
                if (completing && record.incomplete.length > 0) {
                    before = record.incomplete.map(draftPetOf);
                    set({ status: "ready", draft: { ...EMPTY_DRAFT, step: "complete", pets: before } });
                    return;
                }
                const draft = waiting ? (JSON.parse(waiting) as OnboardingDraft) : record.draft;
                const isOver = !draft || draft.step === "finished";
                if (completing || (isOver && record.pets_count > 0)) {
                    set({ status: "ready", draft: { ...EMPTY_DRAFT, step: "finished" } });
                    return;
                }
                const open = isOver ? EMPTY_DRAFT : { ...EMPTY_DRAFT, ...draft };
                // Les fiches ont été créées, mais la réponse du serveur s'est perdue en route.
                const created = Object.keys(record.created).length > 0;
                const step = created && !isAfter(open.step) ? "created" : open.step;
                if (isOver && created) await onboarding.forget();
                set({ status: "ready", draft: isOver ? EMPTY_DRAFT : { ...open, step }, unsent: open.phrase || null, said: open.phrase || null, note: open.phrase ? { tone: "offline", text: "Cette phrase n'est pas encore partie." } : null });
                if (isOver || waiting) keep({});
                if (state.draft.step === "stock") loadStock();
            } catch {
                set({ status: "error" });
            }
        },

        begin(mode: OnboardingMode) {
            goTo("counts", { mode });
        },
        setMode(mode: OnboardingMode) {
            set({ note: null, unsent: null, said: null });
            const { step } = state.draft;
            keep({ mode, phrase: null, step: mode === "assistant" ? settledStep(step, state.draft.pets) : step });
        },

        send,
        retry: () => (state.unsent ? send(state.unsent) : Promise.resolve()),

        setCount(species: OnboardingSpecies, count: number) {
            keep({ pets: setCount(state.draft.pets, species, count) });
        },
        typeName(key: string, name: string) {
            keep({ pets: typeName(state.draft.pets, key, name) });
        },
        editPet(key: string, change: Partial<DraftPet>) {
            keep({ pets: editPet(state.draft.pets, key, change) });
        },
        removePet(key: string) {
            const pets = state.draft.pets.filter((pet) => pet.key !== key);
            keep({ pets, step: settledStep(state.draft.step, pets) });
        },

        /** « C'est juste » ou « Passer » : la question suivante. */
        next() {
            const { step, mode, pets } = state.draft;
            if (isAfter(step)) leaveAfter();
            else goTo(mode === "manual" ? manualStepAfter(step, pets) : settledStep(stepAfter(step, pets), pets));
        },
        goTo,

        createPets: () =>
            write(async () => {
                const pets = namedPets(state.draft.pets);
                const { created } = await onboarding.createPets(pets);
                goTo("created", { pets: pets.map((pet) => ({ ...pet, id: created[pet.key] })) });
                onWritten();
            }, "Les fiches n'ont pas pu être créées. Réessayez."),

        /** Écrit les menus ou les soins relus par la personne. */
        confirm: () =>
            write(async () => {
                if (!state.review) return;
                const reply = await assistant.ask(state.review.prompt, { review: true, confirmed: true, sessionId: session });
                if (reply.status === "executed") {
                    onWritten();
                    leaveAfter();
                } else if (reply.confirmationNeeded?.rows) {
                    set({ review: { ...state.review, rows: reply.confirmationNeeded.rows }, note: { tone: "ask", text: "J'ai relu votre phrase. Est-ce toujours juste ?" } });
                } else {
                    set({ review: null, note: { tone: "ask", text: replyWhenNothingDone(reply, "Je n'ai pas pu le noter. Pouvez-vous le dire autrement ?") } });
                }
            }, "Je n'ai pas pu le noter. Réessayez."),

        typeStock(food: string, kilos: string) {
            set({ stock: state.stock.map((row) => (row.food === food ? { ...row, kilos } : row)) });
        },
        saveStock: () =>
            write(async () => {
                for (const row of state.stock) {
                    const grams = gramsFromKilos(row.kilos);
                    if (grams !== null) await comfort.setStock(row.food, grams);
                }
                onWritten();
                leaveAfter();
            }, "Les réserves n'ont pas pu être notées. Réessayez."),

        /** Complète les fiches déjà créées. */
        saveCompleted: () =>
            write(async () => {
                for (const pet of state.draft.pets) {
                    const old = before.find((item) => item.key === pet.key);
                    if (!pet.id || JSON.stringify(old) === JSON.stringify(pet)) continue;
                    await petService.update(pet.id, { gender: pet.gender, birth_date: pet.birth_date, birth_date_is_approximate: pet.birth_date_is_approximate });
                }
                onWritten();
                set({ draft: { ...state.draft, step: "finished" } });
            }, "Les fiches n'ont pas pu être complétées. Réessayez."),

        finish() {
            goTo("finished");
        },
        /** Attend que les dernières réponses soient parties. */
        settled: () => sending ?? Promise.resolve(),
    };
};

export type OnboardingEngine = ReturnType<typeof createOnboardingEngine>;

/** Combien de jours tient ce qui vient d'être écrit ; null si aucun menu n'en demande. */
export const stockDays = (row: StockRow): number | null => {
    const grams = gramsFromKilos(row.kilos);
    return grams === null || row.daily <= 0 ? null : Math.floor(grams / row.daily);
};

/** Une ligne de réserve ne peut pas être lue comme un nombre. */
export const stockProblem = (rows: StockRow[]): boolean => rows.some((row) => row.kilos.trim() !== "" && gramsFromKilos(row.kilos) === null);
