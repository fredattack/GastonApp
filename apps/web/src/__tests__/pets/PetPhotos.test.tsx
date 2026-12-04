import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import PetGalleryTab from "../../components/Pets/PetGalleryTab";
import PetProfilePhoto from "../../components/Pets/PetProfilePhoto";
import PetAvatar from "../../components/Pets/PetAvatar";
import { fittedSize, shrinkPhoto } from "../../utils/shrinkPhoto";
import { photoErrorMessage, photoSrc } from "../../services/PetPhotoService";

const api = vi.hoisted(() => ({
    list: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
    chooseProfile: vi.fn(),
    removeProfile: vi.fn(),
}));

vi.mock("../../services/PetPhotoService", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../services/PetPhotoService")>()),
    petPhotoService: api,
}));

const toasts = vi.hoisted(() => [] as { message: string }[]);
vi.mock("../../providers/ToastProvider", () => ({
    useToast: () => ({ addToast: (toast: { message: string }) => toasts.push(toast) }),
}));

const photo = (id: string) => ({
    id,
    url: `/api/v1-0-0/pet-photos/7/${id}/full?signature=a`,
    thumbUrl: `/api/v1-0-0/pet-photos/7/${id}/thumb?signature=a`,
    width: 1600,
    height: 1200,
    addedAt: "2026-12-04T10:00:00+01:00",
});

const pepper = (extra: Partial<Pet> = {}): Pet =>
    ({
        id: "7",
        name: "Pepper",
        species: "cat",
        breed: "",
        birthDate: "",
        created_at: "",
        isActive: true,
        order: 0,
        ownerId: "1",
        pivot: [],
        photo: null,
        photosCount: 0,
        ...extra,
    }) as Pet;

const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });

beforeEach(() => {
    Object.values(api).forEach((mock) => mock.mockReset());
    toasts.length = 0;
});

describe("envoi depuis le téléphone", () => {
    it("ramène la photo à 1600 px au plus sans jamais l'agrandir", () => {
        expect(fittedSize(4032, 3024)).toEqual({ width: 1600, height: 1200 });
        expect(fittedSize(3024, 4032)).toEqual({ width: 1200, height: 1600 });
        expect(fittedSize(800, 600)).toEqual({ width: 800, height: 600 });
    });

    it("envoie la photo telle quelle quand le navigateur ne sait pas la réduire", async () => {
        const original = file("chat.jpg");
        expect(await shrinkPhoto(original)).toBe(original);
    });

    it("lit les adresses des photos depuis l'origine de l'API", () => {
        expect(photoSrc("/api/v1-0-0/pet-photos/7/a/full?signature=b")).toBe(
            `${window.location.origin}/api/v1-0-0/pet-photos/7/a/full?signature=b`,
        );
        expect(photoSrc(null)).toBeUndefined();
    });

    it("dit pourquoi une photo n'est pas partie", () => {
        expect(photoErrorMessage({ response: { status: 422, data: { errors: { photo: ["Cette photo pèse plus de 10 Mo."] } } } })).toBe(
            "Cette photo pèse plus de 10 Mo.",
        );
        expect(photoErrorMessage({ response: { status: 413 } })).toBe("Cette photo pèse plus de 10 Mo.");
        expect(photoErrorMessage({})).toMatch(/pas de réseau/);
        expect(photoErrorMessage({ response: { status: 500, data: { message: "Server Error" } } })).toBe(
            "La photo n'a pas pu être enregistrée. Réessayez dans un instant.",
        );
    });
});

describe("avatar", () => {
    it("montre l'icône de l'espèce sans photo, et quand la photo ne charge pas", () => {
        const { rerender } = render(<PetAvatar name="Pepper" species="cat" testId="a" />);
        expect(screen.getByTestId("a")).toHaveAttribute("data-photo", "non");

        rerender(<PetAvatar name="Pepper" species="cat" src="/p.jpg" testId="a" />);
        expect(screen.getByTestId("a")).toHaveAttribute("data-photo", "oui");
        fireEvent.error(screen.getByTestId("a"));
        expect(screen.getByTestId("a")).toHaveAttribute("data-photo", "non");
    });
});

