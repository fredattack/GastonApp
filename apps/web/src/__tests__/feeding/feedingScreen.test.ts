import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    forgetFeedingScreen,
    onFeedingScreenChange,
    readFeedingScreen,
    rememberFeedingScreen,
} from "../../utils/feedingScreen";

describe("écran des repas retenu sur l'appareil", () => {
    beforeEach(() => localStorage.clear());

    it("ne connaît aucun écran tant que rien n'a été choisi", () => {
        expect(readFeedingScreen()).toBeNull();
    });

    it("retient l'écran choisi", () => {
        rememberFeedingScreen("dashboard");
        expect(readFeedingScreen()).toBe("dashboard");
        rememberFeedingScreen("sheet");
        expect(readFeedingScreen()).toBe("sheet");
    });

    it("ignore une valeur inconnue", () => {
        localStorage.setItem("gaston.repas.ecran", "tableau");
        expect(readFeedingScreen()).toBeNull();
    });

    it("oublie l'écran", () => {
        rememberFeedingScreen("dashboard");
        forgetFeedingScreen();
        expect(readFeedingScreen()).toBeNull();
    });

    it("prévient les écrans ouverts quand le choix change", () => {
        const listener = vi.fn();
        const stop = onFeedingScreenChange(listener);

        rememberFeedingScreen("dashboard");

        expect(listener).toHaveBeenCalledWith("dashboard");
        stop();
    });

    it("ne prévient plus après le désabonnement", () => {
        const listener = vi.fn();
        onFeedingScreenChange(listener)();

        rememberFeedingScreen("dashboard");

        expect(listener).not.toHaveBeenCalled();
    });

    it("prévient même si le stockage de l'appareil est indisponible", () => {
        const listener = vi.fn();
        const stop = onFeedingScreenChange(listener);
        const broken = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });

        expect(() => rememberFeedingScreen("dashboard")).not.toThrow();

        expect(listener).toHaveBeenCalledWith("dashboard");
        broken.mockRestore();
        stop();
    });
});
