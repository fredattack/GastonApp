import type {
    AfterStep,
    DraftPet,
    IncompletePet,
    OnboardingAbout,
    OnboardingDraft,
    OnboardingReading,
    OnboardingRecord,
    OnboardingSpecies,
    OnboardingStep,
    SpeciesStep,
} from "../types/onboarding";
import { petAgeText } from "./pets";
import { HOUSE_TIMEZONE } from "./sheet";

/** Les règles du parcours de première connexion, les mêmes sur le téléphone et sur le site. */

export const SPECIES_ORDER: OnboardingSpecies[] = ["dog", "cat"];
export const MAX_PER_SPECIES = 50;
export const AFTER_STEPS: AfterStep[] = ["meals", "care", "stock", "people", "reminders"];

export const EMPTY_DRAFT: OnboardingDraft = { step: "welcome", mode: "assistant", phrase: null, done: [], pets: [] };

const NUMBERS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const WORDS: Record<OnboardingSpecies, [string, string]> = { dog: ["chien", "chiens"], cat: ["chat", "chats"] };

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const list = (items: string[]): string => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`);

export const speciesText = (species: OnboardingSpecies, count: number): string => `${count} ${WORDS[species][count > 1 ? 1 : 0]}`;
export const petsText = (count: number): string => `${count} ${count > 1 ? "animaux" : "animal"}`;
export const sheetsText = (count: number): string => (count > 1 ? `les ${count} fiches` : "la fiche");

export const petsOf = (pets: DraftPet[], species: OnboardingSpecies): DraftPet[] => pets.filter((pet) => pet.species === species);
export const presentSpecies = (pets: DraftPet[]): OnboardingSpecies[] => SPECIES_ORDER.filter((species) => petsOf(pets, species).length > 0);

/** Pour comparer deux noms ou deux races sans tenir compte des accents, des majuscules ni du pluriel. */
export const sameKey = (text: string | null): string =>
    (text ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/[\s-]+/)
        .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word))
        .join(" ")
        .trim();

const newPet = (pets: DraftPet[], species: OnboardingSpecies): DraftPet => {
    const last = petsOf(pets, species).reduce((max, pet) => Math.max(max, Number(pet.key.slice(species.length)) || 0), 0);
    return { key: `${species}${last + 1}`, species, name: null, breed: null, gender: null, birth_date: null, birth_date_is_approximate: false };
};

const known = (pet: DraftPet): number => (pet.name ? 8 : 0) + (pet.gender ? 2 : 0) + (pet.birth_date ? 2 : 0) + (pet.breed ? 1 : 0);

/** Ajoute des places vides, ou retire d'abord celles dont on ne sait presque rien. */
export const setCount = (pets: DraftPet[], species: OnboardingSpecies, count: number): DraftPet[] => {
    const wanted = Math.min(MAX_PER_SPECIES, Math.max(0, count));
    let next = pets;
    while (petsOf(next, species).length < wanted) next = [...next, newPet(next, species)];
    while (petsOf(next, species).length > wanted) {
        const least = [...petsOf(next, species)].reverse().reduce((min, pet) => (known(pet) < known(min) ? pet : min));
        next = next.filter((pet) => pet.key !== least.key);
    }
    return [...petsOf(next, "dog"), ...petsOf(next, "cat")];
};

export const editPet = (pets: DraftPet[], key: string, change: Partial<DraftPet>): DraftPet[] => pets.map((pet) => (pet.key === key ? { ...pet, ...change } : pet));

/** À la main : la race de l'animal précédent est reprise dès qu'on écrit un nom. */
export const typeName = (pets: DraftPet[], key: string, name: string): DraftPet[] => {
    const same = petsOf(pets, pets.find((pet) => pet.key === key)?.species ?? "dog");
    const index = same.findIndex((pet) => pet.key === key);
    const breed = same[index]?.breed === null && !same[index].name && name ? (same[index - 1]?.breed ?? null) : same[index]?.breed;
    return editPet(pets, key, { name: name === "" ? null : name, breed: breed ?? null });
};

const applyGroups = (pets: DraftPet[], groups: OnboardingReading["groups"]): DraftPet[] => {
    let next = pets;
    const of = (group: OnboardingReading["groups"][number]) => petsOf(next, group.species).filter((pet) => sameKey(pet.breed) === sameKey(group.breed));
    for (const group of groups) {
        const spare = of(group).filter((pet) => !pet.name);
        const excess = of(group).length - group.count;
        for (const pet of excess > 0 ? spare.slice(-excess) : []) next = editPet(next, pet.key, { breed: null });
    }
    for (const group of groups) {
        for (const pet of of(group)) next = editPet(next, pet.key, { breed: group.breed });
        while (of(group).length < group.count) {
            const free = petsOf(next, group.species).filter((pet) => !pet.breed);
            const place = free.find((pet) => !pet.name) ?? free[0];
            if (place) next = editPet(next, place.key, { breed: group.breed });
            else if (petsOf(next, group.species).length < MAX_PER_SPECIES) next = editPet(setCount(next, group.species, petsOf(next, group.species).length + 1), newPet(next, group.species).key, { breed: group.breed });
            else break;
        }
    }
    return next;
};

/** La place dont parle la phrase : par sa clé, son nom, puis une place sans nom de la même race. */
const placeOf = (pets: DraftPet[], said: OnboardingReading["pets"][number]): DraftPet | undefined => {
    const byKey = pets.find((pet) => said.key !== null && pet.key === said.key);
    if (byKey) return byKey;
    const same = petsOf(pets, said.species);
    const byName = said.name ? same.find((pet) => sameKey(pet.name) === sameKey(said.name)) : undefined;
    if (byName) return byName;
    const free = same.filter((pet) => !pet.name);
    const byBreed = said.breed ? free.find((pet) => sameKey(pet.breed) === sameKey(said.breed)) : undefined;
    return byBreed ?? free.find((pet) => !pet.breed) ?? (said.breed ? undefined : free[0]);
};

/**
 * Range dans le brouillon ce que l'assistant a compris. Une réponse ne retire jamais un animal qui a un nom :
 * seul le nombre total le peut, et la personne le voit.
 */
export const applyReading = (pets: DraftPet[], reading: OnboardingReading, closed = false): DraftPet[] => {
    let next = pets;
    if (!closed) {
        for (const species of SPECIES_ORDER) {
            const count = reading.counts[species];
            if (count !== null) next = setCount(next, species, count);
        }
        next = applyGroups(next, reading.groups);
    }
    for (const said of reading.pets) {
        let place = placeOf(next, said);
        if (!place && !closed && said.name && petsOf(next, said.species).length < MAX_PER_SPECIES) {
            const { key } = newPet(next, said.species);
            next = setCount(next, said.species, petsOf(next, said.species).length + 1);
            place = next.find((pet) => pet.key === key);
        }
        if (!place) continue;
        const already = next.find((pet) => sameKey(pet.breed) === sameKey(said.breed) && pet.breed)?.breed;
        next = editPet(next, place.key, {
            ...(said.name ? { name: said.name } : {}),
            ...(said.breed ? { breed: already ?? said.breed } : {}),
            ...(said.gender ? { gender: said.gender } : {}),
            ...(said.birth_date ? { birth_date: said.birth_date, birth_date_is_approximate: said.birth_date_is_approximate } : {}),
        });
    }
    return next;
};

export interface BreedGroup {
    breed: string | null;
    label: string;
    pets: DraftPet[];
}

export const groupsOf = (pets: DraftPet[], species: OnboardingSpecies): BreedGroup[] => {
    const groups: BreedGroup[] = [];
    for (const pet of petsOf(pets, species)) {
        const group = groups.find((item) => sameKey(item.breed) === sameKey(pet.breed));
        if (group) group.pets.push(pet);
        else groups.push({ breed: pet.breed, label: pet.breed || "Race à compléter", pets: [pet] });
    }
    return [...groups.filter((group) => group.breed), ...groups.filter((group) => !group.breed)];
};

/** Un animal sans nom a quand même une fiche : « Chat sans nom », puis « Chat sans nom 2 ». */
export const namedPets = (pets: DraftPet[]): DraftPet[] => {
    const unnamed: Record<OnboardingSpecies, number> = { dog: 0, cat: 0 };
    return pets.map((pet) => {
        if (pet.name?.trim()) return { ...pet, name: pet.name.trim(), breed: pet.breed?.trim() || null };
        unnamed[pet.species] += 1;
        const rank = unnamed[pet.species];
        return { ...pet, breed: pet.breed?.trim() || null, name: `${capital(WORDS[pet.species][0])} sans nom${rank > 1 ? ` ${rank}` : ""}` };
    });
};

const exactDate = (iso: string): string => new Intl.DateTimeFormat("fr-BE", { day: "numeric", month: "long", year: "numeric", timeZone: HOUSE_TIMEZONE }).format(new Date(`${iso}T12:00:00`));

/** « femelle · 6 ans environ », « mâle · âge à compléter » */
export const detailText = (pet: DraftPet, now: Date = new Date()): string => {
    if (!pet.gender && !pet.birth_date) return "sexe et âge à compléter";
    const gender = pet.gender ? (pet.gender === "male" ? "mâle" : "femelle") : "sexe à compléter";
    if (!pet.birth_date) return `${gender} · âge à compléter`;
    return `${gender} · ${pet.birth_date_is_approximate ? petAgeText(pet.birth_date, now, true) : exactDate(pet.birth_date)}`;
};

type Missing = Pick<DraftPet, "species" | "name" | "gender" | "birth_date">;

const missingKind = (pet: Missing): string | null => {
    const parts = [pet.name ? null : "le nom", pet.birth_date ? null : "l'âge", pet.gender ? null : "le sexe"].filter((part): part is string => part !== null);
    return parts.length > 0 ? list(parts) : null;
};

/** « l'âge de Tango, l'âge et le sexe des 6 chats » ; null si tout est dit. */
export const missingText = (pets: Missing[]): string | null => {
    const parts: string[] = [];
    for (const species of SPECIES_ORDER) {
        const all = pets.filter((pet) => pet.species === species);
        for (const kind of new Set(all.map(missingKind))) {
            if (!kind) continue;
            const some = all.filter((pet) => missingKind(pet) === kind);
            const names = some.map((pet) => pet.name).filter((name): name is string => !!name);
            const who = () => {
                if (some.length > 1 && some.length === all.length) return `des ${speciesText(species, some.length)}`;
                if (names.length === some.length && names.length <= 3) return `de ${list(names)}`;
                return some.length === 1 ? `d'un ${WORDS[species][0]}` : `de ${speciesText(species, some.length)}`;
            };
            parts.push(`${kind} ${who()}`);
        }
    }
    return parts.length > 0 ? parts.join(", ") : null;
};

