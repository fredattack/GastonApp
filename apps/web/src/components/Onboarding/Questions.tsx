import React, { useState } from "react";
import { CheckCircle } from "@phosphor-icons/react";
import type { DraftPet, OnboardingSpecies } from "@gastonapp/shared/types/onboarding";
import { breedsText, missingText, nextLabel, petsOf, presentSpecies, sheetsText, speciesOfStep, speciesText, stepText } from "@gastonapp/shared/utils/onboarding";
import type { OnboardingEngine, OnboardingState } from "@gastonapp/shared/utils/onboardingEngine";
import { BreedCounts, Details, ManualRows, NameGroups, ReviewGroups, Steppers } from "./animals";
import { Asks, Lead, link, muted, outline, Panel, primary, WithIcon } from "./bits";

interface QuestionProps {
    state: OnboardingState;
    engine: OnboardingEngine;
    onPet: (pet: DraftPet) => void;
}
type SpeciesProps = QuestionProps & { species: OnboardingSpecies };
type GroupProps = QuestionProps & { onGroup: (group: DraftPet[]) => void };

const Counts: React.FC<QuestionProps> = ({ state, engine }) => {
    const { pets } = state.draft;
    const text = stepText("counts", pets);
    if (pets.length === 0) return <Asks>{text.question}</Asks>;
    return (
        <>
            <Panel tone="ask">
                <Lead>{text.question}</Lead>
                <Steppers pets={pets} onCount={engine.setCount} />
                <button type="button" className={primary} disabled={state.busy !== null} onClick={engine.next}>
                    C&apos;est bien ça
                </button>
            </Panel>
            {text.hint && <p className={muted}>{text.hint}</p>}
        </>
    );
};

const Names: React.FC<SpeciesProps> = ({ state, engine, onPet, species }) => {
    const { pets, step } = state.draft;
    const own = petsOf(pets, species);
    const { question } = stepText(step, pets);
    const named = own.filter((pet) => pet.name).length;
    if (named === 0) {
        return (
            <>
                <Panel tone="done">
                    <WithIcon icon={CheckCircle}>{breedsText(own)}</WithIcon>
                    <BreedCounts pets={pets} species={species} />
                </Panel>
                <Asks>{question}</Asks>
                <button type="button" className={link} disabled={state.busy !== null} onClick={engine.next}>
                    Pas encore de nom
                </button>
            </>
        );
    }
    const missing = named < own.length;
    return (
        <Panel tone="ask">
            {!missing && <Lead>{question}</Lead>}
            <NameGroups pets={pets} species={species} onPet={onPet} />
            {missing ? <Lead>{question}</Lead> : <p className={muted}>Touchez un nom pour le corriger.</p>}
            <button type="button" className={missing ? outline : primary} disabled={state.busy !== null} onClick={engine.next}>
                {missing ? "Pas encore de nom" : "Oui, c'est juste"}
            </button>
        </Panel>
    );
};

const Ages: React.FC<SpeciesProps> = ({ state, engine, onPet, species }) => {
    const { pets, step } = state.draft;
    const own = petsOf(pets, species);
    const { question } = stepText(step, pets);
    if (!own.some((pet) => pet.gender || pet.birth_date)) return <Asks>{question}</Asks>;
    return (
        <Panel tone="ask">
            <Lead>{question}</Lead>
            <Details pets={own} onPet={onPet} />
            <button type="button" className={primary} disabled={state.busy !== null} onClick={engine.next}>
                {nextLabel(step, pets)}
            </button>
        </Panel>
    );
};

const Review: React.FC<GroupProps> = ({ state, engine, onGroup }) => {
    const { pets } = state.draft;
    const missing = missingText(pets);
    return (
        <Panel tone="ask" testId="onboarding-check">
            <Lead>{stepText("review", pets).question}</Lead>
            <ReviewGroups pets={pets} onGroup={onGroup} />
            {missing && <p className={muted}>À compléter plus tard : {missing}.</p>}
            <button type="button" className={primary} disabled={state.busy !== null} onClick={engine.createPets}>
                Créer {sheetsText(pets.length)}
            </button>
        </Panel>
    );
};

const Complete: React.FC<QuestionProps> = ({ state, engine, onPet }) => {
    const { pets, step } = state.draft;
    return (
        <>
            <Asks>{stepText(step, pets).question}</Asks>
            <Panel tone="ask">
                <Details pets={pets} onPet={onPet} />
                <button type="button" className={primary} disabled={state.busy !== null} onClick={engine.saveCompleted}>
                    Enregistrer
                </button>
            </Panel>
        </>
    );
};

/** Sans l'assistant : les nombres, puis une ligne par animal. */
const Manual: React.FC<QuestionProps> = ({ state, engine }) => {
    const { pets, step } = state.draft;
    const [tried, setTried] = useState(false);
    const species = speciesOfStep(step) ?? presentSpecies(pets)[0];
    const own = species ? petsOf(pets, species) : [];
    const unnamed = own.filter((pet) => !pet.name?.trim()).length;
    return (
        <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
                event.preventDefault();
                setTried(unnamed > 0);
                if (unnamed === 0) engine.next();
            }}
        >
            {step === "counts" && (
                <Panel tone="plain">
                    <Steppers pets={pets} onCount={engine.setCount} />
                </Panel>
            )}
            {species && (
                <>
                    <ManualRows pets={pets} species={species} engine={engine} />
                    {tried && unnamed > 0 && (
                        <p role="alert" className="text-base font-semibold text-feuille-danger">
                            Il manque {unnamed > 1 ? `${unnamed} noms` : "un nom"} sur {speciesText(species, own.length)}.
                        </p>
                    )}
                    <button type="submit" className={primary}>
                        {nextLabel(step, pets, true)}
                    </button>
                </>
            )}
        </form>
    );
};

/** La question en cours, tant que les fiches n'existent pas, ou pour les compléter. */
const Questions: React.FC<GroupProps> = (props) => {
    const { state } = props;
    const { step, mode, pets } = state.draft;
    if (step === "review") return <Review {...props} />;
    if (step === "complete") return <Complete {...props} />;
    if (mode === "manual") return <Manual key={step} {...props} />;
    const species = speciesOfStep(step);
    if (!species) return <Counts {...props} />;
    if (step.endsWith("names")) return <Names {...props} species={species} />;
    if (step.endsWith("details")) return <Ages {...props} species={species} />;
    return (
        <>
            {petsOf(pets, species).some((pet) => pet.breed) && (
                <Panel tone="ask">
                    <BreedCounts pets={pets} species={species} />
                </Panel>
            )}
            <Asks>{stepText(step, pets).question}</Asks>
        </>
    );
};

export default Questions;
