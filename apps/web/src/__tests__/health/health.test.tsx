import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { careCount, daysLeft, missedCare, missedCareText, unfinishedMeals, weightChangeText } from "@gastonapp/shared/utils/health";
import type { CareItem, Treatment } from "@gastonapp/shared/types/care";
import type { HealthSummary } from "@gastonapp/shared/types/health";
import type { Sheet } from "@gastonapp/shared/types/sheet";
import { groupTreatments } from "../../components/Health/TreatmentsList";
import { makeSheet, paperLines } from "../sheet/fixtures";
import HealthPage from "../../pages/Health/HealthPage";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));

vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

const care = (patch: Partial<CareItem> = {}): CareItem => ({
    treatment_id: 5,
    meal_slot: "morning",
    pet_id: 4,
    pet_name: "Pablo",
    medication: "Cortivet",
    dose: "½ comprimé",
    instructions: null,
    ends_on: "2026-12-12",
    done: false,
    not_taken: false,
    dose_id: null,
    given_by: null,
    given_at: null,
    ...patch,
});

const treatment = (patch: Partial<Treatment> = {}): Treatment => ({
    id: 5,
    pet_id: 4,
    pet_name: "Pablo",
    medication: "Cortivet",
    quantity: 0.5,
    unit: "comprimé",
    dose: "½ comprimé",
    meal_slots: ["morning", "evening"],
    instructions: null,
    starts_on: "2026-12-01",
    ends_on: "2099-12-12",
    is_active: true,
    is_over: false,
    ...patch,
});

const demoSheet = (): Sheet => {
    const lines = paperLines();
    lines[0].meals[0].pets = [
        { pet_id: 1, name: "Pepper", schedule_id: 1, done: true, unfinished: true, log_id: 70 },
        { pet_id: 2, name: "Salt", schedule_id: 2, done: true, unfinished: false, log_id: 71 },
    ];
    return {
        ...makeSheet(lines),
        care: {
            morning: [
                care({ treatment_id: 4, pet_id: 3, pet_name: "Marley", done: true, given_by: "Camille", given_at: "2026-11-28T08:12:00+01:00", dose_id: 1 }),
                care({ not_taken: true, done: true, dose_id: 2 }),
            ],
            noon: [],
            evening: [care({ meal_slot: "evening" })],
        },
        leftover_reminders: [
            { id: 30, at: "2026-11-28T12:30:00+01:00", title: "Redonner Cortivet à Pablo", pet_names: ["Pablo"], is_done: false },
            { id: 31, at: "2026-11-28T12:45:00+01:00", title: "Donner le reste de la portion à Pepper", pet_names: ["Pepper"], is_done: false },
        ],
    };
};

const HEALTH: HealthSummary = {
    appointments: [
        { id: 8, master_id: null, title: "Vermifuge des chats", type: "deworming", start_date: "2026-11-26T09:00:00+01:00", is_full_day: false, is_overdue: true, pet_names: ["Azur", "Biscotte"] },
        { id: 9, master_id: null, title: "Contrôle rénal", type: "appointment", start_date: "2026-12-02T10:30:00+01:00", is_full_day: false, is_overdue: false, pet_names: ["Mina"] },
    ],
    weights: [
        { pet_id: 15, pet_name: "Mina", value: 3.8, unit: "kg", measured_at: "2026-11-25T09:00:00+01:00", previous_value: 4.1, previous_measured_at: "2026-10-03T09:00:00+02:00" },
    ],
};

const serve = (sheet: Sheet, treatments: Treatment[], health: HealthSummary, perPet?: (petId: number) => { sheet: Sheet; health: HealthSummary }) => {
    http.get.mockImplementation((url: string, config?: { params?: { pet_id?: number } }) => {
        const petId = config?.params?.pet_id;
        const scoped = petId !== undefined && perPet ? perPet(petId) : { sheet, health };
        if (url === "/feeding/sheet") return Promise.resolve({ data: scoped.sheet });
        if (url === "/treatments") return Promise.resolve({ data: { treatments } });
        if (url === "/health") return Promise.resolve({ data: scoped.health });
        return Promise.reject(new Error(url));
    });
};

const renderPage = () =>
    render(
        <MemoryRouter>
            <HealthPage />
        </MemoryRouter>,
    );

describe("calculs de la page Santé", () => {
    it("compte les soins donnés, pas pris et attendus", () => {
        expect(careCount(demoSheet())).toEqual({ given: 1, missed: 1, total: 3 });
    });

    it("annonce un soin pas pris avec l'heure de son rappel", () => {
        const [missed] = missedCare(demoSheet());
        expect(missedCareText(missed)).toBe("Pablo n'a pas pris Cortivet au repas du matin · rappel à 12:30");
    });

    it("trouve les repas pas finis et leur rappel", () => {
        const [meal, ...rest] = unfinishedMeals(demoSheet());
        expect(rest).toHaveLength(0);
        expect(meal.pet_names).toEqual(["Pepper"]);
        expect(meal.slot).toBe("morning");
        expect(meal.reminder?.id).toBe(31);
    });

    it("dit l'écart de poids avec la pesée d'avant", () => {
        expect(weightChangeText(HEALTH.weights[0])).toBe("−0,3 kg");
        expect(weightChangeText({ ...HEALTH.weights[0], previous_value: 3.8 })).toBe("stable");
        expect(weightChangeText({ ...HEALTH.weights[0], previous_value: null })).toBeNull();
    });

    it("compte les jours restants", () => {
        expect(daysLeft("2026-12-12", "2026-12-06")).toBe(6);
    });

    it("réunit les traitements identiques de plusieurs animaux et écarte les finis", () => {
        const groups = groupTreatments(
            [treatment(), treatment({ id: 6, pet_id: 3, pet_name: "Marley" }), treatment({ id: 7, is_over: true }), treatment({ id: 8, medication: "Semintra", ends_on: null })],
            "2026-12-06",
        );
        expect(groups.map((group) => [group.first.medication, group.pets.map((pet) => pet.name)])).toEqual([
            ["Cortivet", ["Pablo", "Marley"]],
            ["Semintra", ["Pablo"]],
        ]);
    });
});