export const isSpeciesStep = (step: OnboardingStep): step is SpeciesStep => /^(dog|cat)-/.test(step);
export const speciesOfStep = (step: OnboardingStep): OnboardingSpecies | null => (isSpeciesStep(step) ? (step.slice(0, 3) as OnboardingSpecies) : null);

const isDetailed = (pet: DraftPet) => !!pet.gender && !!pet.birth_date;

/** L'étape qui suit, avec l'assistant : on ne redemande pas ce qui a déjà été dit. */
export const stepAfter = (step: OnboardingStep, pets: DraftPet[]): OnboardingStep => {
    const present = presentSpecies(pets);
    const species = speciesOfStep(step);
    if (step === "counts") return present[0] ? `${present[0]}-breeds` : "counts";
    if (!species) return step;
    const own = petsOf(pets, species);
    if (step.endsWith("breeds")) return `${species}-names`;
    if (step.endsWith("names") && own.some((pet) => !isDetailed(pet))) return `${species}-details`;
    const next = present[present.indexOf(species) + 1];
    return next ? `${next}-breeds` : "review";
};

/** À la main, chaque espèce tient sur un écran ; la première est avec les nombres. */
export const manualStepAfter = (step: OnboardingStep, pets: DraftPet[]): OnboardingStep => {
    const present = presentSpecies(pets);
    const species = speciesOfStep(step) ?? present[0];
    const next = species && present[present.indexOf(species) + 1];
    if (!species) return "counts";
    return next ? `${next}-names` : "review";
};

