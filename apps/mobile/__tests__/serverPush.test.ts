import Constants from "expo-constants";
import appJson from "../app.json";
import { canReceivePush } from "@/push/phone";

jest.mock("expo-constants", () => ({ __esModule: true, default: { executionEnvironment: "standalone", expoConfig: null } }));

const withExtra = (extra: Record<string, unknown>) => {
    Object.assign(Constants, { expoConfig: { extra } });
    return canReceivePush();
};
const eas = { projectId: "projet" };

it("relier l'app à Expo ne suffit pas : le téléphone garde ses propres rappels", () => {
    expect(withExtra({ eas, serverPush: false })).toBe(false);
    expect(withExtra({ eas })).toBe(false);
    expect(withExtra({ serverPush: true })).toBe(false);
    expect(withExtra({ eas, serverPush: true })).toBe(true);
});

it("app.json relie l'app au projet Expo et laisse le serveur muet tant que les clés manquent", () => {
    expect(appJson.expo.extra.eas.projectId).toMatch(/^[0-9a-f-]{36}$/);
    expect(appJson.expo.extra.serverPush).toBe(false);
});
