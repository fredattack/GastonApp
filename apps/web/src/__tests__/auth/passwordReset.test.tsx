import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ForgotPasswordPage from "../../pages/Auth/ForgotPasswordPage";
import ResetPasswordPage from "../../pages/Auth/ResetPasswordPage";

const http = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("../../providers/apiClientProvider/axiosClient", () => ({ default: http }));

const open = (page: JSX.Element, url = "/") =>
    render(<MemoryRouter initialEntries={[url]}>{page}</MemoryRouter>);

describe("mot de passe oublié", () => {
    beforeEach(() => {
        http.post.mockReset();
    });

    it("demande le lien et affiche la réponse", async () => {
        http.post.mockResolvedValue({ data: { message: "Un e-mail vient de partir." } });
        open(<ForgotPasswordPage />);

        fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: " jean@example.com " } });
        fireEvent.click(screen.getByText("Recevoir le lien"));

        expect((await screen.findByTestId("forgot-sent")).textContent).toBe("Un e-mail vient de partir.");
        expect(http.post).toHaveBeenCalledWith("/auth/forgot-password", { email: "jean@example.com" });
    });

    it("envoie le jeton et l'adresse du lien avec le nouveau mot de passe", async () => {
        http.post.mockResolvedValue({ data: { message: "Votre mot de passe est changé." } });
        open(<ResetPasswordPage />, "/nouveau-mot-de-passe?token=abc&email=jean%40example.com");

        fireEvent.change(screen.getByLabelText(/Nouveau mot de passe/), { target: { value: "nouveau-mdp" } });
        fireEvent.click(screen.getByText("Changer le mot de passe"));

        await screen.findByTestId("reset-done");
        expect(http.post).toHaveBeenCalledWith("/auth/reset-password", {
            token: "abc",
            email: "jean@example.com",
            password: "nouveau-mdp",
            password_confirmation: "nouveau-mdp",
        });
    });

    it("dit qu'un lien n'est plus valable, et n'appelle pas l'API pour un mot de passe trop court", async () => {
        http.post.mockRejectedValue({ response: { data: { errors: { token: ["Ce lien n'est plus valable."] } } } });
        open(<ResetPasswordPage />, "/nouveau-mot-de-passe?token=vieux&email=jean%40example.com");

        const field = screen.getByLabelText(/Nouveau mot de passe/);
        fireEvent.change(field, { target: { value: "court" } });
        fireEvent.click(screen.getByText("Changer le mot de passe"));
        expect(http.post).not.toHaveBeenCalled();

        fireEvent.change(field, { target: { value: "nouveau-mdp" } });
        fireEvent.click(screen.getByText("Changer le mot de passe"));
        expect(await screen.findByText("Ce lien n'est plus valable.")).toBeTruthy();
    });
});
