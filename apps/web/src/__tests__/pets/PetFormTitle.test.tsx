import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ThePetFormPage from "../../pages/content/Pet/ThePetFormPage";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));
const household = vi.hoisted(() => ({
    pets: [{ id: 3, name: "Luna", species: "cat", isActive: true, order: 1 }],
    isLoading: false,
    refreshPets: () => undefined,
}));
vi.mock("../../contexts/PetsContext", () => ({ usePets: () => household }));
vi.mock("../../providers/ToastProvider", () => ({
    useToast: () => ({ addToast: vi.fn() }),
}));

const openAt = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/content/pets/create" element={<ThePetFormPage />} />
                <Route path="/content/pets/:id" element={<ThePetFormPage />} />
            </Routes>
        </MemoryRouter>,
    );

describe("titre de la fiche d'un animal", () => {
    it("porte le nom de l'animal", () => {
        openAt("/content/pets/3");
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Luna");
    });

    it("reste « Modifier un animal » tant que l'animal n'est pas connu", () => {
        openAt("/content/pets/99");
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("pets.edit_title");
    });

    it("dit « nouvel animal » à la création", () => {
        openAt("/content/pets/create");
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("pets.create_title");
    });
});
