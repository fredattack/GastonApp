import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { CareItem, Treatment } from "@gastonapp/shared/types/care";
import type { MealSlot, Sheet, SheetLine } from "@gastonapp/shared/types/sheet";
import { slotProgressOf } from "@gastonapp/shared/utils/sheet";
import {
    dayProgress,
    nextSlotOf,
    takeOutFor,
    uncheckedLines,
    weekAhead,
} from "@gastonapp/shared/utils/today";
import { forgetFoods } from "../../utils/foodStore";
import TodayPage from "../../pages/Today/TodayPage";
import { IDS, makeSheet, paperLines } from "../sheet/fixtures";
import { openingServer } from "../sheet/openingServer";

const api = vi.hoisted(() => ({
    getSheet: vi.fn(),
    getFoods: vi.fn(),
    stock: vi.fn(),
    openingPlan: vi.fn(),
    list: vi.fn(),
    events: vi.fn(),
}));

vi.mock("../../services/SheetService", () => ({
    sheetService: { getSheet: api.getSheet, getFoods: api.getFoods },
}));
vi.mock("../../services/ComfortService", () => ({ comfortService: { stock: api.stock, openingPlan: api.openingPlan } }));
vi.mock("../../services/CareService", () => ({ careService: { list: api.list } }));
vi.mock("../../hooks/useOnboardingRecord", () => ({ useOnboardingRecord: () => ({ record: null, resuming: false, later: () => undefined }) }));
vi.mock("../../services/HealthService", () => ({ healthService: { get: api.events } }));

const checked = (lines: SheetLine[], id: string, slot: MealSlot): SheetLine[] =>
    lines.map((line) =>
        line.id === id
            ? {
                  ...line,
                  meals: line.meals.map((meal) =>
                      meal.slot === slot ? { ...meal, check: { by: "Camille", at: "2026-11-28T07:40:00+01:00" } } : meal,
                  ),
              }
            : line,
    );

const careItem = (patch: Partial<CareItem>): CareItem => ({
    treatment_id: 1,
    meal_slot: "morning",
    pet_id: 4,
    pet_name: "Pablo",
    medication: "Cortivet",
    dose: "½ comprimé",
    instructions: null,
    ends_on: null,
    done: false,
    not_taken: false,
    dose_id: null,
    given_by: null,
    given_at: null,
    ...patch,
});

const treatment = (patch: Partial<Treatment>): Treatment => ({
    id: 1,
    pet_id: 3,
    pet_name: "Marley",
    medication: "Cortivet",
    quantity: 0.5,
    unit: "comprimé",
    dose: "½ comprimé",
    meal_slots: ["morning"],
    instructions: null,
    starts_on: "2026-11-20",
    ends_on: "2026-12-01",
    is_active: true,
    is_over: false,
    ...patch,
});

