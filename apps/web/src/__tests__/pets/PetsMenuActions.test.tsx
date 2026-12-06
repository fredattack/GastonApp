import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Pets from "../../pages/content/Pet/Pets";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../../contexts/PetsContext", () => ({
    usePets: () => ({
        pets: [{ id: 3, name: "Luna", species: "cat", isActive: true, order: 1 }],
        isLoading: false,
        refreshPets: vi.fn(),
    }),
}));
vi.mock("../../providers/ToastProvider", () => ({
    useToast: () => ({ addToast: vi.fn() }),
}));
vi.mock("../../services", () => ({ modelService: { delete: vi.fn() } }));

const Where = () => {
    const location = useLocation();
    return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
};

const openMenu = () => {
    render(
        <MemoryRouter initialEntries={["/content/pets"]}>
            <Routes>
                <Route path="/content/pets" element={<Pets />} />
                <Route path="/content/pets/:id" element={<Where />} />
            </Routes>
        </MemoryRouter>,
    );
    fireEvent.click(within(screen.getByTestId("pet-card-Luna")).getByLabelText("Actions"));
};

describe("menu d'un animal dans la liste", () => {
    beforeEach(() => openMenu());

    it("« Ajouter un traitement » ouvre la fiche sur l'onglet Soins, éditeur ouvert", () => {
        fireEvent.click(screen.getByTestId("pet-action-add-treatment"));
        expect(screen.getByTestId("where")).toHaveTextContent("/content/pets/3?onglet=soins&ajout=traitement");
    });

    it("« Ajouter un menu » ouvre la fiche sur l'onglet Nourriture", () => {
        fireEvent.click(screen.getByTestId("pet-action-add-menu"));
        expect(screen.getByTestId("where")).toHaveTextContent("/content/pets/3?onglet=alimentation");
    });

    it("« Ajouter un rendez-vous » n'est plus proposé", () => {
        expect(screen.getByText("pets.add_treatment")).toBeInTheDocument();
        expect(screen.queryByText("pets.add_rendezvous")).toBeNull();
    });
});