export const aboutOf = (step: OnboardingStep): OnboardingAbout | null => {
    if (step === "counts" || step === "review" || step === "complete" || step === "stock") return step;
    return speciesOfStep(step);
};

/** Là où une réponse mène d'elle-même : les races complètes appellent les noms, déjà dits ou non. */
export const settledStep = (step: OnboardingStep, pets: DraftPet[]): OnboardingStep => {
    const species = speciesOfStep(step);
    if (pets.length === 0 && (species || step === "review")) return "counts";
    if (!species) return step;
    const own = petsOf(pets, species);
    // Finalement, il n'y a pas d'animal de cette espèce.
    if (own.length === 0) return settledStep(`${presentSpecies(pets)[0]}-breeds`, pets);
    if (!step.endsWith("breeds")) return step;
    return (own.every((pet) => pet.breed) || own.some((pet) => pet.name)) ? `${species}-names` : step;
};

/** « Le compte est bon, 5 sur 5. » */
export const breedsText = (own: DraftPet[]): string => {
    const known = own.filter((pet) => pet.breed).length;
    if (own.length === 1) return known ? "C'est noté." : "Sans la race pour l'instant.";
    return known === own.length ? `Le compte est bon, ${known} sur ${own.length}.` : `J'ai la race de ${known} sur ${own.length}. Le reste pourra attendre.`;
};

