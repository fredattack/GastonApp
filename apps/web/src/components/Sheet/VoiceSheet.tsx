import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    CheckCircle,
    Microphone,
    PaperPlaneRight,
    SpinnerGap,
    Stop,
    WarningCircle,
} from "@phosphor-icons/react";
import type { LeftoverProposal } from "@gastonapp/shared/types/sheet";
import BottomSheet from "./BottomSheet";
import ReminderProposal from "./ReminderProposal";
import { proposalIn } from "../../services/LeftoverService";
import useSpeechRecognition from "../../hooks/useSpeechRecognition";
import axiosClient from "../../providers/apiClientProvider/axiosClient";
import { replyWhenNothingDone } from "../../utils/assistantReply";

interface VoiceSheetProps {
    onClose: () => void;
    /** Appelé quand l'assistant a écrit quelque chose : l'écran doit se relire. */
    onDone: () => void;
    examples?: string[];
    closeLabel?: string;
}

type Phase = "idle" | "recording" | "sending";

interface Outcome {
    tone: "ok" | "ask" | "error";
    message: string;
    /** Phrase à renvoyer si la personne confirme. */
    confirm?: string;
    leftover?: LeftoverProposal | null;
}

const EXAMPLES = [
    "J'ai nourri les chiens ce matin",
    "Marley mange 250 grammes de pâtée le soir",
    "Tous les chats mangent 40 grammes de croquettes le matin",
    "Tous ont mangé ce matin, sauf Pablo qui n'a pas tout fini",
];

const outcomeOf = (prompt: string, data: AIResponse): Outcome => {
    if (data.status === "executed") {
        return {
            tone: "ok",
            message: data.conversationResponse || data.message || "C'est noté.",
            leftover: proposalIn(data.result),
        };
    }
    if (data.status === "needs_confirmation") {
        return {
            tone: "ask",
            message: replyWhenNothingDone(data, ""),
            confirm: prompt,
        };
    }
    if (data.status === "needs_clarification") {
        return { tone: "ask", message: replyWhenNothingDone(data, "") };
    }
    return {
        tone: "error",
        message: replyWhenNothingDone(data, "Je n'ai pas compris. Essayez autrement."),
    };
};

/**
 * L'assistant vocal, ouvert depuis l'écran des repas : on parle (ou on écrit),
 * les menus et les repas sont mis à jour, et l'écran se relit.
 */
