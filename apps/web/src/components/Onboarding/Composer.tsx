import React, { useEffect, useRef, useState } from "react";
import { Microphone, PaperPlaneRight, Stop } from "@phosphor-icons/react";
import useSpeechRecognition from "../../hooks/useSpeechRecognition";

const round =
    "flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-full text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-50";

interface ComposerProps {
    text: string;
    onText: (text: string) => void;
    onSend: (text: string) => void;
    busy: boolean;
    /** Ce qui peut se dire ici. */
    idle?: string;
}

/** Parler ou écrire. */
const Composer: React.FC<ComposerProps> = ({ text, onText, onSend, busy, idle }) => {
    const heard = useRef("");
    /** Ce qui était écrit à la main avant de parler : la dictée le complète. */
    const written = useRef("");
    const wasRecording = useRef(false);
    const failed = useRef(false);
    const [problem, setProblem] = useState<string | null>(null);
    const { isRecording, isSupported, startRecording, stopRecording } = useSpeechRecognition(
        (transcript) => {
            heard.current = [written.current, transcript.trim()].filter(Boolean).join(" ");
            onText(heard.current);
        },
        (message) => {
            failed.current = true;
            setProblem(message);
        },
    );
    const sendRef = useRef(onSend);
    const stopRef = useRef(stopRecording);
    useEffect(() => {
        sendRef.current = onSend;
        stopRef.current = stopRecording;
    });
    useEffect(() => () => stopRef.current(), []);

    useEffect(() => {
        // Après une panne du micro, la phrase entendue reste à relire.
        if (wasRecording.current && !isRecording && !failed.current && heard.current.trim()) sendRef.current(heard.current);
        wasRecording.current = isRecording;
    }, [isRecording]);

    const hint = () => {
        if (isRecording) return "Je vous écoute. Touchez le carré pour envoyer.";
        return problem ?? idle ?? (isSupported ? null : "Le micro n'est pas disponible dans ce navigateur. Écrivez votre phrase.");
    };
    const shown = hint();
    const empty = text.trim() === "";
    const send = () => {
        if (!empty && !busy && !isRecording) onSend(text);
    };

    return (
        <form
            className="flex-shrink-0 border-t border-feuille-line bg-feuille-surface px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
            onSubmit={(event) => {
                event.preventDefault();
                send();
            }}
        >
            {shown && (
                <p role={problem && !isRecording ? "alert" : undefined} aria-live="polite" className="mb-2 text-base font-semibold text-feuille-muted">
                    {shown}
                </p>
            )}
            <div className="flex items-end gap-2">
                {isSupported && (
                    <button
                        type="button"
                        aria-label={isRecording ? "Arrêter et envoyer" : "Parler"}
                        disabled={busy}
                        onClick={() => {
                            if (isRecording) {
                                stopRecording();
                                return;
                            }
                            written.current = text.trim();
                            heard.current = "";
                            failed.current = false;
                            setProblem(null);
                            startRecording("fr-FR");
                        }}
                        className={`${round} ${isRecording ? "bg-feuille-danger" : "bg-feuille-sauge"}`}
                    >
                        {isRecording ? <Stop size={28} weight="fill" aria-hidden="true" /> : <Microphone size={28} weight="fill" aria-hidden="true" />}
                    </button>
                )}
                <textarea
                    aria-label="Votre phrase"
                    value={text}
                    rows={1}
                    maxLength={2000}
                    readOnly={isRecording}
                    placeholder={isSupported ? "Ou écrivez ici" : "Écrivez ici"}
                    onChange={(event) => onText(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        send();
                    }}
                    className="block max-h-36 min-h-[52px] min-w-0 flex-1 resize-none rounded-2xl border-2 border-feuille-line bg-white px-3 py-2.5 text-lg text-feuille-ink [field-sizing:content] placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none"
                />
                <button type="submit" aria-label="Envoyer" disabled={empty || busy || isRecording} className={`${round} bg-feuille-sauge`}>
                    <PaperPlaneRight size={24} weight="fill" aria-hidden="true" />
                </button>
            </div>
        </form>
    );
};

export default Composer;
