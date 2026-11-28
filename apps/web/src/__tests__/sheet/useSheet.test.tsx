import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { makeSheet } from "./fixtures";

const api = vi.hoisted(() => ({
    getSheet: vi.fn(),
    updateLine: vi.fn(),
    check: vi.fn(),
    uncheck: vi.fn(),
    createLine: vi.fn(),
    removeLine: vi.fn(),
    restoreLine: vi.fn(),
    reorder: vi.fn(),
    checkSlot: vi.fn(),
    updateSettings: vi.fn(),
    changes: vi.fn(),
}));

vi.mock("../../services/SheetService", () => ({
    sheetService: api,
    isNetworkError: (error: { response?: unknown }) => error?.response === undefined,
    apiErrorMessage: (
        error: { response?: { data?: { errors?: Record<string, string[]> } } },
        fallback: string,
    ) => Object.values(error?.response?.data?.errors ?? {})[0]?.[0] ?? fallback,
}));

// eslint-disable-next-line import/first
import { useSheet } from "../../hooks/useSheet";
// eslint-disable-next-line import/first
import { loadQueue, saveCachedSheet } from "../../utils/sheetStore";

const networkDown = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });
const refused = (message: string) =>
    Object.assign(new Error("422"), { response: { status: 422, data: { errors: { x: [message] } } } });

const mount = () =>
    renderHook(() => useSheet({ userName: "Alex", autoRefresh: false }));