describe("calculs de la page Aujourd'hui", () => {
    it("compte comme la barre des repas de la feuille, et le repas suivant est le soir", () => {
        const sheet = makeSheet(checked(paperLines(), IDS.marley, "morning"));
        expect(slotProgressOf(sheet.lines, "morning")).toEqual({ done: 1, total: 7 });
        expect(nextSlotOf(sheet)).toEqual({ slot: "evening", tomorrow: false });
        expect(nextSlotOf({ ...sheet, current_slot: "evening" })).toEqual({ slot: "morning", tomorrow: true });
    });

    it("nomme les lignes pas encore cochées dans l'ordre de la feuille", () => {
        const lines = checked(paperLines(), IDS.marley, "morning");
        expect(uncheckedLines(lines, "morning").map((line) => line.label)).not.toContain("Marley");
        expect(uncheckedLines(lines, "morning")).toHaveLength(6);
    });

    it("additionne la veille : repas cochés et soins donnés, un soin pas pris ne compte pas", () => {
        const lines = paperLines().map((line) => ({
            ...line,
            meals: line.meals.map((meal) => ({ ...meal, check: { by: "Alex", at: "2026-11-27T08:00:00+01:00" } })),
        }));
        const sheet: Sheet = {
            ...makeSheet(lines),
            care: {
                morning: [careItem({ done: true }), careItem({ treatment_id: 2, not_taken: true, done: true })],
                noon: [],
                evening: [careItem({ meal_slot: "evening" })],
            },
        };
        expect(dayProgress(sheet)).toEqual({ meals: { done: 11, total: 11 }, care: { done: 1, total: 3 } });
    });

    it("dit quoi sortir comme la fenêtre « Calculer », à partir du calcul du serveur", async () => {
        const foods = [
            { id: 2, name: "Pâtée", brand: null, type: "patee" as const, key: "patee", packages: { label: "boîte" as const, sizes: [800] } },
        ];
        const stock = [
            { key: "patee", food_type: "Pâtée", daily: 600, measured: null, measured_on: null, remaining: null, days_left: 9, opened: { quantity: 50, on: "2026-11-28", by: "Camille" } },
        ];
        const server = openingServer(paperLines(), foods, { patee: 50 });
        const patee = takeOutFor(await server({ slots: ["evening"] }), stock).find((item) => item.need.food_key === "patee")!;
        expect(patee.need.quantity).toBe(220);
        expect(patee.plan?.leftover).toBe(630);
        const morning = takeOutFor(await server({ slots: ["morning"] }), stock).find((item) => item.need.food_key === "patee")!;
        expect(morning.plan?.count).toBe(1);
        expect(morning.plan?.leftover).toBe(470);
        expect(morning.daysLeft).toBe(9);
    });

    it("annonce la semaine : rendez-vous à venir et fins de traitement regroupées", () => {
        const week = weekAhead(
            "2026-11-28",
            [
                { id: 1, title: "Vétérinaire de Mina", type: "appointment", start_date: "2026-12-01T10:30:00+01:00", is_done: false },
                { id: 2, title: "Déjà fait", type: "appointment", start_date: "2026-11-29T10:30:00+01:00", is_done: true },
                { id: 3, title: "Trop loin", type: "appointment", start_date: "2026-12-20T10:30:00+01:00", is_done: false },
            ],
            [treatment({}), treatment({ id: 2, pet_id: 4, pet_name: "Pablo" }), treatment({ id: 3, medication: "Oméga", ends_on: "2026-11-30" }), treatment({ id: 4, ends_on: null })],
        );
        expect(week.map((item) => item.title)).toEqual([
            "Fin de l'Oméga de Marley",
            "Fin du Cortivet de Marley et Pablo",
            "Vétérinaire de Mina",
        ]);
        expect(week[1].to).toBe("/content/pets/3?onglet=soins");
    });
});

