import React from "react";
import { Cat, Dog, Minus, PencilSimple, Plus } from "@phosphor-icons/react";
import type { DraftPet, OnboardingSpecies } from "@gastonapp/shared/types/onboarding";
import { detailText, groupsOf, MAX_PER_SPECIES, petsOf, presentSpecies, SPECIES_ORDER } from "@gastonapp/shared/utils/onboarding";
import type { OnboardingEngine } from "@gastonapp/shared/utils/onboardingEngine";
import { field } from "../../pages/Comfort/PageFrame";
import { chip, muted, Row, Rows, Words } from "./bits";

const LABELS = { dog: "Chiens", cat: "Chats" };
const ONE = { dog: "chien", cat: "chat" };

export const SpeciesIcon: React.FC<{ species: OnboardingSpecies; size?: number }> = ({ species, size = 24 }) => {
    const Glyph = species === "dog" ? Dog : Cat;
    return <Glyph size={size} className="flex-shrink-0 text-feuille-sauge" aria-hidden="true" />;
};

export const Portrait: React.FC<{ species: OnboardingSpecies; big?: boolean }> = ({ species, big }) => (
    <span className={`flex flex-shrink-0 items-center justify-center rounded-full bg-white/70 ${big ? "h-24 w-24 bg-feuille-sauge-soft" : "h-12 w-12"}`}>
        <SpeciesIcon species={species} size={big ? 52 : 28} />
    </span>
);

const round =
    "flex h-12 w-12 items-center justify-center rounded-full border border-feuille-line bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge disabled:opacity-40";

/** Combien de chiens, combien de chats. */
export const Steppers: React.FC<{ pets: DraftPet[]; onCount: (species: OnboardingSpecies, count: number) => void }> = ({ pets, onCount }) => (
    <div className="space-y-2">
        {SPECIES_ORDER.map((species) => {
            const count = petsOf(pets, species).length;
            return (
                <div key={species} className="flex items-center gap-3">
                    <SpeciesIcon species={species} size={30} />
                    <span className="flex-1 text-lg font-bold">{LABELS[species]}</span>
                    <button type="button" className={round} aria-label={`Un ${ONE[species]} de moins`} disabled={count === 0} onClick={() => onCount(species, count - 1)}>
                        <Minus size={22} weight="bold" aria-hidden="true" />
                    </button>
                    <span data-testid={`onboarding-count-${species}`} aria-live="polite" className="min-w-[2rem] text-center text-2xl font-bold tabular-nums">
                        {count}
                    </span>
                    <button type="button" className={round} aria-label={`Un ${ONE[species]} de plus`} disabled={count >= MAX_PER_SPECIES} onClick={() => onCount(species, count + 1)}>
                        <Plus size={22} weight="bold" aria-hidden="true" />
                    </button>
                </div>
            );
        })}
    </div>
);

const GroupTitle: React.FC<{ species: OnboardingSpecies; label: string; count: number }> = ({ species, label, count }) => (
    <span className="flex w-full items-center gap-2 text-lg font-bold">
        <SpeciesIcon species={species} />
        <span className="min-w-0 flex-1 break-words">{label}</span>
        <span className="tabular-nums">{count}</span>
    </span>
);

/** Les races et leur nombre, avant les noms. */
export const BreedCounts: React.FC<{ pets: DraftPet[]; species: OnboardingSpecies }> = ({ pets, species }) => (
    <Rows>
        {groupsOf(pets, species).map((group) => (
            <Row key={group.label}>
                <GroupTitle species={species} label={group.label} count={group.pets.length} />
            </Row>
        ))}
    </Rows>
);

