import { useCallback, useEffect, useRef, useState } from "react";
import { speech } from "./speech";

const WRITE = "ou écrivez votre phrase";
const PROBLEMS: Record<string, string> = {
    "not-allowed": `Le micro est refusé. Autorisez-le dans les réglages du téléphone, ${WRITE}.`,
    "service-not-allowed": `La dictée n'est pas disponible sur ce téléphone. Activez-la dans ses réglages, ${WRITE}.`,
    "language-not-supported": `Ce téléphone ne reconnaît pas encore le français parlé. Ajoutez-le dans ses réglages, ${WRITE}.`,
    "no-speech": `Je n'ai rien entendu. Touchez le micro et parlez, ${WRITE}.`,
    "speech-timeout": `Je n'ai rien entendu. Touchez le micro et parlez, ${WRITE}.`,
    network: `La dictée demande du réseau. Réessayez plus tard, ${WRITE}.`,
};
const STOPPED = `Le micro s'est arrêté. Touchez-le pour réessayer, ${WRITE}.`;

interface Dictation {
    /** Le texte entendu, au fil de la parole. */
    onText: (text: string) => void;
    /** La personne a touché « arrêter » : la phrase est finie et peut partir. */
    onDone: (text: string) => void;
}

/** Dicter une phrase. Un silence arrête aussi le micro, mais sans rien envoyer : la phrase peut être incomplète. */
export const useDictation = ({ onText, onDone }: Dictation) => {
    const [listening, setListening] = useState(false);
    const [problem, setProblem] = useState<{ text: string; settings: boolean } | null>(null);
    const heard = useRef("");
    const asked = useRef(false);
    const active = useRef(false);
    const handlers = useRef({ onText, onDone });
    useEffect(() => {
        handlers.current = { onText, onDone };
    });

    useEffect(() => {
        if (!speech) return;
        const subscriptions = [
            speech.addListener("result", (event) => {
                if (!active.current) return;
                heard.current = event.results[0]?.transcript ?? heard.current;
                handlers.current.onText(heard.current);
            }),
            speech.addListener("error", (event) => {
                if (!active.current || event.error === "aborted") return;
                asked.current = false;
                setProblem({ text: PROBLEMS[event.error] ?? STOPPED, settings: event.error === "not-allowed" });
            }),
            speech.addListener("end", () => {
                if (!active.current) return;
                active.current = false;
                setListening(false);
                if (asked.current && heard.current.trim()) handlers.current.onDone(heard.current);
                asked.current = false;
            }),
        ];
        return () => {
            subscriptions.forEach((subscription) => subscription.remove());
            if (active.current) speech?.abort();
        };
    }, []);

    const start = useCallback(async (names: string[]) => {
        if (!speech || active.current) return;
        active.current = true;
        asked.current = false;
        heard.current = "";
        setProblem(null);
        const fail = (text: string, settings: boolean) => {
            active.current = false;
            setListening(false);
            setProblem({ text, settings });
        };
        try {
            const permission = await speech.requestPermissionsAsync();
            if (!permission.granted) return fail(PROBLEMS["not-allowed"], true);
            setListening(true);
            speech.start({ lang: "fr-FR", interimResults: true, maxAlternatives: 1, contextualStrings: names, iosTaskHint: "dictation" });
        } catch {
            fail(STOPPED, false);
        }
    }, []);

    const stop = useCallback(() => {
        asked.current = true;
        speech?.stop();
    }, []);

    return { supported: speech !== null, listening, problem, start, stop };
};
