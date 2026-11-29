import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import AppShell from "../../components/Layouts/AppShell";
import Sidebar from "../../components/Layouts/Sidebar";
import TabBar from "../../components/Navigation/TabBar";
import { NAV_ITEMS } from "../../components/Navigation/navigationItems";
import PlusPage, { PLUS_ENTRIES } from "../../pages/Plus/PlusPage";
import themeConfigSlice from "../../store/themeConfigSlice";

vi.mock("../../App", () => ({
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const EXPECTED = [
    { testId: "repas", path: "/", label: "Repas" },
    { testId: "animaux", path: "/content/pets", label: "Animaux" },
    { testId: "assistant", path: "/ai-assistant", label: "Assistant" },
    { testId: "agenda", path: "/calendar", label: "Agenda" },
    { testId: "sante", path: "/tableau-de-bord", label: "Santé" },
    { testId: "plus", path: "/plus", label: "Plus" },
];

const renderShell = (at = "/") =>
    render(
        <MemoryRouter initialEntries={[at]}>
            <AppShell>
                <p>contenu</p>
            </AppShell>
        </MemoryRouter>,
    );

const renderTabBar = (at = "/calendar") =>
    render(
        <MemoryRouter initialEntries={[at]}>
            <TabBar />
        </MemoryRouter>,
    );

const renderSidebar = () =>
    render(
        <Provider
            store={configureStore({
                reducer: { themeConfig: themeConfigSlice },
            })}
        >
            <MemoryRouter initialEntries={["/calendar"]}>
                <Sidebar />
            </MemoryRouter>
        </Provider>,
    );

const frames = [
    {
        name: "cadre shell",
        mount: renderShell,
        container: "app-nav",
        prefix: "nav",
    },
    {
        name: "cadre default (barre du bas)",
        mount: renderTabBar,
        container: "mobile-tab-bar",
        prefix: "tab",
    },
];

describe("entrées de navigation", () => {
    it("déclare les six entrées avec leur chemin et leur libellé", () => {
        expect(
            NAV_ITEMS.map(({ testId, path, label }) => ({
                testId,
                path,
                label,
            })),
        ).toEqual(EXPECTED);
    });
});

describe.each(frames)("navigation, $name", ({ mount, container, prefix }) => {
    it("affiche les six entrées, chacune vers sa route", () => {
        mount();
        const nav = within(screen.getByTestId(container));
        expect(nav.getAllByRole("link")).toHaveLength(6);
        EXPECTED.forEach(({ testId, path }) => {
            expect(nav.getByTestId(`${prefix}-${testId}`)).toHaveAttribute(
                "href",
                path,
            );
        });
    });

    it("respecte l'ordre Repas, Animaux, Assistant, Agenda, Santé, Plus", () => {
        mount();
        const ids = within(screen.getByTestId(container))
            .getAllByRole("link")
            .map((link) => link.getAttribute("data-testid"));
        expect(ids).toEqual(EXPECTED.map(({ testId }) => `${prefix}-${testId}`));
    });

    it("place l'assistant au centre, entre deux groupes de même largeur", () => {
        mount();
        const assistant = screen.getByTestId(`${prefix}-assistant`);
        const grid = assistant.parentElement as HTMLElement;
        expect(grid.className).toContain(
            "grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]",
        );
        expect(Array.from(grid.children).indexOf(assistant)).toBe(1);
        expect(grid.children).toHaveLength(3);
    });

    it("fait de l'assistant un bouton rond mis en avant, nommé « Assistant vocal »", () => {
        mount();
        const assistant = screen.getByRole("link", { name: "Assistant vocal" });
        expect(assistant).toHaveAttribute(
            "data-testid",
            `${prefix}-assistant`,
        );
        const bouton = screen.getByTestId(`${prefix}-assistant-bouton`);
        ["rounded-full", "bg-feuille-sauge", "text-white", "h-14", "w-14"].forEach(
            (cls) => expect(bouton.className.split(" ")).toContain(cls),
        );
        expect(bouton.className).toContain("-translate-y-");
        expect(bouton.querySelector("svg")).not.toBeNull();
    });

    it("donne à chaque entrée une zone tactile d'au moins 44 px", () => {
        mount();
        within(screen.getByTestId(container))
            .getAllByRole("link")
            .forEach((link) => {
                expect(link.className).toMatch(/min-h-\[(60)px\]/);
                expect(link.className).toMatch(/min-w-\[(44|64)px\]/);
            });
    });

    it("garde des libellés de 16 px, 14 px sous 380 px", () => {
        mount();
        const repas = screen.getByTestId(`${prefix}-repas`);
        expect(repas.className.split(" ")).toContain("text-base");
        expect(repas.className.split(" ")).toContain("max-[379px]:text-sm");
    });
});

describe("navigation, état courant", () => {
    it("marque l'entrée de l'écran affiché dans le cadre shell", () => {
        renderShell("/plus");
        expect(screen.getByTestId("nav-plus")).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(screen.getByTestId("nav-repas")).not.toHaveAttribute(
            "aria-current",
        );
    });

    it("marque l'entrée de l'écran affiché dans la barre du cadre default", () => {
        renderTabBar("/content/pets/12");
        expect(screen.getByTestId("tab-animaux")).toHaveAttribute(
            "aria-current",
            "page",
        );
    });
});

describe("barre latérale du cadre default", () => {
    it("liste les six entrées dans le même ordre", () => {
        renderSidebar();
        const ids = within(screen.getByRole("list"))
            .getAllByRole("link")
            .map((link) => link.getAttribute("data-testid"));
        expect(ids).toEqual(EXPECTED.map(({ testId }) => `sidebar-${testId}`));
    });

    it("met en avant l'entrée « Assistant vocal »", () => {
        renderSidebar();
        const assistant = screen.getByTestId("sidebar-assistant");
        expect(assistant).toHaveTextContent("Assistant vocal");
        expect(assistant).toHaveAttribute("href", "/ai-assistant");
        expect(assistant.className).toContain("bg-feuille-sauge-soft");
        expect(screen.getByTestId("sidebar-agenda").className).not.toContain(
            "bg-feuille-sauge-soft",
        );
    });
});

describe("page Plus", () => {
    const barPaths = NAV_ITEMS.map((item) => item.path);

    it("ne double aucune entrée de la barre", () => {
        PLUS_ENTRIES.forEach((entry) => {
            expect(barPaths).not.toContain(entry.to);
        });
    });

    it("n'a pas deux entrées vers la même destination", () => {
        const targets = PLUS_ENTRIES.map((entry) => entry.to);
        expect(new Set(targets).size).toBe(targets.length);
    });

    it("garde ce qui n'est pas dans la barre", () => {
        expect(PLUS_ENTRIES.map((entry) => entry.to)).toEqual(
            expect.arrayContaining([
                "/foyer",
                "/mur",
                "/vacances",
                "/historique",
                "/reserves",
                "/feeding",
                "/compte",
                "/profile",
                "/components-showcase",
            ]),
        );
    });

    it("présente l'autre écran des repas comme « Repas par animal »", () => {
        render(
            <MemoryRouter>
                <PlusPage />
            </MemoryRouter>,
        );
        const entry = screen.getByTestId("plus-repas-par-animal");
        expect(entry).toHaveAttribute("href", "/feeding");
        expect(entry).toHaveTextContent("Repas par animal");
        expect(entry).toHaveTextContent(
            "L'autre écran des repas, par animal et par créneau",
        );
        expect(screen.queryByText("Ancien suivi des repas")).toBeNull();
    });
});
