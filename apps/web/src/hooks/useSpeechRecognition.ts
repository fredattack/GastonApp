import { useState, useRef, useMemo } from "react";
import { logger } from "@/utils/logger";

const MIC_ERRORS: Record<string, string> = {
    "not-allowed":
        "Le micro est refusé. Autorisez-le pour ce site dans les réglages du navigateur (le cadenas à gauche de l'adresse), puis touchez à nouveau le micro. Ou écrivez votre phrase ci-dessous.",
    "audio-capture":
        "Aucun micro trouvé. Branchez-en un ou écrivez votre phrase ci-dessous.",
    "no-speech":
        "Je n'ai rien entendu. Touchez le micro et parlez, ou écrivez votre phrase ci-dessous.",
    network:
        "La reconnaissance vocale ne répond pas : vérifiez le réseau, ou écrivez votre phrase ci-dessous.",
};
MIC_ERRORS["service-not-allowed"] = MIC_ERRORS["not-allowed"];

const MIC_STOPPED =
    "Le micro s'est arrêté. Touchez-le pour réessayer, ou écrivez votre phrase ci-dessous.";

const useSpeechRecognition = (
    onTranscriptionUpdate: (text: string) => void,
    onError?: (message: string) => void,
) => {
    const isSupported = useMemo(() => {
        if (typeof window === "undefined") return false;
        return !!(
            (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition
        );
    }, []);

    const [isRecording, setIsRecording] = useState(false);
    const [transcription, setTranscription] = useState("");
    const recognitionRef = useRef<any>(null);

    const startRecording = (lang: string = "fr-FR") => {
        if (!isSupported) {
            const message =
                "La reconnaissance vocale n'est pas prise en charge par votre navigateur.";
            if (onError) {
                onError(message);
            }
            return;
        }

        const SpeechRecognitionAPI =
            (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition;

        const recognition = new SpeechRecognitionAPI();
        recognition.lang = lang;
        recognition.interimResults = true;
        recognition.continuous = true;
        recognition.maxAlternatives = 1;
        recognition.duration = 500000;

        recognitionRef.current = recognition;

        recognition.onstart = () => {
            logger.debug("[SpeechRecognition] onstart fired");
            setIsRecording(true);
        };

        recognition.onresult = (event: any) => {
            logger.debug(
                "[SpeechRecognition] onresult fired, results:",
                event.results.length,
            );
            const newTranscript = Array.from(event.results)
                .map((result: any) => result[0].transcript)
                .join("");
            logger.debug("[SpeechRecognition] transcript:", newTranscript);
            setTranscription(`${newTranscript}`.trim());
            onTranscriptionUpdate(newTranscript);
        };

        recognition.onerror = (event: any) => {
            logger.debug("[SpeechRecognition] onerror:", event.error);
            setIsRecording(false);
            if (event.error !== "aborted" && onError) {
                onError(MIC_ERRORS[event.error] ?? MIC_STOPPED);
            }
        };

        recognition.onend = () => {
            logger.debug("[SpeechRecognition] onend fired");
            setIsRecording(false);
        };

        recognition.start();
    };

    const stopRecording = () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
            recognitionRef.current = null;
            setIsRecording(false);
        }
    };

    return {
        isRecording,
        isSupported,
        transcription,
        startRecording,
        stopRecording,
    };
};

export default useSpeechRecognition;
