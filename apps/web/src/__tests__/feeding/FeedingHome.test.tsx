import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DEFAULT_SETTINGS } from "@gastonapp/shared/utils/sheet";

const api = vi.hoisted(() => ({ getSettings: vi.fn(), updateSettings: vi.fn() }));

vi.mock("../../services/SheetService", () => ({ sheetService: api }));
vi.mock("../../pages/Sheet/SheetPage", () => ({
    default: () => <div data-testid="la-feuille" />,
}));
vi.mock("../../pages/content/Feeding/FeedingDashboardPage", () => ({
    default: ({ headerAction }: { headerAction?: React.ReactNode }) => (
        <div data-testid="par-animal">{headerAction}</div>
    ),
}));

// eslint-disable-next-line import/first
import FeedingHome from "../../pages/Feeding/FeedingHome";
// eslint-disable-next-line import/first
import { readFeedingScreen, rememberFeedingScreen } from "../../utils/feedingScreen";

const account = (screen: "sheet" | "dashboard") =>
    api.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, screen });

const never = () => api.getSettings.mockImplementation(() => new Promise(() => undefined));

describe("écran d'ouverture des repas", () => {
    beforeEach(() => {
        localStorage.clear();
        api.getSettings.mockReset();
        api.updateSettings.mockReset();
        api.updateSettings.mockResolvedValue(DEFAULT_SETTINGS);
    });

    it("attend le réglage du compte quand l'appareil ne connaît pas encore le choix", () => {
        never();
        render(<FeedingHome />);

        expect(screen.getByTestId("feeding-home-loading")).toHaveAttribute("aria-busy", "true");
        expect(screen.queryByTestId("la-feuille")).not.toBeInTheDocument();
        expect(screen.queryByTestId("par-animal")).not.toBeInTheDocument();
    });

    it("montre la feuille à qui a choisi la feuille", async () => {
        account("sheet");
        render(<FeedingHome />);

        expect(await screen.findByTestId("la-feuille")).toBeInTheDocument();
        expect(screen.queryByTestId("par-animal")).not.toBeInTheDocument();
    });

    it("montre l'écran par animal à qui l'a choisi", async () => {
        account("dashboard");
        render(<FeedingHome />);

        expect(await screen.findByTestId("par-animal")).toBeInTheDocument();
        expect(screen.getByTestId("feeding-home-dashboard")).toBeInTheDocument();
        expect(screen.queryByTestId("la-feuille")).not.toBeInTheDocument();
    });

    it("retient sur l'appareil le choix lu sur le compte", async () => {
        account("dashboard");
        render(<FeedingHome />);

        await screen.findByTestId("par-animal");
        expect(readFeedingScreen()).toBe("dashboard");
    });

    it("s'ouvre tout de suite sur l'écran retenu, sans attendre le réseau", async () => {
        rememberFeedingScreen("dashboard");
        never();
        render(<FeedingHome />);

        expect(await screen.findByTestId("par-animal")).toBeInTheDocument();
        expect(screen.queryByTestId("feeding-home-loading")).not.toBeInTheDocument();
    });

    it("suit le compte quand le choix a changé sur un autre appareil", async () => {
        rememberFeedingScreen("dashboard");
        account("sheet");
        render(<FeedingHome />);

        expect(await screen.findByTestId("la-feuille")).toBeInTheDocument();
        expect(readFeedingScreen()).toBe("sheet");
    });

    it("sans réseau et sans choix connu, montre la feuille", async () => {
        api.getSettings.mockRejectedValue(new Error("Network Error"));
        render(<FeedingHome />);

        expect(await screen.findByTestId("la-feuille")).toBeInTheDocument();
    });

    it("sans réseau, garde l'écran retenu sur l'appareil", async () => {
        rememberFeedingScreen("dashboard");
        api.getSettings.mockRejectedValue(new Error("Network Error"));
        render(<FeedingHome />);

        expect(await screen.findByTestId("par-animal")).toBeInTheDocument();
        await waitFor(() => expect(api.getSettings).toHaveBeenCalled());
        expect(screen.queryByTestId("la-feuille")).not.toBeInTheDocument();
    });

    it("depuis l'écran par animal, revenir à la feuille l'affiche et l'enregistre sur le compte", async () => {
        account("dashboard");
        render(<FeedingHome />);

        fireEvent.click(await screen.findByTestId("feeding-screen-switch"));
        expect(screen.getByRole("dialog", { name: "Mon écran des repas" })).toBeInTheDocument();
        fireEvent.click(screen.getByTestId("screen-sheet"));

        expect(await screen.findByTestId("la-feuille")).toBeInTheDocument();
        expect(api.updateSettings).toHaveBeenCalledWith({ screen: "sheet" });
        expect(readFeedingScreen()).toBe("sheet");
        expect(screen.queryByTestId("feeding-screen-sheet")).not.toBeInTheDocument();
    });

    it("le choix reste à l'écran même si le compte n'a pas pu être mis à jour", async () => {
        account("dashboard");
        api.updateSettings.mockRejectedValue(new Error("Network Error"));
        render(<FeedingHome />);

        fireEvent.click(await screen.findByTestId("feeding-screen-switch"));
        fireEvent.click(screen.getByTestId("screen-sheet"));

        expect(await screen.findByTestId("la-feuille")).toBeInTheDocument();
    });

    it("change d'écran quand le réglage est modifié depuis la feuille", async () => {
        account("sheet");
        render(<FeedingHome />);
        await screen.findByTestId("la-feuille");

        rememberFeedingScreen("dashboard");

        expect(await screen.findByTestId("par-animal")).toBeInTheDocument();
    });
});