describe("page Santé", () => {
    beforeEach(() => {
        Object.values(http).forEach((mock) => mock.mockReset());
    });

    it("montre l'alerte, les soins du jour, les repas pas finis, les traitements, les rendez-vous et le poids", async () => {
        serve(demoSheet(), [treatment(), treatment({ id: 6, pet_id: 3, pet_name: "Marley" })], HEALTH);
        renderPage();

        expect(await screen.findByTestId("missed-care")).toHaveTextContent("Pablo n'a pas pris Cortivet au repas du matin · rappel à 12:30");
        const careBlocks = within(screen.getByTestId("health-care")).getAllByTestId("care-block");
        expect(careBlocks).toHaveLength(2);
        expect(within(careBlocks[0]).getByTestId("care-Marley-Cortivet")).toHaveAttribute("data-state", "given");
        expect(within(careBlocks[0]).getByTestId("care-Pablo-Cortivet")).toHaveAttribute("data-state", "not-taken");
        expect(within(careBlocks[1]).getByTestId("care-Pablo-Cortivet")).toHaveAttribute("data-state", "todo");
        expect(screen.getByTestId("unfinished-meals")).toHaveTextContent("Pepper");
        expect(screen.getByTestId("unfinished-meals")).toHaveTextContent("rappel 12:45");
        expect(screen.getByTestId("treatment-Cortivet")).toHaveTextContent("Pablo");
        expect(screen.getByTestId("treatment-Cortivet")).toHaveTextContent("Marley");
        expect(screen.getByTestId("treatment-end")).toHaveTextContent("jusqu'au");
        const appointments = screen.getAllByTestId("appointment");
        expect(appointments[0]).toHaveAttribute("data-overdue", "true");
        expect(appointments[0]).toHaveTextContent("en retard");
        expect(appointments[1]).toHaveTextContent("Contrôle rénal");
        expect(screen.getByTestId("weight-Mina")).toHaveTextContent("3,8 kg");
    });

    it("coche un soin par le même appel que la feuille, puis relit", async () => {
        serve(demoSheet(), [treatment()], HEALTH);
        http.post.mockResolvedValue({ data: { proposal: null } });
        renderPage();

        const evening = (await screen.findAllByTestId("care-block"))[1];
        fireEvent.click(within(evening).getByTestId("care-check"));

        await waitFor(() =>
            expect(http.post).toHaveBeenCalledWith("/treatments/doses", { doses: [{ treatment_id: 5, meal_slot: "evening" }] }),
        );
        await waitFor(() => expect(http.get.mock.calls.filter(([url]) => url === "/feeding/sheet").length).toBeGreaterThan(1));
    });

    it("« Pas pris » envoie le même appel que sous la feuille", async () => {
        serve(demoSheet(), [treatment()], HEALTH);
        http.post.mockResolvedValue({ data: { proposal: null } });
        renderPage();

        const evening = (await screen.findAllByTestId("care-block"))[1];
        fireEvent.click(within(evening).getByTestId("care-refused"));

        await waitFor(() =>
            expect(http.post).toHaveBeenCalledWith("/treatments/doses", { doses: [{ treatment_id: 5, meal_slot: "evening" }], not_taken: true }),
        );
    });

    it("foyer sans traitement : des messages clairs, aucun bloc vide", async () => {
        serve({ ...makeSheet(), care: { morning: [], noon: [], evening: [] }, leftover_reminders: [] }, [], { appointments: [], weights: [] });
        renderPage();

        expect(await screen.findByTestId("today-care-empty")).toHaveTextContent("Aucun soin à donner aujourd'hui.");
        expect(screen.getByTestId("treatments-empty")).toHaveTextContent("Aucun traitement en cours.");
        expect(screen.getByTestId("appointments-empty")).toBeInTheDocument();
        expect(screen.queryByTestId("care-block")).toBeNull();
        expect(screen.queryByTestId("missed-care")).toBeNull();
        expect(screen.queryByTestId("health-weights")).toBeNull();
    });

    it("onglet Par animal : demande la feuille et la santé de cet animal seulement", async () => {
        const marleyOnly = (): Sheet => ({
            ...makeSheet(),
            care: { morning: [care({ treatment_id: 4, pet_id: 3, pet_name: "Marley" })], noon: [], evening: [] },
        });
        serve(demoSheet(), [treatment(), treatment({ id: 6, pet_id: 3, pet_name: "Marley", medication: "Semintra" })], HEALTH, () => ({
            sheet: marleyOnly(),
            health: { appointments: [], weights: [] },
        }));
        renderPage();

        await screen.findByTestId("missed-care");
        fireEvent.click(screen.getByTestId("health-tab-pet"));
        fireEvent.click(await screen.findByTestId("health-pet-Marley"));

        await waitFor(() => expect(screen.getByTestId("health-pet-Marley")).toHaveAttribute("aria-checked", "true"));
        await waitFor(() => expect(http.get).toHaveBeenCalledWith("/health", { params: { pet_id: 3 } }));
        await waitFor(() => expect(screen.queryByTestId("treatment-Cortivet")).toBeNull());
        expect(screen.getByTestId("treatment-Semintra")).toBeInTheDocument();
        expect(screen.getByTestId("appointments-empty")).toHaveTextContent("pour Marley");
        expect(screen.queryByTestId("missed-care")).toBeNull();
    });
});
