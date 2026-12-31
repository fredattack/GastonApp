import type { DraftPet } from "@gastonapp/shared/types/onboarding";
import { AFTER_STEPS, isSpeciesStep, stepText } from "@gastonapp/shared/utils/onboarding";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { AskConsent } from "@/assistant/AskConsent";
import { Composer } from "@/assistant/Composer";
import { useAssistantConsent } from "@/assistant/consent";
import { useAuth } from "@/auth/AuthContext";
import { Portraits } from "@/onboarding/animals";
import { AfterRows, People, Reminders, ReviewRows, Stock } from "@/onboarding/after";
import { Asks, Panel, Progress, Said, WithIcon } from "@/onboarding/bits";
import { PetSheet } from "@/onboarding/PetSheet";
import { keptText, Questions } from "@/onboarding/Questions";
import { useOnboarding } from "@/onboarding/useOnboarding";
import { Welcome } from "@/onboarding/Welcome";
import { BottomSheet } from "@/ui/BottomSheet";
import { Heading, Line } from "@/ui/cards";
import { SmallButton } from "@/ui/form";
import { Body, Button, Card, Title } from "@/ui/kit";
import { Page } from "@/ui/Page";
import { colors, fonts } from "@/ui/theme";
import { useGoBack } from "@/ui/useGoHome";

