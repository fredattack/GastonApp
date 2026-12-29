import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechRecognitionModule } from "expo-speech-recognition";

/**
 * La reconnaissance vocale du téléphone. Absente d'Expo Go et de l'aperçu dans le navigateur :
 * le paquet ne se charge que si l'application a été construite avec lui, sinon il ferait tout échouer.
 */
export const speech: typeof ExpoSpeechRecognitionModule | null = requireOptionalNativeModule("ExpoSpeechRecognition")
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("expo-speech-recognition") as typeof import("expo-speech-recognition")).ExpoSpeechRecognitionModule
    : null;
