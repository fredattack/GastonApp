import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SubscriptionCard from "../../pages/Household/SubscriptionCard";
import { subscriptionService } from "../../services/HouseholdService";

vi.mock("../../services/HouseholdService", () => ({ subscriptionService: { get: vi.fn() } }));
const get = vi.mocked(subscriptionService.get);
const base = { selling: true, state: "ended" as const, ends_on: "2027-05-31", will_renew: false, payer: null, mine: false, store: null, management_url: null, billing_id: "3f0c" };

describe("SubscriptionCard", () => {
    beforeEach(() => vi.clearAllMocks());

    it("n'existe pas tant que rien n'est vendu", async () => {
        get.mockResolvedValue({ ...base, selling: false, state: "free" });
        const { container } = render(<SubscriptionCard />);
        await waitFor(() => expect(get).toHaveBeenCalled());
        expect(container.innerHTML).toBe("");
    });

    it("dit où prendre l'abonnement quand l'essai est fini", async () => {
        get.mockResolvedValue(base);
        render(<SubscriptionCard />);
        expect(await screen.findByText("L'essai de votre foyer est terminé.")).toBeTruthy();
        expect(screen.getByText(/dans l'application Gaston/)).toBeTruthy();
    });

    it("laisse la personne qui paie gérer son abonnement", async () => {
        get.mockResolvedValue({ ...base, state: "active", ends_on: "2028-06-15", will_renew: true, mine: true, payer: "Camille", management_url: "https://apps.apple.com/account/subscriptions" });
        render(<SubscriptionCard />);
        expect((await screen.findByRole("link", { name: /Gérer/ })).getAttribute("href")).toBe("https://apps.apple.com/account/subscriptions");
    });
});
