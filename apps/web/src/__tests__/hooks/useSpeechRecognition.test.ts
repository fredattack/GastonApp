import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import useSpeechRecognition from "../../hooks/useSpeechRecognition";

describe("useSpeechRecognition", () => {
    const originalWindow = globalThis.window;

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("isSupported", () => {
        it("returns true when SpeechRecognition is available", () => {
            (window as any).SpeechRecognition = vi.fn();

            const { result } = renderHook(() =>
                useSpeechRecognition(vi.fn()),
            );

            expect(result.current.isSupported).toBe(true);

            delete (window as any).SpeechRecognition;
        });

        it("returns true when webkitSpeechRecognition is available", () => {
            (window as any).webkitSpeechRecognition = vi.fn();

            const { result } = renderHook(() =>
                useSpeechRecognition(vi.fn()),
            );

            expect(result.current.isSupported).toBe(true);

            delete (window as any).webkitSpeechRecognition;
        });

        it("returns false when neither API is available", () => {
            delete (window as any).SpeechRecognition;
            delete (window as any).webkitSpeechRecognition;

            const { result } = renderHook(() =>
                useSpeechRecognition(vi.fn()),
            );

            expect(result.current.isSupported).toBe(false);
        });
    });

    describe("startRecording", () => {
        it("calls onError when speech recognition is not supported", () => {
            delete (window as any).SpeechRecognition;
            delete (window as any).webkitSpeechRecognition;

            const onTranscription = vi.fn();
            const onError = vi.fn();

            const { result } = renderHook(() =>
                useSpeechRecognition(onTranscription, onError),
            );

            result.current.startRecording();

            expect(onError).toHaveBeenCalledWith(
                "La reconnaissance vocale n'est pas prise en charge par votre navigateur.",
            );
        });

        it("does not crash when not supported and no onError provided", () => {
            delete (window as any).SpeechRecognition;
            delete (window as any).webkitSpeechRecognition;

            const onTranscription = vi.fn();

            const { result } = renderHook(() =>
                useSpeechRecognition(onTranscription),
            );

            // Should not throw
            expect(() => result.current.startRecording()).not.toThrow();
        });
    });

    describe("initial state", () => {
        it("starts with isRecording false and empty transcription", () => {
            const { result } = renderHook(() =>
                useSpeechRecognition(vi.fn()),
            );

            expect(result.current.isRecording).toBe(false);
            expect(result.current.transcription).toBe("");
        });
    });
    describe("micro refusé ou en panne", () => {
        const failWith = (error: string) => {
            class Refused {
                onerror: ((event: { error: string }) => void) | null = null;

                onend: (() => void) | null = null;

                start() {
                    this.onerror?.({ error });
                    this.onend?.();
                }

                stop() {}
            }
            (window as any).SpeechRecognition = Refused;
        };

        afterEach(() => {
            delete (window as any).SpeechRecognition;
        });

        it.each([
            ["not-allowed", "Le micro est refusé"],
            ["service-not-allowed", "Le micro est refusé"],
            ["audio-capture", "Aucun micro"],
            ["no-speech", "Je n'ai rien entendu"],
            ["network", "ne répond pas"],
            ["autre-chose", "Le micro s'est arrêté"],
        ])("l'erreur %s est dite à l'écran", (error, said) => {
            failWith(error);
            const onError = vi.fn();
            const { result } = renderHook(() => useSpeechRecognition(vi.fn(), onError));

            act(() => result.current.startRecording("fr-FR"));

            expect(onError).toHaveBeenCalledTimes(1);
            expect(onError.mock.calls[0][0]).toContain(said);
            expect(result.current.isRecording).toBe(false);
        });

        it("un arrêt voulu n'est pas une erreur", () => {
            failWith("aborted");
            const onError = vi.fn();
            const { result } = renderHook(() => useSpeechRecognition(vi.fn(), onError));

            act(() => result.current.startRecording("fr-FR"));

            expect(onError).not.toHaveBeenCalled();
        });
    });
});
