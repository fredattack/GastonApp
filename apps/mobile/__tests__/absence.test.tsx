import type { SitterLink } from "@gastonapp/shared/api/sitter";
import { formatLongDate } from "@gastonapp/shared/utils/sheet";
import { screen, waitFor } from "@testing-library/react-native";
import { Share } from "react-native";
import { http } from "@/api/client";
import { dateToTyped } from "@/ui/dateText";
import { open, press, signIn, type } from "../test/app";
import { today, user } from "../test/fixtures";

const get = jest.spyOn(http, "get");
const post = jest.spyOn(http, "post");
const patch = jest.spyOn(http, "patch");
const remove = jest.spyOn(http, "delete");
const share = jest.spyOn(Share, "share");

const link: SitterLink = { id: 3, label: "La voisine", until: today, instructions: null, url: "https://gaston.pet/remplacant/jeton" };
let links: SitterLink[] = [];

beforeEach(async () => {
    jest.clearAllMocks();
    await signIn();
    links = [link];
    share.mockResolvedValue({ action: "sharedAction", activityType: undefined });
    get.mockImplementation(async (url) => {
        if (url === "/auth/user") return { data: user };
        if (url === "/family/sitter-links") return { data: { links } };
        return { data: { members: [], data: [] } };
    });
    post.mockResolvedValue({ data: link });
});

it("s'ouvre depuis Plus", async () => {
    await open("/foyer", "household-screen");
    await press("button", "En votre absence");
    expect(await screen.findByTestId("absence-screen")).toBeTruthy();
});

it("prépare un lien, puis l'envoie", async () => {
    links = [];
    await open("/absence", "absence-screen");
    await press("button", "Créer le lien");
    expect(await screen.findByText(/^Indiquez pour qui/)).toBeTruthy();
    await type("Pour qui ?", "La voisine");
    await type("Jour de votre retour", "12/1");
    await press("button", "Créer le lien");
    expect(await screen.findByText("Cette date n'est pas complète.")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
    await type("Jour de votre retour", dateToTyped(today));
    await press("button", "Créer le lien");
    expect(await screen.findByTestId("sitter-link")).toHaveTextContent(link.url);
    expect(post).toHaveBeenCalledWith("/family/sitter-links", { label: "La voisine", until: today, instructions: null });
    expect(screen.getByText(`Le lien marche jusqu'au ${formatLongDate(today)} au soir.`)).toBeTruthy();
    await press("button", "Envoyer le lien");
    await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining(link.url) })));
});

it("change les consignes sans changer le lien", async () => {
    patch.mockResolvedValue({ data: { ...link, instructions: "Clé sous le pot" } });
    await open("/absence", "absence-screen");
    await press("button", "Modifier");
    await type("Consignes (facultatif)", "Clé sous le pot");
    await press("button", "Enregistrer");
    expect(await screen.findByText("Clé sous le pot")).toBeTruthy();
    expect(patch).toHaveBeenCalledWith("/family/sitter-links/3", { label: "La voisine", until: today, instructions: "Clé sous le pot" });
});

it("coupe un lien, et dit quand la coupure a échoué", async () => {
    remove.mockRejectedValueOnce({ response: { data: {} } }).mockResolvedValueOnce({ data: { revoked: true } });
    await open("/absence", "absence-screen");
    await press("button", "Couper ce lien");
    expect(await screen.findByText(/Il s'ouvre encore/)).toBeTruthy();
    await press("button", "Couper ce lien");
    expect(await screen.findByText(/n'ouvre plus la feuille/)).toBeTruthy();
    expect(screen.queryByTestId("sitter-link")).toBeNull();
    expect(remove).toHaveBeenCalledWith("/family/sitter-links/3");
});
