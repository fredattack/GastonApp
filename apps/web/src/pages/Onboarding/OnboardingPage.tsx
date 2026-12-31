import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Cat, CheckCircle, ClockCounterClockwise, Dog, Microphone, SpinnerGap, WifiSlash } from "@phosphor-icons/react";
import { AFTER_STEPS, idleText, isSpeciesStep, keptText, stepText } from "@gastonapp/shared/utils/onboarding";
import { createOnboardingEngine } from "@gastonapp/shared/utils/onboardingEngine";
import { AfterRows, People, ReviewRows, Stock } from "../../components/Onboarding/after";
import { Portraits } from "../../components/Onboarding/animals";
import AskConsent from "../../components/Onboarding/AskConsent";
import { Asks, chip, link, muted, outline, Panel, primary, Progress, Row, Rows, Said, WithIcon } from "../../components/Onboarding/bits";
import Composer from "../../components/Onboarding/Composer";
import PetSheet from "../../components/Onboarding/PetSheet";
import Questions from "../../components/Onboarding/Questions";
import BottomSheet from "../../components/Sheet/BottomSheet";
import { useAuthContext } from "../../contexts/AuthContext";
import { usePets } from "../../contexts/PetsContext";
import { comfortService } from "../../services/ComfortService";
import { assistantService, onboardingService, petService } from "../../services/OnboardingService";
import { forgetFoods } from "../../utils/foodStore";
import { draftMemory, giveConsent, hasConsent } from "../../utils/onboardingMemory";

interface FrameProps {
    title: string;
    subtitle?: string;
    action?: React.ReactNode;
    progress?: number | null;
    footer?: React.ReactNode;
    children: React.ReactNode;
}

const Frame: React.FC<FrameProps> = ({ title, subtitle, action, progress, footer, children }) => (
    <div className="flex h-[100dvh] flex-col bg-feuille-bg text-feuille-ink" data-testid="onboarding-page">
        <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col">
            <header className="flex flex-shrink-0 items-center gap-2 px-4 pb-2 pt-3">
                <div className="min-w-0 flex-1">
                    <h1 className="text-2xl font-bold leading-tight">{title}</h1>
                    {subtitle && <p className={muted}>{subtitle}</p>}
                </div>
                {action}
            </header>
            {progress ? <Progress value={progress} /> : null}
            <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">{children}</main>
            {footer}
        </div>
    </div>
);

