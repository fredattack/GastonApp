import type { DraftPet, OnboardingSpecies } from "@gastonapp/shared/types/onboarding";
import { breedsText, missingText, nextLabel, petsOf, petsText, presentSpecies, sheetsText, speciesOfStep, speciesText, stepText } from "@gastonapp/shared/utils/onboarding";
import type { OnboardingEngine, OnboardingState } from "@gastonapp/shared/utils/onboardingEngine";
import { useState } from "react";
import { Line } from "@/ui/cards";
import { Problem } from "@/ui/form";
import { Body, Button } from "@/ui/kit";
import { BreedCounts, Details, ManualRows, NameGroups, ReviewGroups, Steppers } from "./animals";
import { Asks, Panel, WithIcon } from "./bits";

interface QuestionProps {
    state: OnboardingState;
    engine: OnboardingEngine;
    onPet: (pet: DraftPet) => void;
}

const Counts = ({ state, engine }: QuestionProps) => {
    const { pets } = state.draft;
    const text = stepText("counts", pets);
    if (pets.length === 0) return <Asks>{text.question}</Asks>;
    return (
        <>
            <Panel tone="ask">
                <Body>{text.question}</Body>
                <Steppers pets={pets} onCount={engine.setCount} />
                <Button label="C'est bien ça" disabled={state.busy !== null} onPress={engine.next} />
            </Panel>
            {text.hint && <Line>{text.hint}</Line>}
        </>
    );
};

const Names = ({ state, engine, onPet, species }: QuestionProps & { species: OnboardingSpecies }) => {
    const { pets, step } = state.draft;
    const own = petsOf(pets, species);
    const text = stepText(step, pets);
    const named = own.filter((pet) => pet.name).length;
    if (named === 0) {
        return (
            <>
                <Panel tone="done">
                    <WithIcon icon="CheckCircle">{breedsText(own)}</WithIcon>
                    <BreedCounts pets={pets} species={species} />
                </Panel>
                <Asks>{text.question}</Asks>
                <Button kind="link" label="Pas encore de nom" disabled={state.busy !== null} onPress={engine.next} />
            </>
        );
    }
    const missing = named < own.length;
    return (
        <Panel tone="ask">
            {!missing && <Body>{text.question}</Body>}
            <NameGroups pets={pets} species={species} onPet={onPet} />
            {missing ? <Body>{text.question}</Body> : <Line>Touchez un nom pour le corriger.</Line>}
            <Button kind={missing ? "outline" : "primary"} label={missing ? "Pas encore de nom" : "Oui, c'est juste"} disabled={state.busy !== null} onPress={engine.next} />
        </Panel>
    );
};

const Ages = ({ state, engine, onPet, species }: QuestionProps & { species: OnboardingSpecies }) => {
    const { pets, step } = state.draft;
    const own = petsOf(pets, species);
    const { question } = stepText(step, pets);
    if (!own.some((pet) => pet.gender || pet.birth_date)) return <Asks>{question}</Asks>;
    return (
        <Panel tone="ask">
            <Body>{question}</Body>
            <Details pets={own} onPet={onPet} />
            <Button label={nextLabel(step, pets)} disabled={state.busy !== null} onPress={engine.next} />
        </Panel>
    );
};

const Review = ({ state, engine, onGroup }: QuestionProps & { onGroup: (group: DraftPet[]) => void }) => {
    const { pets } = state.draft;
    const missing = missingText(pets);
    return (
        <Panel tone="ask" testID="onboarding-check">
            <Body>{stepText("review", pets).question}</Body>
            <ReviewGroups pets={pets} onGroup={onGroup} />
            {missing && <Line>À compléter plus tard : {missing}.</Line>}
            <Button label={`Créer ${sheetsText(pets.length)}`} disabled={state.busy !== null} onPress={engine.createPets} />
        </Panel>
    );
};

const Complete = ({ state, engine, onPet }: QuestionProps) => {
    const { pets, step } = state.draft;
    return (
        <>
            <Asks>{stepText(step, pets).question}</Asks>
            <Panel tone="ask">
                <Details pets={pets} onPet={onPet} />
                <Button label="Enregistrer" disabled={state.busy !== null} onPress={engine.saveCompleted} />
            </Panel>
        </>
    );
};

/** Sans l'assistant : les nombres, puis une ligne par animal. */
const Manual = ({ state, engine }: QuestionProps) => {
    const { pets, step } = state.draft;
    const [tried, setTried] = useState(false);
    const species = speciesOfStep(step) ?? presentSpecies(pets)[0];
    const unnamed = species ? petsOf(pets, species).filter((pet) => !pet.name?.trim()).length : 0;
    return (
        <>
            {step === "counts" && (
                <Panel tone="plain">
                    <Steppers pets={pets} onCount={engine.setCount} />
                </Panel>
            )}
            {species && (
                <>
                    <ManualRows pets={pets} species={species} engine={engine} />
                    <Problem>{tried && unnamed > 0 ? `Il manque ${unnamed > 1 ? `${unnamed} noms` : "un nom"} sur ${speciesText(species, petsOf(pets, species).length)}.` : null}</Problem>
                    <Button
                        label={nextLabel(step, pets, true)}
                        onPress={() => {
                            setTried(unnamed > 0);
                            if (unnamed === 0) engine.next();
                        }}
                    />
                </>
            )}
        </>
    );
};

/** La question en cours, tant que les fiches n'existent pas, ou pour les compléter. */
export const Questions = (props: QuestionProps & { onGroup: (group: DraftPet[]) => void }) => {
    const { step, mode, pets } = props.state.draft;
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

export const keptText = (pets: DraftPet[]): string => (pets.length > 0 ? `Vos ${petsText(pets.length)} sont gardés.` : "Vos réponses sont gardées.");
