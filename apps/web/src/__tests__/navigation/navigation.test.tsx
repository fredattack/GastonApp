import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import AppShell from "../../components/Layouts/AppShell";
import Sidebar from "../../components/Layouts/Sidebar";
import TabBar from "../../components/Navigation/TabBar";
import {
    BAR_ITEMS,
    isItemActive,
    NAV_ITEMS,
} from "../../components/Navigation/navigationItems";
import PlusPage, { PLUS_ENTRIES } from "../../pages/Plus/PlusPage";
import themeConfigSlice from "../../store/themeConfigSlice";

vi.mock("../../App", () => ({
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const ALL = [
    { testId: "aujourdhui", path: "/aujourdhui", label: "Aujourd'hui" },
    { testId: "repas", path: "/", label: "Repas" },
    { testId: "animaux", path: "/content/pets", label: "Animaux" },
    { testId: "assistant", path: "/ai-assistant", label: "Assistant" },
    { testId: "agenda", path: "/calendar", label: "Agenda" },
    { testId: "sante", path: "/sante", label: "Santé" },
    { testId: "plus", path: "/plus", label: "Plus" },
];

const EXPECTED = ALL.filter(({ testId }) => testId !== "animaux");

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
    it("déclare les sept entrées avec leur chemin et leur libellé", () => {
        expect(
            NAV_ITEMS.map(({ testId, path, label }) => ({
                testId,
                path,
                label,
            })),
        ).toEqual(ALL);
    });

    it("garde six entrées dans la barre du bas, Animaux passe dans Plus", () => {
        expect(BAR_ITEMS.map(({ testId }) => testId)).toEqual(
            EXPECTED.map(({ testId }) => testId),
        );
    });

    it("allume Repas sur la feuille comme sur l'écran des repas", () => {
        const repas = NAV_ITEMS.find((item) => item.testId === "repas")!;
        expect(isItemActive(repas, "/")).toBe(true);
        expect(isItemActive(repas, "/feuille")).toBe(true);
        expect(isItemActive(repas, "/aujourdhui")).toBe(false);
        const animaux = NAV_ITEMS.find((item) => item.testId === "animaux")!;
        expect(isItemActive(animaux, "/content/pets/12")).toBe(true);
        expect(isItemActive(animaux, "/content/petsitter")).toBe(false);
    });
});

describe.each(frames)("navigation, $name", ({ mount, container, prefix }) => {
    it("affiche les entrées, chacune vers sa route ; Animaux seulement à partir de 1024 px", () => {
        mount();
        const nav = within(screen.getByTestId(container));
        expect(nav.getAllByRole("link")).toHaveLength(7);
        expect(nav.getByTestId(`${prefix}-animaux`).className.split(" ")).toEqual(
            expect.arrayContaining(["hidden", "lg:flex"]),
        );
        ALL.forEach(({ testId, path }) => {
            expect(nav.getByTestId(`${prefix}-${testId}`)).toHaveAttribute(
                "href",
                path,
            );
        });
    });

    it("respecte l'ordre Aujourd'hui, Repas, (Animaux), Assistant, Agenda, Santé, Plus", () => {
        mount();
        const ids = within(screen.getByTestId(container))
            .getAllByRole("link")
            .map((link) => link.getAttribute("data-testid"));
        expect(ids).toEqual(ALL.map(({ testId }) => `${prefix}-${testId}`));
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

    it("n'allume que Repas sur la feuille, et pas l'assistant", () => {
        renderShell("/feuille");
        const current = within(screen.getByTestId("app-nav"))
            .getAllByRole("link")
            .filter((link) => link.getAttribute("aria-current") === "page");
        expect(current.map((link) => link.getAttribute("data-testid"))).toEqual([
            "nav-repas",
        ]);
        expect(screen.getByTestId("nav-assistant").className).toContain(
            "lg:border-transparent",
        );
    });

    it("allume Aujourd'hui sur la page Aujourd'hui", () => {
        renderShell("/aujourdhui");
        expect(screen.getByTestId("nav-aujourdhui")).toHaveAttribute(
            "aria-current",
            "page",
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
    it("liste les sept entrées dans le même ordre", () => {
        renderSidebar();
        const ids = within(screen.getByRole("list"))
            .getAllByRole("link")
            .map((link) => link.getAttribute("data-testid"));
        expect(ids).toEqual(ALL.map(({ testId }) => `sidebar-${testId}`));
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
    const barPaths = BAR_ITEMS.map((item) => item.path);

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
                "/content/pets",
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
