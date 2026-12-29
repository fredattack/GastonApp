import { joinTokenIn } from "@/auth/joinToken";

const token = "a1B2".repeat(16);

describe("jeton d'un lien de foyer", () => {
    it.each([token, ` ${token} `, `https://gaston.pet/rejoindre/${token}`, `http://localhost:4480/rejoindre/${token}?x=1`])("lit %s", (text) => {
        expect(joinTokenIn(text)).toBe(token);
    });

    it.each(["", "https://gaston.pet/rejoindre/abc", `${token}suite`, `https://gaston.pet/autre/${token}`])("refuse « %s »", (text) => {
        expect(joinTokenIn(text)).toBeNull();
    });
});