describe("état de la feuille", () => {
    beforeEach(() => {
        localStorage.clear();
        Object.values(api).forEach((mock) => mock.mockReset());
    });

    it("charge la feuille et ses totaux", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        const { result } = mount();

        expect(result.current.status).toBe("loading");
        await waitFor(() => expect(result.current.status).toBe("ready"));
        expect(result.current.sheet?.totals).toEqual({ dur: 1180, mou: 600, all: 1780 });
        expect(result.current.offline).toBe(false);
    });

    it("une panne de réseau sans feuille connue est une erreur, jamais une liste vide", async () => {
        api.getSheet.mockRejectedValue(networkDown());
        const { result } = mount();

        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(result.current.sheet).toBeNull();
        expect(result.current.offline).toBe(true);
    });

    it("une erreur du serveur est distinguée d'une panne de réseau", async () => {
        api.getSheet.mockRejectedValue(Object.assign(new Error("500"), { response: { status: 500 } }));
        const { result } = mount();

        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(result.current.offline).toBe(false);
    });

    it("sans réseau, montre la dernière feuille connue avec sa date", async () => {
        saveCachedSheet(makeSheet());
        api.getSheet.mockRejectedValue(networkDown());
        const { result } = mount();

        await waitFor(() => expect(result.current.status).toBe("ready"));
        expect(result.current.offline).toBe(true);
        expect(result.current.shownSince).not.toBeNull();
        expect(result.current.sheet?.lines).toHaveLength(7);
    });

    it("une feuille vide est un état à part, sans erreur", async () => {
        api.getSheet.mockResolvedValue(makeSheet([]));
        const { result } = mount();

        await waitFor(() => expect(result.current.status).toBe("ready"));
        expect(result.current.sheet?.lines).toEqual([]);
    });

    it("change une quantité : les totaux suivent tout de suite, puis l'annulation remet l'ancienne valeur", async () => {
        const sheet = makeSheet();
        api.getSheet.mockResolvedValue(sheet);
        api.updateLine.mockImplementation(async (id: number, patch: object) => ({
            line: { ...sheet.lines.find((line) => line.id === id)!, ...patch },
        }));
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        act(() => result.current.updateLine(3, { quantity_per_meal: 380 }));

        expect(result.current.sheet?.totals.dur).toBe(1140);
        expect(result.current.notice?.message).toBe("Pablo : 2 × 380 g.");
        await waitFor(() => expect(api.updateLine).toHaveBeenCalledWith(3, { quantity_per_meal: 380 }));

        act(() => result.current.notice?.undo?.());

        expect(result.current.sheet?.totals.dur).toBe(1180);
        await waitFor(() => expect(api.updateLine).toHaveBeenLastCalledWith(3, { quantity_per_meal: 400 }));
    });

    it("ne dit rien et n'envoie rien si la valeur ne change pas", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        act(() => result.current.updateLine(3, { quantity_per_meal: 400, meals_per_day: 2 }));

        expect(api.updateLine).not.toHaveBeenCalled();
        expect(result.current.notice).toBeNull();
    });

    it("un refus du serveur retire le changement de l'écran et l'explique", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        api.updateLine.mockRejectedValue(refused("La quantité est trop grande."));
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        act(() => result.current.updateLine(3, { quantity_per_meal: 999999 }));

        await waitFor(() => expect(result.current.notice?.tone).toBe("error"));
        expect(result.current.notice?.message).toBe("La quantité est trop grande.");
        expect(result.current.sheet?.totals.dur).toBe(1180);
        expect(result.current.pendingCount).toBe(0);
    });

    it("sans réseau, une coche reste visible « en attente » puis part une seule fois au retour du réseau", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        api.check.mockRejectedValue(networkDown());
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        act(() => result.current.toggleCheck(2, 1));
        act(() => result.current.toggleCheck(2, 1));
        act(() => result.current.toggleCheck(2, 1));

        await waitFor(() => expect(result.current.offline).toBe(true));
        expect(result.current.sheet?.lines[1].meals[0].check?.by).toBe("Alex");
        expect(result.current.pending.has("check:2:1")).toBe(true);
        expect(loadQueue()).toHaveLength(1);

        api.check.mockReset();
        api.check.mockResolvedValue({ check: { by: "Alex", at: "2026-11-28T07:41:00+01:00" } });
        await act(async () => {
            await result.current.reload();
        });

        expect(api.check).toHaveBeenCalledTimes(1);
        expect(result.current.pendingCount).toBe(0);
        expect(result.current.offline).toBe(false);
        expect(loadQueue()).toEqual([]);
    });

    it("un geste fait sans réseau survit à la fermeture de l'application", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        api.updateLine.mockRejectedValue(networkDown());
        const first = mount();
        await waitFor(() => expect(first.result.current.status).toBe("ready"));
        act(() => first.result.current.updateLine(3, { quantity_per_meal: 380 }));
        await waitFor(() => expect(first.result.current.offline).toBe(true));
        first.unmount();

        api.updateLine.mockReset();
        api.updateLine.mockImplementation(async (id: number, patch: object) => ({
            line: { ...makeSheet().lines[2], ...patch },
        }));
        const second = mount();

        await waitFor(() => expect(second.result.current.status).toBe("ready"));
        expect(api.updateLine).toHaveBeenCalledWith(3, { quantity_per_meal: 380 });
        expect(second.result.current.pendingCount).toBe(0);
    });

    it("garde la première personne qui a coché quand deux personnes cochent le même repas", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        api.check.mockResolvedValue({ check: { by: "Camille", at: "2026-11-28T07:40:00+01:00" } });
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        act(() => result.current.toggleCheck(2, 1));

        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(result.current.sheet?.lines[1].meals[0].check?.by).toBe("Camille");
    });

    it("deux changements rapprochés sur la même ligne arrivent tous les deux au serveur", async () => {
        const sheet = makeSheet();
        api.getSheet.mockResolvedValue(sheet);
        let release: (value: unknown) => void = () => undefined;
        api.updateLine.mockImplementationOnce(
            () => new Promise((resolve) => { release = resolve; }),
        );
        api.updateLine.mockImplementation(async (id: number, patch: object) => ({
            line: { ...sheet.lines[2], quantity_per_meal: 365, ...patch },
        }));
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        act(() => result.current.updateLine(3, { quantity_per_meal: 365 }));
        act(() => result.current.updateLine(3, { note: "Séparer Pablo" }));
        await act(async () => {
            release({ line: { ...sheet.lines[2], quantity_per_meal: 365 } });
        });

        await waitFor(() => expect(result.current.pendingCount).toBe(0));
        expect(api.updateLine).toHaveBeenNthCalledWith(1, 3, { quantity_per_meal: 365 });
        expect(api.updateLine).toHaveBeenNthCalledWith(2, 3, { note: "Séparer Pablo" });
        expect(result.current.sheet?.lines[2].note).toBe("Séparer Pablo");
    });

    it("retirer une ligne se fait tout de suite et peut s'annuler", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        api.removeLine.mockResolvedValue(undefined);
        api.restoreLine.mockResolvedValue({ line: makeSheet().lines[3] });
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        await act(async () => {
            await result.current.removeLine(4);
        });
        expect(result.current.sheet?.lines).toHaveLength(6);
        expect(result.current.sheet?.totals.mou).toBe(440);
        expect(result.current.notice?.message).toBe("Lewis est retiré de la feuille.");

        await act(async () => {
            result.current.notice?.undo?.();
        });
        await waitFor(() => expect(api.restoreLine).toHaveBeenCalledWith(4));
    });

    it("ajouter une ligne sans réseau est refusé clairement, sans rien inventer à l'écran", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        api.createLine.mockRejectedValue(networkDown());
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        let created = true;
        await act(async () => {
            created = await result.current.createLine({
                label: "Nouveau", meals_per_day: 1, quantity_per_meal: 10, food_type: "dur", note: null,
            });
        });

        expect(created).toBe(false);
        expect(result.current.sheet?.lines).toHaveLength(7);
        expect(result.current.notice?.tone).toBe("error");
    });

    it("enregistre les réglages d'affichage de la personne", async () => {
        api.getSheet.mockResolvedValue(makeSheet());
        api.updateSettings.mockImplementation(async (patch: object) => ({ ...makeSheet().settings, ...patch }));
        const { result } = mount();
        await waitFor(() => expect(result.current.status).toBe("ready"));

        await act(async () => {
            await result.current.updateSettings({ group_by: "type", text_size: "xlarge" });
        });

        expect(api.updateSettings).toHaveBeenCalledWith({ group_by: "type", text_size: "xlarge" });
        expect(result.current.sheet?.settings.group_by).toBe("type");
    });
});