const VoiceSheet: React.FC<VoiceSheetProps> = ({
    onClose,
    onDone,
    examples = EXAMPLES,
    closeLabel = "Voir la feuille",
}) => {
    const [phase, setPhase] = useState<Phase>("idle");
    const [text, setText] = useState("");
    const [outcome, setOutcome] = useState<Outcome | null>(null);
    const [micError, setMicError] = useState<string | null>(null);
    const heard = useRef("");
    const wasRecording = useRef(false);

    const { isRecording, isSupported, startRecording, stopRecording } =
        useSpeechRecognition(
            (transcript) => {
                heard.current = transcript;
                setText(transcript);
            },
            (message) => {
                setMicError(message);
                setPhase((current) => (current === "recording" ? "idle" : current));
            },
        );

    const send = useCallback(
        async (prompt: string, confirmed = false) => {
            const trimmed = prompt.trim();
            if (!trimmed) {
                setPhase("idle");
                return;
            }
            setPhase("sending");
            setOutcome(null);
            try {
                const response = await axiosClient.post<AIResponse>("/ai", {
                    prompt: trimmed,
                    confirmed,
                });
                const next = outcomeOf(trimmed, response.data);
                setOutcome(next);
                if (next.tone === "ok") {
                    setText("");
                    onDone();
                }
            } catch (error) {
                const data = (error as { response?: { data?: AIResponse } })
                    ?.response?.data;
                setOutcome({
                    tone: "error",
                    message: replyWhenNothingDone(
                        data?.status === "executed" ? undefined : data,
                        "L'assistant n'a pas pu répondre. Vérifiez le réseau et réessayez.",
                    ),
                });
            } finally {
                setPhase("idle");
            }
        },
        [onDone],
    );

    useEffect(() => {
        if (wasRecording.current && !isRecording && phase === "recording") {
            send(heard.current);
        }
        wasRecording.current = isRecording;
    }, [isRecording, phase, send]);

    const toggleMic = () => {
        if (phase === "sending") return;
        if (phase === "recording") {
            stopRecording();
            return;
        }
        heard.current = "";
        setText("");
        setOutcome(null);
        setMicError(null);
        setPhase("recording");
        startRecording("fr-FR");
    };

    const micLabel =
        phase === "recording"
            ? "Arrêter et envoyer"
            : phase === "sending"
              ? "L'assistant réfléchit"
              : "Parler";

    return (
        <BottomSheet title="Assistant vocal" onClose={onClose} testId="voice-sheet">
            <p className="text-base text-feuille-muted">
                Dites ce qui a été donné ou ce qui change dans un menu. La
                feuille se met à jour toute seule.
            </p>

            <div className="mt-3 flex flex-col items-center">
                <button
                    type="button"
                    onClick={toggleMic}
                    disabled={phase === "sending" || !isSupported}
                    aria-label={micLabel}
                    data-testid="voice-mic"
                    data-phase={phase}
                    className={`flex h-20 w-20 items-center justify-center rounded-full text-white shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50 ${
                        phase === "recording" ? "bg-feuille-danger" : "bg-feuille-sauge"
                    }`}
                >
                    {phase === "sending" && (
                        <SpinnerGap size={36} className="animate-spin" aria-hidden="true" />
                    )}
                    {phase === "recording" && (
                        <Stop size={36} weight="fill" aria-hidden="true" />
                    )}
                    {phase === "idle" && (
                        <Microphone size={36} weight="fill" aria-hidden="true" />
                    )}
                </button>
                <span className="mt-1 text-base font-semibold" aria-live="polite">
                    {micLabel}
                </span>
                {(!isSupported || micError) && (
                    <span className="mt-1 text-center text-base text-feuille-muted" data-testid="voice-unsupported" role={micError ? "alert" : undefined}>
                        {micError ??
                            "Le micro n'est pas disponible dans ce navigateur. Écrivez votre phrase ci-dessous."}
                    </span>
                )}
            </div>

            <form
                className="mt-3 flex gap-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    send(text);
                }}
            >
                <label className="min-w-0 flex-1">
                    <span className="sr-only">Votre phrase</span>
                    <input
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        placeholder="Ou écrivez votre phrase"
                        autoComplete="off"
                        data-testid="voice-text"
                        className="block min-h-[48px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none"
                    />
                </label>
                <button
                    type="submit"
                    disabled={phase !== "idle" || text.trim() === ""}
                    aria-label="Envoyer"
                    data-testid="voice-send"
                    className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-feuille-sauge text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50"
                >
                    <PaperPlaneRight size={24} weight="fill" aria-hidden="true" />
                </button>
            </form>

            {outcome && (
                <div
                    role={outcome.tone === "error" ? "alert" : "status"}
                    data-testid="voice-outcome"
                    data-tone={outcome.tone}
                    className={`mt-3 rounded-2xl border-2 p-3 text-lg ${
                        outcome.tone === "ok"
                            ? "border-feuille-sauge bg-feuille-sauge-soft text-feuille-ink"
                            : outcome.tone === "ask"
                              ? "border-feuille-dur bg-feuille-dur-soft text-feuille-ink"
                              : "border-feuille-danger bg-feuille-danger-soft text-feuille-ink"
                    }`}
                >
                    <p className="flex items-start gap-2 whitespace-pre-line font-semibold">
                        {outcome.tone === "ok" ? (
                            <CheckCircle size={26} weight="fill" className="mt-0.5 flex-shrink-0 text-feuille-sauge" aria-hidden="true" />
                        ) : (
                            <WarningCircle size={26} weight="fill" className={`mt-0.5 flex-shrink-0 ${outcome.tone === "ask" ? "text-feuille-dur" : "text-feuille-danger"}`} aria-hidden="true" />
                        )}
                        <span>{outcome.message}</span>
                    </p>
                    {outcome.confirm && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                data-testid="voice-cancel"
                                onClick={() => setOutcome(null)}
                                className="min-h-[48px] rounded-full border-2 border-feuille-line bg-white text-lg font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                            >
                                Annuler
                            </button>
                            <button
                                type="button"
                                data-testid="voice-confirm"
                                onClick={() => send(outcome.confirm as string, true)}
                                className="min-h-[48px] rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                            >
                                Confirmer
                            </button>
                        </div>
                    )}
                    {outcome.tone === "ok" && outcome.leftover && (
                        <ReminderProposal proposal={outcome.leftover} onSaved={onDone} />
                    )}
                    {outcome.tone === "ok" && (
                        <button
                            type="button"
                            data-testid="voice-close"
                            onClick={onClose}
                            className="mt-3 min-h-[48px] w-full rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                        >
                            {closeLabel}
                        </button>
                    )}
                </div>
            )}

            {!outcome && phase === "idle" && (
                <div className="mt-3" data-testid="voice-examples">
                    <h3 className="text-base font-bold">Par exemple</h3>
                    <ul className="mt-1 space-y-1">
                        {examples.map((example) => (
                            <li key={example}>
                                <button
                                    type="button"
                                    onClick={() => setText(example)}
                                    className="min-h-[44px] w-full rounded-xl bg-feuille-bg px-3 text-left text-base text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                >
                                    « {example} »
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </BottomSheet>
    );
};

export default VoiceSheet;
