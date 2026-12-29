import type { Subscription } from "@gastonapp/shared/types/subscription";
import { subscriptionText } from "@gastonapp/shared/utils/subscription";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { http } from "@/api/client";
import { storage } from "@/auth/storage";
import { sheetStore } from "@/sheet/store";
import { makeSheet, user } from "../test/fixtures";
import { loadApp } from "../test/loadApp";

loadApp();

const mockTill = { offers: jest.fn(), buy: jest.fn(), restore: jest.fn() };
let mockHasTill = true;
jest.mock("@/billing/till", () => ({
    get till() {
        return mockHasTill ? mockTill : null;
    },
}));

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");

const make = (over: Partial<Subscription> = {}): Subscription => ({
    selling: true,
    state: "ended",
    ends_on: "2027-05-31",
    will_renew: false,
    payer: null,
    mine: false,
    store: null,
    management_url: null,
    billing_id: "3f0c",
    ...over,
});
const free = make({ selling: false, state: "free", ends_on: null, billing_id: null });
const paid = make({ state: "active", ends_on: "2028-06-15", will_renew: true, payer: "Camille", mine: true, store: "app_store", management_url: "https://apps.apple.com/account/subscriptions" });
const server = { subscription: free };

const open = async (url: string, id: string) => {
    await renderRouter("./app", { initialUrl: url });
    await screen.findByTestId(id);
};
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("button", { name }));

beforeEach(async () => {
    jest.clearAllMocks();
    sheetStore.clear();
    mockHasTill = true;
    server.subscription = make();
    mockTill.offers.mockResolvedValue([{ id: "annuel", price: "39,00 €", period: { price: "par an", renewal: "chaque année" } }]);
    mockTill.buy.mockResolvedValue("bought");
    mockTill.restore.mockResolvedValue(undefined);
    await storage.set("auth_token", "jeton");
    await storage.set("auth_user", JSON.stringify(user));
    get.mockImplementation(async (url) => {
        if (url === "/auth/user") return { data: user };
        if (url === "/subscription") return { data: server.subscription };
        if (url === "/feeding/sheet") return { data: makeSheet() };
        if (url === "/feeding/foods") return { data: { foods: [] } };
        return { data: { members: [] } };
    });
    post.mockImplementation(async () => {
        server.subscription = paid;
        return { data: paid };
    });
});

describe("dans Plus", () => {
    it("ne parle pas d'abonnement tant que rien n'est vendu", async () => {
        server.subscription = free;
        await open("/foyer", "household-screen");
        await waitFor(() => expect(get).toHaveBeenCalledWith("/subscription"));
        expect(screen.queryByRole("button", { name: /Abonnement/ })).toBeNull();
    });

    it("dit où en est le foyer et ouvre la page", async () => {
        await open("/foyer", "household-screen");
        await press("Abonnement : essai terminé");
        expect(await screen.findByTestId("subscription-screen")).toBeTruthy();
    });

    it("prévient que supprimer le compte n'arrête pas l'abonnement", async () => {
        server.subscription = paid;
        await open("/foyer", "household-screen");
        await screen.findByRole("button", { name: "Abonnement : actif" });
        await press("Supprimer mon compte");
        expect(await screen.findByText(/n'arrête pas votre abonnement/)).toBeTruthy();
    });
});

describe("la page Abonnement", () => {
    it("annonce le prix, la durée, le renouvellement et l'arrêt avant l'achat", async () => {
        await open("/abonnement", "subscription-screen");
        expect(await screen.findByRole("button", { name: "S'abonner, 39,00 € par an" })).toBeTruthy();
        expect(screen.getByText(/39,00 € sont prélevés dès aujourd'hui sur votre compte Apple, puis chaque année/)).toBeTruthy();
        expect(screen.getByText(/se renouvelle tout seul/)).toBeTruthy();
        expect(screen.getByText(/toujours lire la feuille, cocher les repas/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Restaurer un achat" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Conditions d'utilisation" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Confidentialité" })).toBeTruthy();
    });

    it("achète, fait vérifier par le serveur, puis ne propose plus rien à payer", async () => {
        await open("/abonnement", "subscription-screen");
        await press(/^S'abonner/);
        expect(await screen.findByText(/actif pour tout le foyer/)).toBeTruthy();
        expect(mockTill.buy).toHaveBeenCalledWith("3f0c", "annuel");
        expect(post).toHaveBeenCalledWith("/subscription/refresh");
        expect(screen.getByText(/Il se renouvelle le 15 juin 2028/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Gérer ou arrêter l'abonnement" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: /^S'abonner/ })).toBeNull();
    });

    it("ne dit rien si la personne renonce", async () => {
        mockTill.buy.mockResolvedValue("cancelled");
        await open("/abonnement", "subscription-screen");
        await press(/^S'abonner/);
        await waitFor(() => expect(mockTill.buy).toHaveBeenCalled());
        await waitFor(() => expect(screen.getByRole("button", { name: /^S'abonner/ })).toBeEnabled());
        expect(post).not.toHaveBeenCalled();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("dit qu'un paiement attend une validation", async () => {
        mockTill.buy.mockResolvedValue("pending");
        await open("/abonnement", "subscription-screen");
        await press(/^S'abonner/);
        expect(await screen.findByText(/attend une validation/)).toBeTruthy();
    });

    it("ne fait pas payer deux fois si le serveur ne répond pas après l'achat", async () => {
        post.mockRejectedValue(Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" }));
        await open("/abonnement", "subscription-screen");
        await press(/^S'abonner/);
        expect(await screen.findByText(/Ne payez pas une seconde fois/)).toBeTruthy();
    });

    it("dit quand il n'y a rien à restaurer", async () => {
        post.mockResolvedValue({ data: make() });
        await open("/abonnement", "subscription-screen");
        await press("Restaurer un achat");
        expect(await screen.findByText(/Aucun abonnement en cours/)).toBeTruthy();
        expect(mockTill.restore).toHaveBeenCalledWith("3f0c");
    });

    it("ne propose pas d'acheter sans caisse, ni si quelqu'un du foyer paie déjà", async () => {
        mockHasTill = false;
        await open("/abonnement", "subscription-screen");
        expect(await screen.findByText(/n'est pas disponible pour l'instant/)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Restaurer un achat" })).toBeNull();
    });

    it("dit qui paie quand c'est une autre personne du foyer", async () => {
        server.subscription = { ...paid, mine: false, management_url: null };
        await open("/abonnement", "subscription-screen");
        expect(await screen.findByText(/L'abonnement de Camille couvre tout le foyer/)).toBeTruthy();
        expect(mockTill.offers).not.toHaveBeenCalled();
        expect(screen.queryByRole("button", { name: /arrêter/ })).toBeNull();
    });
});

it("dit chaque état en une phrase", () => {
    expect(subscriptionText(make({ state: "trial" }))).toBe("Vous essayez Gaston gratuitement jusqu'au 31 mai 2027. Rien ne sera prélevé à la fin de l'essai.");
    expect(subscriptionText(make({ state: "offered" }))).toContain("offert à votre foyer jusqu'au 31 mai 2027");
    expect(subscriptionText({ ...paid, will_renew: false })).toContain("Il s'arrête le 15 juin 2028");
    expect(subscriptionText({ ...paid, ends_on: null })).toBe("Votre abonnement couvre tout le foyer.");
});