export interface StepText {
    title: string;
    /** De 1 à 4 pendant la création des fiches, sinon rien. */
    progress: number | null;
    question: string;
    hint?: string;
    examples?: string[];
}

const AFTER_TEXTS: Record<AfterStep, StepText> = {
    meals: { title: "Les repas", progress: null, question: "Que mangent-ils, et quand ?", examples: ["Les chiens, 180 grammes de croquettes matin et soir", "Tous les chats mangent 60 grammes de croquettes le matin"] },
    care: { title: "Les soins", progress: null, question: "Un traitement en cours ? Un vaccin ou un rendez-vous à venir ?", examples: ["Un demi-comprimé matin et soir pendant dix jours", "Vermifuge pour tous le 15 janvier, puis tous les trois mois"] },
    stock: { title: "Les réserves", progress: null, question: "Qu'avez-vous en réserve pour les nourrir ?", examples: ["Un sac de croquettes de 12 kilos et 24 boîtes de pâtée de 400 grammes"] },
    people: { title: "Les personnes", progress: null, question: "Quelqu'un s'occupe des animaux avec vous ?" },
    reminders: { title: "Les rappels", progress: null, question: "Dernière question. Quand dois-je vous prévenir ?" },
};

export const AFTER_ROWS: Record<Exclude<AfterStep, "reminders">, { title: string; detail: string }> = {
    meals: { title: "Les repas", detail: "Qui mange quoi, et quand" },
    care: { title: "Les soins et rendez-vous", detail: "Traitements, vaccins, vermifuge" },
    stock: { title: "Les réserves", detail: "Ce qui reste, et pour combien de jours" },
    people: { title: "Les personnes", detail: "Qui vous aide avec les animaux" },
};

const possessive = (species: OnboardingSpecies) => `Vos ${WORDS[species][1]}`;

const missingNameQuestion = (own: DraftPet[], species: OnboardingSpecies): string => {
    const unnamed = own.filter((pet) => !pet.name);
    const [group] = groupsOf(unnamed, species);
    if (unnamed.length > 1) return `Il manque ${NUMBERS[unnamed.length] ?? unnamed.length} noms. Comment s'appellent-ils ?`;
    return `Il manque un nom. Comment s'appelle ${own.length > 1 ? `l'autre ${WORDS[species][0]}` : `votre ${WORDS[species][0]}`}${group?.breed ? ` (${group.breed})` : ""} ?`;
};