describe("photo de profil", () => {
    it("ajoute une photo de profil depuis le téléphone", async () => {
        const changed = pepper({ photo: photo("p1"), photosCount: 1 });
        api.add.mockResolvedValue({ data: photo("p1"), pet: changed });
        const onPetChanged = vi.fn();
        render(<PetProfilePhoto pet={pepper()} onPetChanged={onPetChanged} onOpenGallery={vi.fn()} />);

        expect(screen.getByTestId("pet-profile-change")).toHaveTextContent("Ajouter une photo");
        expect(screen.queryByTestId("pet-profile-remove")).toBeNull();
        fireEvent.change(screen.getByTestId("pet-profile-input"), { target: { files: [file("profil.jpg")] } });

        await waitFor(() => expect(onPetChanged).toHaveBeenCalledWith(changed));
        expect(api.add).toHaveBeenCalledWith("7", expect.any(File), true);
        expect(toasts[0].message).toBe("Photo de Pepper enregistrée.");
    });

    it("propose de changer, de choisir dans la galerie ou de retirer quand une photo existe", async () => {
        api.removeProfile.mockResolvedValue(pepper({ photosCount: 1 }));
        const onPetChanged = vi.fn();
        const onOpenGallery = vi.fn();
        render(<PetProfilePhoto pet={pepper({ photo: photo("p1"), photosCount: 1 })} onPetChanged={onPetChanged} onOpenGallery={onOpenGallery} />);

        expect(screen.getByTestId("pet-profile-change")).toHaveTextContent("Changer la photo");
        fireEvent.click(screen.getByTestId("pet-profile-from-gallery"));
        expect(onOpenGallery).toHaveBeenCalled();

        fireEvent.click(screen.getByTestId("pet-profile-remove"));
        await waitFor(() => expect(onPetChanged).toHaveBeenCalled());
        expect(toasts[0].message).toBe("Photo retirée du profil. Elle reste dans la galerie.");
    });

    it("dit pourquoi une photo trop lourde est refusée", async () => {
        api.add.mockRejectedValue({ response: { status: 422, data: { errors: { photo: ["Cette photo pèse plus de 10 Mo."] } } } });
        render(<PetProfilePhoto pet={pepper()} onPetChanged={vi.fn()} onOpenGallery={vi.fn()} />);

        fireEvent.change(screen.getByTestId("pet-profile-input"), { target: { files: [file("lourde.jpg")] } });

        expect(await screen.findByTestId("pet-profile-error")).toHaveTextContent("Cette photo pèse plus de 10 Mo.");
    });
});