/** Les noms, rangés par race. Un nom se corrige d'un appui. */
export const NameGroups: React.FC<{ pets: DraftPet[]; species: OnboardingSpecies; onPet: (pet: DraftPet) => void }> = ({ pets, species, onPet }) => (
    <Rows>
        {groupsOf(pets, species).map((group) => (
            <li key={group.label} className="space-y-2 p-3">
                <GroupTitle species={species} label={group.label} count={group.pets.length} />
                <div className="flex flex-wrap gap-2">
                    {group.pets.map((pet) => (
                        <button
                            key={pet.key}
                            type="button"
                            aria-label={pet.name ? `Corriger ${pet.name}` : "Écrire le nom qui manque"}
                            onClick={() => onPet(pet)}
                            className={`${chip} ${pet.name ? "border-feuille-line" : "border-dashed border-feuille-dur text-feuille-dur"}`}
                        >
                            {pet.name ?? "Un nom manque"}
                        </button>
                    ))}
                </div>
            </li>
        ))}
    </Rows>
);

/** Le sexe et l'âge de chacun. */
export const Details: React.FC<{ pets: DraftPet[]; onPet: (pet: DraftPet) => void }> = ({ pets, onPet }) => (
    <Rows>
        {pets.map((pet) => {
            const name = pet.name ?? (pet.species === "dog" ? "Chien sans nom" : "Chat sans nom");
            return (
                <Row key={pet.key} label={`${name}, ${detailText(pet)}`} onClick={() => onPet(pet)}>
                    <Words title={name} lines={[detailText(pet)]} />
                    <PencilSimple size={22} className="text-feuille-sauge" aria-hidden="true" />
                </Row>
            );
        })}
    </Rows>
);

/** Tous les animaux avant de créer leurs fiches. */
export const ReviewGroups: React.FC<{ pets: DraftPet[]; onGroup: (group: DraftPet[]) => void }> = ({ pets, onGroup }) => (
    <Rows>
        {presentSpecies(pets).flatMap((species) =>
            groupsOf(pets, species).map((group) => {
                const names = group.pets.map((pet) => pet.name ?? "sans nom").join(", ");
                return (
                    <Row key={`${species}-${group.label}`} label={`Corriger ${group.label} : ${names}`} onClick={() => onGroup(group.pets)}>
                        <SpeciesIcon species={species} />
                        <Words title={`${group.label}, ${group.pets.length}`} lines={[names]} />
                        <PencilSimple size={22} className="text-feuille-sauge" aria-hidden="true" />
                    </Row>
                );
            }),
        )}
    </Rows>
);

export const Portraits: React.FC<{ pets: DraftPet[] }> = ({ pets }) => (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-3">
        {pets.map((pet) => (
            <li key={pet.key} className="flex flex-col items-center gap-1 text-center text-base font-bold">
                <Portrait species={pet.species} />
                <span className="max-w-full break-words">{pet.name}</span>
            </li>
        ))}
    </ul>
);

/** Sans l'assistant : un nom et une race par ligne. */
export const ManualRows: React.FC<{ pets: DraftPet[]; species: OnboardingSpecies; engine: OnboardingEngine }> = ({ pets, species, engine }) => {
    const own = petsOf(pets, species);
    return (
        <>
            <h2 className="text-lg font-bold">
                {LABELS[species]}
                {own.length > 1 && `, 1 à ${own.length}`}
            </h2>
            {own.map((pet, index) => (
                <div key={pet.key} className="grid grid-cols-2 gap-2">
                    <label className="text-base font-semibold">
                        Nom<span className="sr-only">, {ONE[species]} {index + 1}</span>
                        <input value={pet.name ?? ""} maxLength={50} autoComplete="off" onChange={(event) => engine.typeName(pet.key, event.target.value)} className={field} />
                    </label>
                    <label className="text-base font-semibold">
                        Race (facultatif)<span className="sr-only">, {ONE[species]} {index + 1}</span>
                        <input value={pet.breed ?? ""} maxLength={50} autoComplete="off" onChange={(event) => engine.editPet(pet.key, { breed: event.target.value || null })} className={field} />
                    </label>
                </div>
            ))}
            <p className={muted}>La race de l&apos;animal précédent est reprise. Seul le nom est obligatoire.</p>
        </>
    );
};