const speciesTextOf = (step: SpeciesStep, pets: DraftPet[]): StepText => {
    const species = speciesOfStep(step) as OnboardingSpecies;
    const own = petsOf(pets, species);
    const one = own.length === 1;
    const word = WORDS[species];
    const isFirst = presentSpecies(pets)[0] === species;
    const base = { title: possessive(species), progress: species === "dog" ? 2 : 3 };
    if (step.endsWith("breeds")) {
        const left = own.filter((pet) => !pet.breed).length;
        if (left > 0 && left < own.length) return { ...base, question: `J'ai la race de ${own.length - left} sur ${own.length}. Et ${left > 1 ? `les ${left} autres` : "le dernier"} ?` };
        const who = one ? `votre ${word[0]}` : `${isFirst ? "les" : "vos"} ${own.length} ${word[1]}`;
        return {
            ...base,
            question: isFirst ? `Commençons par ${who}. De ${one ? "quelle race" : "quelles races"} ?` : `Au tour de ${who}. Vous pouvez tout dire d'un coup.`,
            examples: one
                ? [species === "dog" ? "Une golden retriever, elle s'appelle Nala" : "Un maine coon, il s'appelle Loki"]
                : [species === "dog" ? "Trois golden retrievers et deux bergers australiens" : "Quatre maine coons, et deux chats de gouttière"],
        };
    }
    if (step.endsWith("names")) {
        const unnamed = own.filter((pet) => !pet.name).length;
        if (unnamed === own.length) return { ...base, question: one ? "Comment s'appelle-t-il ?" : "Comment s'appellent-ils ?", hint: one ? undefined : "Dites les noms dans l'ordre que vous voulez." };
        if (unnamed > 0) return { ...base, question: missingNameQuestion(own, species) };
        return { ...base, question: one ? "Ai-je bien écrit son nom ?" : "Ai-je bien écrit leurs noms ?" };
    }
    return {
        ...base,
        question: own.some((pet) => pet.gender || pet.birth_date) ? "C'est compris. Est-ce juste ?" : one ? "Mâle ou femelle ? Et quel âge, même à peu près ?" : "Mâles ou femelles ? Et quel âge, même à peu près ?",
        examples: own[0]?.name ? [`${own[0].name} est une femelle, elle a 6 ans`] : undefined,
    };
};

const textOf = (step: OnboardingStep, pets: DraftPet[]): StepText => {
    if (isSpeciesStep(step)) return speciesTextOf(step, pets);
    if ((AFTER_STEPS as string[]).includes(step)) return AFTER_TEXTS[step as AfterStep];
    if (step === "review") return { title: "On vérifie", progress: 4, question: `${pets.length > 1 ? `Voici vos ${petsText(pets.length)}` : "Voici votre animal"}. Je crée ${pets.length > 1 ? "leurs fiches" : "sa fiche"} ?` };
    if (step === "created") return { title: pets.length > 1 ? "Bienvenue à tous" : "Bienvenue", progress: null, question: "Que voulez-vous préparer ensuite ?" };
    if (step === "complete") return { title: "Compléter les fiches", progress: null, question: "Il manque encore quelques âges et quelques sexes. Que pouvez-vous me dire ?", hint: "Même à peu près.", examples: pets[0]?.name ? [`${pets[0].name} a environ 3 ans`] : undefined };
    return {
        title: "Vos animaux",
        progress: 1,
        question: pets.length > 0 ? `${petsText(pets.length)}. C'est bien ça ?` : "Qui vit chez vous ? Dites-moi combien de chiens et combien de chats.",
        hint: pets.length > 2 ? `${capital(NUMBERS[pets.length] ?? String(pets.length))} fiches, mais pas ${NUMBERS[pets.length] ?? pets.length} formulaires : on va les faire par groupe.` : undefined,
        examples: pets.length > 0 ? undefined : ["Deux chiens et un chat", "J'ai un élevage, une dizaine de chiens"],
    };
};

/** Un signe de ponctuation ne part jamais seul à la ligne. */
const tied = (text: string): string => text.replace(/ (?=[?!:;])/g, "\u00a0");

export const stepText = (step: OnboardingStep, pets: DraftPet[]): StepText => {
    const text = textOf(step, pets);
    return { ...text, question: tied(text.question) };
};