/** La première connexion : Gaston pose une question à la fois, et ne crée rien avant l'accord de la personne. */
const OnboardingPage: React.FC = () => {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const completing = params.has("completer");
    const { user } = useAuthContext();
    const userId = user?.id === undefined ? undefined : Number(user.id);
    const { refreshPets } = usePets();
    const refresh = useRef(refreshPets);
    useEffect(() => {
        refresh.current = refreshPets;
    });
    const [engine] = useState(() =>
        createOnboardingEngine({
            onboarding: onboardingService,
            assistant: assistantService,
            comfort: comfortService,
            pets: petService,
            memory: draftMemory(userId),
            reminders: false,
            onWritten: () => {
                forgetFoods();
                refresh.current();
            },
        }),
    );
    const state = useSyncExternalStore(engine.subscribe, engine.getState);
    const [accepted, setAccepted] = useState(() => hasConsent(userId));
    const [asking, setAsking] = useState(false);
    const [text, setText] = useState("");
    /** Là où on arrive en sortant. */
    const [place, setPlace] = useState("/");
    const [editing, setEditing] = useState<string | null>(null);
    const [group, setGroup] = useState<string[] | null>(null);
    const { draft, status, busy, note, said, unsent, review } = state;
    const { step, pets, mode } = draft;
    const isOver = status === "ready" && step === "finished";
    const leave = useCallback(() => navigate(place, { replace: true }), [navigate, place]);
    const closeGroup = useCallback(() => setGroup(null), []);
    const closePet = useCallback(() => {
        setEditing(null);
        setGroup(null);
    }, []);

    useEffect(() => {
        engine.load(completing);
    }, [engine, completing]);

    useEffect(() => {
        if (isOver) leave();
    }, [isOver, leave]);

    const textLink = (label: string, onClick: () => void) => (
        <button type="button" className={`${link} flex-shrink-0`} disabled={busy !== null} onClick={onClick}>
            {label}
        </button>
    );

    if (status === "error") {
        return (
            <Frame title="Gaston ne répond pas" action={textLink("Fermer", leave)}>
                <p className="text-lg">Rien n&apos;est perdu : vos réponses sont gardées.</p>
                <button type="button" className={primary} onClick={() => engine.load(completing)}>
                    Réessayer
                </button>
            </Frame>
        );
    }
    if (status === "loading" || isOver) {
        return (
            <Frame title="">
                <SpinnerGap size={40} className="mx-auto mt-12 animate-spin text-feuille-sauge" role="status" aria-label="Chargement" />
            </Frame>
        );
    }

    const isAfter = (AFTER_STEPS as string[]).includes(step);
    const talks = mode === "assistant" && step !== "welcome" && step !== "created" && step !== "people";
    const choose = (next: "assistant" | "manual") => {
        setAsking(false);
        if (step === "welcome") engine.begin(next);
        else engine.setMode(next);
    };

    if (!accepted && (asking || talks)) {
        return (
            <Frame title="Avant de commencer">
                <AskConsent
                    onAccept={() => {
                        giveConsent(userId);
                        setAccepted(true);
                        choose("assistant");
                    }}
                    onRefuse={() => choose("manual")}
                />
            </Frame>
        );
    }
    const withGaston = () => (accepted ? choose("assistant") : setAsking(true));

    if (step === "welcome") {
        const firstName = user?.name?.split(" ")[0];
        return (
            <Frame title="" action={textLink("Plus tard", leave)}>
                <div className="my-auto flex flex-col gap-4 py-3">
                    <div className="flex justify-center gap-2 text-feuille-sauge" aria-hidden="true">
                        {[Dog, Cat].map((Glyph, index) => (
                            <span key={index} className="flex h-24 w-24 items-center justify-center rounded-full bg-feuille-sauge-soft">
                                <Glyph size={52} />
                            </span>
                        ))}
                    </div>
                    <h2 className="text-center text-3xl font-bold">Bonjour{firstName && ` ${firstName}`}, je suis Gaston</h2>
                    <p className="text-center text-lg">Parlez-moi de vos animaux, comme à quelqu&apos;un qui viendrait vous aider. Je remplis les fiches à votre place.</p>
                    <Rows>
                        <Row>
                            <WithIcon icon={Microphone}>Vous parlez ou vous écrivez</WithIcon>
                        </Row>
                        <Row>
                            <WithIcon icon={CheckCircle}>Vous vérifiez avant que je note</WithIcon>
                        </Row>
                        <Row>
                            <WithIcon icon={ClockCounterClockwise}>Vous arrêtez et reprenez quand vous voulez</WithIcon>
                        </Row>
                    </Rows>
                    <button type="button" className={primary} onClick={withGaston}>
                        Commencer avec Gaston
                    </button>
                    <button type="button" className={link} onClick={() => choose("manual")}>
                        Remplir moi-même
                    </button>
                </div>
            </Frame>
        );
    }

    const { title, progress, question, examples } = stepText(step, pets);
    const filling = mode === "manual" && (step === "counts" || isSpeciesStep(step));

    const action = () => {
        if (step === "created") return textLink("Terminer", engine.finish);
        if (isAfter || (step.endsWith("details") && !filling)) return textLink("Passer", engine.next);
        return filling ? textLink("Avec Gaston", withGaston) : textLink("Plus tard", leave);
    };

    const body = () => {
        switch (step) {
            case "created":
                return (
                    <>
                        <Panel tone="done" testId="onboarding-created">
                            <WithIcon icon={CheckCircle}>{pets.length > 1 ? `${pets.length} fiches créées.` : "La fiche est créée."}</WithIcon>
                            <Portraits pets={pets} />
                        </Panel>
                        <h2 className="mt-1 text-lg font-bold">{question}</h2>
                        <AfterRows
                            done={draft.done}
                            onOpen={(next) => {
                                if (mode === "assistant" || next === "stock" || next === "people") {
                                    engine.goTo(next);
                                    return;
                                }
                                // Les menus et les soins se dictent ; à la main, ils ont déjà leurs pages.
                                setPlace(next === "meals" ? "/repas" : "/sante");
                                engine.finish();
                            }}
                        />
                    </>
                );
            case "meals":
            case "care":
                return review ? <ReviewRows state={state} engine={engine} /> : <Asks>{question}</Asks>;
            case "stock":
                return (
                    <>
                        <Asks>{question}</Asks>
                        <Stock state={state} engine={engine} />
                    </>
                );
            case "people":
                return (
                    <>
                        <Asks>{question}</Asks>
                        <People onDone={engine.next} />
                    </>
                );
            default:
                return (
                    <Questions
                        state={state}
                        engine={engine}
                        onPet={(pet) => setEditing(pet.key)}
                        onGroup={(chosen) => (chosen.length === 1 ? setEditing(chosen[0].key) : setGroup(chosen.map((pet) => pet.key)))}
                    />
                );
        }
    };

    const pet = pets.find((item) => item.key === editing);
    const inGroup = pets.filter((item) => group?.includes(item.key));
    const composer = talks && (
        <Composer
            text={text}
            onText={setText}
            busy={busy !== null}
            idle={idleText(step, pets, !!review)}
            onSend={(phrase) => {
                setText("");
                engine.send(phrase);
            }}
        />
    );

    return (
        <Frame title={title} subtitle={filling ? "Sans l'assistant" : undefined} action={action()} progress={progress} footer={composer}>
            {said && <Said>{said}</Said>}
            {busy === "thinking" ? (
                <p role="status" className={`flex items-center gap-2 ${muted}`}>
                    <SpinnerGap size={24} className="animate-spin text-feuille-sauge" aria-hidden="true" /> Gaston réfléchit
                </p>
            ) : (
                <>
                    {note && !unsent && (
                        <Panel tone={note.tone === "error" ? "danger" : note.tone === "info" ? "done" : "ask"}>
                            <p role="alert" className="text-lg font-semibold">
                                {note.text}
                            </p>
                        </Panel>
                    )}
                    {unsent ? (
                        <Panel tone="danger" testId="onboarding-unsent">
                            <WithIcon icon={WifiSlash} tone="text-feuille-danger">
                                {note?.text}
                            </WithIcon>
                            <p className={muted}>{keptText(pets)}</p>
                            <button type="button" className={primary} onClick={engine.retry}>
                                Réessayer
                            </button>
                            <button type="button" className={outline} onClick={() => (isAfter ? engine.next() : engine.setMode("manual"))}>
                                {isAfter ? "Passer pour l'instant" : "Continuer à la main"}
                            </button>
                        </Panel>
                    ) : (
                        body()
                    )}
                    {talks && !said && examples && (
                        <>
                            <p className={muted}>Par exemple</p>
                            {examples.map((example) => (
                                <button
                                    key={example}
                                    type="button"
                                    onClick={() => setText(example)}
                                    className="min-h-[48px] rounded-2xl border border-feuille-line bg-feuille-surface px-4 py-2 text-left text-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                >
                                    « {example} »
                                </button>
                            ))}
                        </>
                    )}
                    {talks && step.endsWith("breeds") && !unsent && textLink("Je ne connais pas la race", engine.next)}
                    {filling && textLink("Plus tard", leave)}
                </>
            )}
            {inGroup.length > 0 && !pet && (
                <BottomSheet title="Lequel corriger ?" onClose={closeGroup}>
                    <div className="flex flex-wrap gap-2 pt-1">
                        {inGroup.map((item) => (
                            <button key={item.key} type="button" className={`${chip} border-feuille-line`} onClick={() => setEditing(item.key)}>
                                {item.name ?? "sans nom"}
                            </button>
                        ))}
                    </div>
                </BottomSheet>
            )}
            {pet && (
                <PetSheet
                    key={pet.key}
                    pet={pet}
                    onSave={(change) => engine.editPet(pet.key, change)}
                    onRemove={step === "complete" ? undefined : () => engine.removePet(pet.key)}
                    onClose={closePet}
                />
            )}
        </Frame>
    );
};

export default OnboardingPage;