/** La première connexion : Gaston pose une question à la fois, et ne crée rien avant l'accord de la personne. */
const OnboardingScreen = () => {
    const router = useRouter();
    const { completer } = useLocalSearchParams<{ completer?: string }>();
    const { user } = useAuth();
    const { engine, state } = useOnboarding(!!completer);
    const consent = useAssistantConsent();
    const leave = useGoBack();
    const [asking, setAsking] = useState(false);
    const [text, setText] = useState("");
    const [editing, setEditing] = useState<string | null>(null);
    const [group, setGroup] = useState<string[] | null>(null);
    const { draft, status, busy, note, said, unsent, review } = state;
    const { step, pets, mode } = draft;
    const isOver = status === "ready" && step === "finished";
    const names = useMemo(() => [...new Set(pets.flatMap((pet) => [pet.name, pet.breed]).filter((name): name is string => !!name))], [pets]);

    useEffect(() => {
        if (isOver) leave();
    }, [isOver, leave]);

    if (status !== "ready" || isOver) {
        return (
            <Page alone title=" " action={status === "error" ? <Button kind="link" label="Fermer" onPress={leave} /> : undefined} testID="onboarding-screen">
                {status === "error" ? (
                    <Card>
                        <Title>Gaston ne répond pas</Title>
                        <Body muted>Rien n&apos;est perdu : vos réponses sont gardées.</Body>
                        <Button label="Réessayer" onPress={() => engine.load(!!completer)} />
                    </Card>
                ) : (
                    <ActivityIndicator accessibilityLabel="Chargement" size="large" color={colors.sauge} style={styles.loading} />
                )}
            </Page>
        );
    }

    const isAfter = (AFTER_STEPS as string[]).includes(step);
    const talks = mode === "assistant" && step !== "welcome" && step !== "created" && step !== "people" && step !== "reminders";
    const mustAsk = !consent.accepted && (asking || talks);

    if (mustAsk) {
        return (
            <Page alone title="Avant de commencer" testID="onboarding-screen">
                <AskConsent
                    untitled
                    refuseLabel="Non merci, je remplis moi-même"
                    onAccept={() => {
                        consent.accept();
                        setAsking(false);
                        if (step === "welcome") engine.begin("assistant");
                        else engine.setMode("assistant");
                    }}
                    onRefuse={() => {
                        setAsking(false);
                        if (step === "welcome") engine.begin("manual");
                        else engine.setMode("manual");
                    }}
                />
            </Page>
        );
    }

    if (step === "welcome") {
        return (
            <Page alone title="" action={<Button kind="link" label="Plus tard" onPress={leave} />} testID="onboarding-screen">
                <Welcome
                    name={user?.name?.split(" ")[0] ?? ""}
                    onStart={() => (consent.accepted ? engine.begin("assistant") : setAsking(true))}
                    onManual={() => engine.begin("manual")}
                />
            </Page>
        );
    }

    const { title, progress, question, hint, examples } = stepText(step, pets);
    const filling = mode === "manual" && (step === "counts" || isSpeciesStep(step));
    const byHand = () => (isAfter ? engine.next() : engine.setMode("manual"));

    const action = () => {
        if (step === "created") return <Button kind="link" label="Terminer" onPress={engine.finish} />;
        if (isAfter || (step.endsWith("details") && !filling)) return <Button kind="link" label="Passer" disabled={busy !== null} onPress={engine.next} />;
        if (filling) return <Button kind="link" label="Avec Gaston" onPress={() => (consent.accepted ? engine.setMode("assistant") : setAsking(true))} />;
        return <Button kind="link" label="Plus tard" onPress={leave} />;
    };

    const idle = () => {
        if (step === "stock" || review) return "Ou dites ce qui change.";
        if (step === "review") return "Ou dites ce qui ne va pas.";
        if (step === "counts" && pets.length > 0) return "Ou dites-moi ce qui change.";
        if (step.endsWith("names") && pets.some((pet) => step.startsWith(pet.species) && pet.name)) return "Ou dites la correction.";
        return hint;
    };

    const body = () => {
        if (step === "created") {
            return (
                <>
                    <Panel tone="done" testID="onboarding-created">
                        <WithIcon icon="CheckCircle">{pets.length > 1 ? `${pets.length} fiches créées.` : "La fiche est créée."}</WithIcon>
                        <Portraits pets={pets} />
                    </Panel>
                    <Heading>{question}</Heading>
                    <AfterRows
                        done={draft.done}
                        onOpen={(next) => {
                            if (mode === "assistant" || next === "stock" || next === "people") return engine.goTo(next);
                            engine.finish();
                            return router.navigate(next === "meals" ? "/repas" : "/sante");
                        }}
                    />
                </>
            );
        }
        if (step === "meals" || step === "care") {
            return (
                <>
                    {!review && <Asks>{question}</Asks>}
                    <ReviewRows step={step} state={state} engine={engine} />
                </>
            );
        }
        if (step === "stock" || step === "people" || step === "reminders") {
            return (
                <>
                    <Asks>{question}</Asks>
                    {step === "stock" && <Stock state={state} engine={engine} />}
                    {step === "people" && <People onDone={engine.next} />}
                    {step === "reminders" && <Reminders onDone={engine.next} />}
                </>
            );
        }
        return <Questions state={state} engine={engine} onPet={(pet) => setEditing(pet.key)} onGroup={(chosen) => (chosen.length === 1 ? setEditing(chosen[0].key) : setGroup(chosen.map((pet) => pet.key)))} />;
    };

    const pet = pets.find((item) => item.key === editing);
    const inGroup = pets.filter((item) => group?.includes(item.key));

    return (
        <Page
            alone
            chat={talks ? { follow: said !== null } : undefined}
            title={title}
            subtitle={filling ? "Sans l'assistant" : undefined}
            action={action()}
            under={progress !== null ? <Progress value={progress} /> : undefined}
            footer={
                talks ? (
                    <Composer
                        text={text}
                        onText={setText}
                        thinking={busy !== null}
                        names={names}
                        idle={idle()}
                        onSend={(phrase) => {
                            setText("");
                            engine.send(phrase);
                        }}
                    />
                ) : undefined
            }
            testID="onboarding-screen"
        >
            {said && <Said>{said}</Said>}
            {busy === "thinking" ? (
                <View style={styles.thinking}>
                    <ActivityIndicator accessibilityLabel="Gaston réfléchit" color={colors.sauge} />
                    <Line>Gaston réfléchit</Line>
                </View>
            ) : (
                <>
                    {note && !unsent && <Panel tone={note.tone === "error" ? "danger" : note.tone === "info" ? "done" : "ask"}>
                        <Text accessibilityRole="alert" style={styles.note}>
                            {note.text}
                        </Text>
                    </Panel>}
                    {unsent ? (
                        <Panel tone="danger" testID="onboarding-unsent">
                            <WithIcon icon="CloudSlash" color={colors.danger}>
                                {note?.text}
                            </WithIcon>
                            <Line>{keptText(pets)}</Line>
                            <Button label="Réessayer" onPress={engine.retry} />
                            <Button kind="outline" label={isAfter ? "Passer pour l'instant" : "Continuer à la main"} onPress={byHand} />
                        </Panel>
                    ) : (
                        body()
                    )}
                    {talks && !said && examples && (
                        <>
                            <Line>Par exemple</Line>
                            {examples.map((example) => (
                                <Pressable key={example} accessibilityRole="button" onPress={() => setText(example)} style={({ pressed }) => [styles.example, pressed && styles.pressed]}>
                                    <Text style={styles.exampleText}>« {example} »</Text>
                                </Pressable>
                            ))}
                        </>
                    )}
                    {talks && step.endsWith("breeds") && !unsent && <Button kind="link" label="Je ne connais pas la race" onPress={engine.next} />}
                    {filling && <Button kind="link" label="Plus tard" onPress={leave} />}
                </>
            )}
            {inGroup.length > 0 && !pet && (
                <BottomSheet title="Lequel corriger ?" onClose={() => setGroup(null)}>
                    <View style={styles.names}>
                        {inGroup.map((item: DraftPet) => (
                            <SmallButton key={item.key} label={item.name ?? "sans nom"} onPress={() => setEditing(item.key)} />
                        ))}
                    </View>
                </BottomSheet>
            )}
            {pet && (
                <PetSheet
                    key={pet.key}
                    pet={pet}
                    onSave={(change) => engine.editPet(pet.key, change)}
                    onRemove={step === "complete" ? undefined : () => engine.removePet(pet.key)}
                    onClose={() => {
                        setEditing(null);
                        setGroup(null);
                    }}
                />
            )}
        </Page>
    );
};

const styles = StyleSheet.create({
    loading: { marginTop: 48 },
    thinking: { flexDirection: "row", alignItems: "center", gap: 8 },
    note: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25, color: colors.ink },
    example: { minHeight: 48, justifyContent: "center", borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 8 },
    exampleText: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 23, color: colors.ink },
    pressed: { opacity: 0.6 },
    names: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

export default OnboardingScreen;