/** « Passer aux chats », « Tout vérifier » */
export const nextLabel = (step: OnboardingStep, pets: DraftPet[], manual = false): string => {
    const next = manual ? manualStepAfter(step, pets) : stepAfter(step, pets);
    if (next === "review") return "Tout vérifier";
    const species = speciesOfStep(next);
    return species ? `${manual ? "Suivant : les" : "Passer aux"} ${WORDS[species][1]}` : "Suivant";
};

/** Ce qui a changé et que la personne pourrait ne pas voir. */
export const changeNote = (before: DraftPet[], after: DraftPet[], reading: OnboardingReading, step: OnboardingStep): string | null => {
    const notes: string[] = [];
    for (const pet of after) {
        const old = before.find((item) => item.key === pet.key);
        if (old?.name && old.breed && pet.breed && sameKey(old.breed) !== sameKey(pet.breed)) notes.push(`Corrigé. ${pet.name} : ${pet.breed}.`);
    }
    if (step !== "counts") {
        for (const species of SPECIES_ORDER) {
            const count = petsOf(after, species).length;
            if (count !== petsOf(before, species).length) notes.push(`Cela fait ${speciesText(species, count)} maintenant.`);
        }
    }
    if (reading.others.length > 0) notes.push(`Ici, je prépare les chiens et les chats. Pour ${list(reading.others)}, ajoutez la fiche ensuite, dans Animaux.`);
    return notes.length > 0 ? notes.join(" ") : null;
};

/** Une personne sans animal et qui n'a encore rien commencé. */
export const shouldStart = (record: OnboardingRecord): boolean => record.draft === null && record.pets_count === 0;

export const canResume = (record: OnboardingRecord): boolean => !!record.draft && record.draft.step !== "finished";

/** Les réponses gardées sur l'appareil, plus récentes que celles du serveur. */
export const withMemory = (record: OnboardingRecord, waiting: string | null): OnboardingRecord => (waiting ? { ...record, draft: JSON.parse(waiting) as OnboardingDraft } : record);

export const memoryKey = (userId: number | undefined): string => `gaston.onboarding.${userId}`;
export const laterKey = (userId: number | undefined): string => `gaston.onboarding.plus-tard.${userId}`;

/** Où en est le parcours, pour la carte « On reprend ? ». */
export const resumeLines = (draft: OnboardingDraft): { label: string; detail: string }[] => {
    if (draft.step === "created" || (AFTER_STEPS as string[]).includes(draft.step)) return [{ label: `${petsText(draft.pets.length)}`, detail: draft.pets.length > 1 ? "fiches créées" : "fiche créée" }];
    return presentSpecies(draft.pets).map((species) => {
        const own = petsOf(draft.pets, species);
        const left = [own.some((pet) => !pet.name) ? "noms" : null, own.some((pet) => !pet.breed) ? "races" : null].filter(Boolean);
        return { label: speciesText(species, own.length), detail: left.length > 0 ? `${left.join(" et ")} à dire` : own.length > 1 ? "notés" : "noté" };
    });
};

export const draftPetOf = (pet: IncompletePet): DraftPet => ({ ...pet, key: `${pet.species}${pet.id}` });

export const incompleteTitle = (count: number): string => `${petsText(count)} à compléter avec Gaston`;

/** Sous une panne : ce qui a déjà été dit n'est pas perdu. */
export const keptText = (pets: DraftPet[]): string => (pets.length > 1 ? `Vos ${petsText(pets.length)} sont gardés.` : "Vos réponses sont gardées.");

/** Ce qui peut encore se dire, au-dessus du micro. */
export const idleText = (step: OnboardingStep, pets: DraftPet[], reviewing: boolean): string | undefined => {
    if (step === "stock" || reviewing) return "Ou dites ce qui change.";
    if (step === "review") return "Ou dites ce qui ne va pas.";
    if (step === "counts") return pets.length > 0 ? "Ou dites-moi ce qui change." : undefined;
    const species = speciesOfStep(step);
    if (species && step.endsWith("names") && petsOf(pets, species).some((pet) => pet.name)) return "Ou dites la correction.";
    return stepText(step, pets).hint;
};
