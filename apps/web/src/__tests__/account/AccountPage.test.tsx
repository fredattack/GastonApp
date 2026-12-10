import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AccountPage from "../../pages/Account/AccountPage";

vi.mock("../../contexts/AuthContext", () => ({
    useAuthContext: () => ({
        user: { name: "Camille", email: "camille@demo.gaston.test", created_at: "2026-11-28 10:00", family_role: "member" },
        logout: vi.fn(),
    }),
}));

describe("page Mon compte", () => {
    it("reprend l'identité et les liens légaux de l'ancienne page Mon profil", () => {
        render(
            <MemoryRouter>
                <AccountPage />
            </MemoryRouter>,
        );
        expect(screen.getByTestId("account-name")).toHaveTextContent("Camille");
        expect(screen.getByTestId("account-email")).toHaveTextContent("camille@demo.gaston.test");
        expect(screen.getByTestId("account-since")).toHaveTextContent("2026");
        expect(screen.getByTestId("account-cgu-link")).toHaveAttribute("href", "/cgu");
        expect(screen.getByTestId("account-privacy-link")).toHaveAttribute("href", "/privacy");
    });
});