describe("galerie", () => {
    it("dit qu'il n'y a pas encore de photo", async () => {
        api.list.mockResolvedValue({ data: [], profilePhotoId: null });
        render(<PetGalleryTab pet={pepper()} onPetChanged={vi.fn()} />);

        expect(await screen.findByText(/Ajoutez des photos de Pepper depuis le téléphone/)).toBeInTheDocument();
    });

    it("envoie plusieurs photos l'une après l'autre et dit celle qui a échoué", async () => {
        api.list.mockResolvedValue({ data: [], profilePhotoId: null });
        let running = 0;
        let most = 0;
        api.add.mockImplementation(async (_id: string, sent: File) => {
            running += 1;
            most = Math.max(most, running);
            await new Promise((resolve) => {
                setTimeout(resolve, 5);
            });
            running -= 1;
            if (sent.name === "floue.jpg") {
                throw Object.assign(new Error("refusée"), {
                    response: { status: 422, data: { errors: { photo: ["Envoyez une photo JPEG, PNG ou WebP."] } } },
                });
            }
            return { data: photo(sent.name), pet: pepper() };
        });
        render(<PetGalleryTab pet={pepper()} onPetChanged={vi.fn()} />);
        await screen.findByText(/Aucune photo/);

        fireEvent.change(screen.getByTestId("pet-gallery-input"), {
            target: { files: [file("a.jpg"), file("floue.jpg"), file("b.jpg")] },
        });

        await waitFor(() => expect(screen.getAllByTestId("pet-gallery-photo")).toHaveLength(2));
        expect(most).toBe(1);
        expect(screen.getByRole("alert")).toHaveTextContent("floue.jpg : Envoyez une photo JPEG, PNG ou WebP.");
        expect(screen.getByTestId("pet-gallery-count")).toHaveTextContent("2 photos");
        expect(toasts.at(-1)?.message).toBe("2 photos ajoutées.");
    });

    it("montre une photo en grand, passe à la suivante et en fait la photo de profil", async () => {
        api.list.mockResolvedValue({ data: [photo("p1"), photo("p2")], profilePhotoId: "p1" });
        api.chooseProfile.mockResolvedValue(pepper({ photo: photo("p2"), photosCount: 2 }));
        const onPetChanged = vi.fn();
        render(<PetGalleryTab pet={pepper({ photo: photo("p1"), photosCount: 2 })} onPetChanged={onPetChanged} />);

        const thumbs = await screen.findAllByTestId("pet-gallery-photo");
        expect(within(thumbs[0].parentElement as HTMLElement).getByTestId("pet-gallery-profile-badge")).toBeInTheDocument();

        fireEvent.click(thumbs[0]);
        const viewer = screen.getByTestId("pet-photo-viewer");
        expect(within(viewer).getByTestId("pet-photo-position")).toHaveTextContent("1 / 2");
        expect(within(viewer).getByTestId("pet-photo-is-profile")).toBeInTheDocument();

        fireEvent.click(within(viewer).getByTestId("pet-photo-next"));
        expect(within(viewer).getByTestId("pet-photo-position")).toHaveTextContent("2 / 2");
        expect(within(viewer).getByTestId("pet-photo-large").getAttribute("src")).toContain("/p2/full");

        fireEvent.click(within(viewer).getByTestId("pet-photo-make-profile"));
        await waitFor(() => expect(api.chooseProfile).toHaveBeenCalledWith("7", "p2"));
        expect(await within(viewer).findByTestId("pet-photo-is-profile")).toBeInTheDocument();
        expect(onPetChanged).toHaveBeenCalled();

        fireEvent.keyDown(document, { key: "Escape" });
        expect(screen.queryByTestId("pet-photo-viewer")).toBeNull();
    });

    it("demande confirmation avant de supprimer une photo", async () => {
        api.list.mockResolvedValue({ data: [photo("p1"), photo("p2")], profilePhotoId: null });
        api.remove.mockResolvedValue(pepper({ photosCount: 1 }));
        render(<PetGalleryTab pet={pepper({ photosCount: 2 })} onPetChanged={vi.fn()} />);

        fireEvent.click((await screen.findAllByTestId("pet-gallery-photo"))[0]);
        fireEvent.click(screen.getByTestId("pet-photo-delete"));
        expect(api.remove).not.toHaveBeenCalled();
        expect(screen.getByTestId("pet-photo-confirm")).toHaveTextContent("Supprimer cette photo ?");

        fireEvent.click(screen.getByTestId("pet-photo-delete-confirm"));

        await waitFor(() => expect(api.remove).toHaveBeenCalledWith("7", "p1"));
        await waitFor(() => expect(screen.getAllByTestId("pet-gallery-photo")).toHaveLength(1));
        expect(screen.getByTestId("pet-photo-position")).toHaveTextContent("1 / 1");
        expect(toasts.at(-1)?.message).toBe("Photo supprimée.");
    });
});