describe("page Aujourd'hui", () => {
    beforeEach(() => {
        forgetFoods();
        Object.values(api).forEach((mock) => mock.mockReset());
        api.getFoods.mockResolvedValue([]);
        api.stock.mockResolvedValue([]);
        api.openingPlan.mockImplementation(openingServer(paperLines(), []));
        api.list.mockResolvedValue([]);
        api.events.mockResolvedValue({ appointments: [], weights: [] });
    });

    const mount = () =>
        render(
            <MemoryRouter>
                <TodayPage />
            </MemoryRouter>,
        );

    it("montre les compteurs du repas en cours, ce qui reste à cocher et la veille", async () => {
        const today: Sheet = {
            ...makeSheet(checked(paperLines(), IDS.marley, "morning")),
            care: { morning: [careItem({ not_taken: true })], noon: [], evening: [] },
        };
        const yesterday = makeSheet(paperLines());
        api.getSheet.mockImplementation((date?: string) => Promise.resolve(date ? yesterday : today));
        mount();

        await waitFor(() => expect(screen.getByTestId("today-page")).toHaveAttribute("data-status", "ready"));
        expect(api.getSheet).toHaveBeenCalledWith("2026-11-27");
        expect(screen.getByTestId("today-meals-current-value")).toHaveTextContent("1/7");
        expect(screen.getByTestId("today-care-current-value")).toHaveTextContent("0/1");
        expect(screen.getByTestId("today-meals-next-value")).toHaveTextContent("0/4");
        expect(screen.getByTestId("today-unchecked")).toHaveTextContent("6 repas du matin à donner");
        expect(screen.getByTestId("today-unchecked")).toHaveAttribute("href", "/repas");
        expect(screen.getByTestId("today-not-taken")).toHaveTextContent("Pablo n'a pas pris Cortivet au repas du matin");
        expect(screen.getByTestId("today-not-taken")).toHaveAttribute("href", "/sante");
        expect(screen.getByTestId("today-not-taken")).toContainElement(screen.getByTestId("missed-care"));
        expect(screen.getByTestId("today-yesterday-meals")).toHaveTextContent("0/11");
        expect(screen.getByTestId("today-yesterday")).toHaveTextContent("Repas donnés");
        expect(screen.getByTestId("today-takeout-croquettes")).toHaveAttribute("href", "/feuille?calculer=evening");
        expect(screen.getByTestId("today-wall")).toHaveAttribute("href", "/mur");
    });

    it("lit les rendez-vous santé comme la page Santé : en retard dans « À faire », à venir dans la semaine", async () => {
        api.getSheet.mockResolvedValue(makeSheet(paperLines()));
        api.events.mockResolvedValue({
            appointments: [
                { id: 1, master_id: null, title: "Vermifuge de Lewis", type: "deworming", start_date: "2026-11-25T09:00:00+01:00", is_full_day: true, is_overdue: true, pet_names: ["Lewis"] },
                { id: 2, master_id: null, title: "Vétérinaire de Mina", type: "appointment", start_date: "2026-12-01T10:30:00+01:00", is_full_day: false, is_overdue: false, pet_names: ["Mina"] },
            ],
            weights: [],
        });
        mount();
        await waitFor(() => expect(screen.getByTestId("today-overdue")).toHaveTextContent("Vermifuge de Lewis"));
        expect(screen.getByTestId("today-overdue")).toHaveAttribute("href", "/sante");
        expect(screen.getByTestId("today-week-event")).toHaveTextContent("Vétérinaire de Mina");
    });

    it("reprend le bloc « pas fini » de la page Santé, avec son rappel", async () => {
        const lines = paperLines().map((line) =>
            line.id === IDS.pepperSalt
                ? {
                      ...line,
                      meals: line.meals.map((meal) =>
                          meal.slot === "morning"
                              ? {
                                    ...meal,
                                    pets: [
                                        { pet_id: 1, name: "Pepper", schedule_id: 100, done: true, unfinished: true, log_id: 1 },
                                        { pet_id: 2, name: "Salt", schedule_id: 102, done: true, unfinished: false, log_id: 2 },
                                    ],
                                }
                              : meal,
                      ),
                  }
                : line,
        );
        api.getSheet.mockResolvedValue({
            ...makeSheet(lines),
            leftover_reminders: [
                { id: 9, at: "2026-11-28T12:30:00+01:00", title: "Donner le reste de la portion à Pepper", pet_names: ["Pepper"], is_done: false },
            ],
        });
        mount();
        await waitFor(() => expect(screen.getByTestId("today-unfinished")).toBeInTheDocument());
        expect(screen.getByTestId("today-unfinished")).toContainElement(screen.getByTestId("unfinished-meals"));
        expect(screen.getByTestId("today-unfinished")).toHaveTextContent("Pepper");
        expect(screen.getByTestId("today-unfinished")).toHaveTextContent("rappel");
    });

    it("dit que tout est à jour quand le repas en cours est coché", async () => {
        const lines = paperLines().map((line) => ({
            ...line,
            meals: line.meals.map((meal) =>
                meal.slot === "morning" ? { ...meal, check: { by: "Alex", at: "2026-11-28T07:00:00+01:00" } } : meal,
            ),
        }));
        api.getSheet.mockResolvedValue(makeSheet(lines));
        mount();
        await waitFor(() => expect(screen.getByTestId("today-nothing")).toHaveTextContent("Tout est à jour pour le matin."));
        expect(screen.queryByTestId("today-unchecked")).toBeNull();
    });

    it("sans menu, montre le soin et le rendez-vous, et ne dit pas que tout est à jour", async () => {
        api.getSheet.mockResolvedValue({ ...makeSheet([]), care: { morning: [careItem({})], noon: [], evening: [] } });
        api.events.mockResolvedValue({
            appointments: [{ id: 2, master_id: null, title: "Vaccin de Mina", type: "vaccination", start_date: "2026-12-01T10:30:00+01:00", is_full_day: false, is_overdue: false, pet_names: ["Mina"] }],
            weights: [],
        });
        mount();
        await waitFor(() => expect(screen.getByTestId("today-pending-care")).toHaveTextContent("1 soin à donner · Pablo (Cortivet)"));
        expect(screen.getByTestId("today-week-event")).toHaveTextContent("Vaccin de Mina");
        expect(screen.queryByTestId("today-nothing")).toBeNull();
        expect(screen.queryByTestId("today-empty")).toBeNull();
        expect(screen.queryByTestId("today-counters")).toBeNull();
    });

    it("invite à remplir la feuille quand le foyer n'a aucun menu", async () => {
        api.getSheet.mockResolvedValue(makeSheet([]));
        mount();
        await waitFor(() => expect(screen.getByTestId("today-empty")).toBeInTheDocument());
        expect(screen.getByTestId("today-to-sheet")).toHaveAttribute("href", "/repas");
    });

    it("propose de réessayer si la journée ne se charge pas", async () => {
        api.getSheet.mockRejectedValue(new Error("réseau"));
        mount();
        await waitFor(() => expect(screen.getByTestId("today-error")).toBeInTheDocument());
        expect(screen.getByTestId("today-retry")).toBeInTheDocument();
    });
});
