import { expo } from "../app.json";
import eas from "../eas.json";

/** Ce qui ferait refuser l'application, ou l'enverrait vers la mauvaise adresse. */
it("envoie les versions des magasins vers la vraie API, et jamais le simulateur", () => {
    expect(eas.build.production.env.EXPO_PUBLIC_API_URL).toBe("https://api.gaston.pet/api/v1-0-0");
    expect(eas.build.simulateur.env.EXPO_PUBLIC_API_URL).toContain("localhost");
});

it("n'accepte que des échanges chiffrés, sauf sur le réseau local", () => {
    expect(expo.ios.infoPlist.NSAppTransportSecurity).toEqual({ NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: true });
});

it("déclare ne suivre personne", () => {
    expect(expo.ios.privacyManifests.NSPrivacyTracking).toBe(false);
});

it("garde les modules d'animation aux versions attendues par Expo, sinon iOS ne se construit pas", () => {
    const { dependencies } = jest.requireActual<{ dependencies: Record<string, string> }>("../package.json");
    const expected = jest.requireActual<Record<string, string>>("expo/bundledNativeModules.json");
    ["react-native-reanimated", "react-native-worklets"].forEach((name) => expect(dependencies[name]).toBe(expected[name]));
});

it("ne demande sur Android que ce qui sert, et garde de quoi prendre une photo sur les anciens téléphones", () => {
    const blocked = expo.android.blockedPermissions;
    ["READ_EXTERNAL_STORAGE", "USE_BIOMETRIC", "USE_FINGERPRINT"].forEach((name) => expect(blocked).toContain(`android.permission.${name}`));
    // Avant Android 10, l'appareil photo ne s'ouvre pas sans cette autorisation.
    expect(blocked).not.toContain("android.permission.WRITE_EXTERNAL_STORAGE");
});
