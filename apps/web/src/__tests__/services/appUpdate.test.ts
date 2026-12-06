import { afterEach, describe, expect, it, vi } from "vitest";

import {
    isUpdatePending,
    isUserEditing,
    onUpdatePendingChange,
    UPDATE_CHECK_INTERVAL_MS,
    watchForUpdates,
} from "@/services/appUpdate";

function fakeServiceWorker(controlled: boolean) {
    const target = new EventTarget();
    return Object.assign(target, {
        controller: controlled ? ({} as ServiceWorker) : null,
    }) as unknown as ServiceWorkerContainer;
}

function setup(controlled = true) {
    const serviceWorker = fakeServiceWorker(controlled);
    const reload = vi.fn();
    const update = vi.fn().mockResolvedValue(undefined);
    let intervalHandler: (() => void) | undefined;
    let intervalMs: number | undefined;
    watchForUpdates(
        {
            serviceWorker,
            doc: document,
            reload,
            setInterval: (handler, ms) => {
                intervalHandler = handler;
                intervalMs = ms;
                return 0;
            },
        },
        { update },
    );
    const newVersionTakesControl = () => serviceWorker.dispatchEvent(new Event("controllerchange"));
    return { reload, update, newVersionTakesControl, tick: () => intervalHandler?.(), intervalMs };
}

afterEach(() => {
    document.body.innerHTML = "";
});

describe("isUserEditing", () => {
    it("ne voit aucune saisie sur une page au repos", () => {
        document.body.innerHTML = "<button>Ok</button>";
        expect(isUserEditing()).toBe(false);
    });

    it("voit une saisie quand un champ rempli a le focus", () => {
        document.body.innerHTML = '<input type="text" />';
        const input = document.querySelector("input")!;
        input.value = "Luna";
        input.focus();
        expect(isUserEditing()).toBe(true);
    });

    it("ne compte pas un champ vide qui a le focus", () => {
        document.body.innerHTML = '<input type="email" />';
        document.querySelector("input")!.focus();
        expect(isUserEditing()).toBe(false);
    });

    it("ne compte pas une case à cocher qui a le focus", () => {
        document.body.innerHTML = '<input type="checkbox" value="on" />';
        document.querySelector("input")!.focus();
        expect(isUserEditing()).toBe(false);
    });

    it("voit une saisie dans une zone de texte remplie", () => {
        document.body.innerHTML = "<textarea></textarea>";
        const area = document.querySelector("textarea")!;
        area.value = "Note";
        area.focus();
        expect(isUserEditing()).toBe(true);
    });

    it("voit une saisie quand une fenêtre de dialogue est ouverte", () => {
        document.body.innerHTML = '<div role="dialog"><p>Changer la quantité</p></div>';
        expect(isUserEditing()).toBe(true);
    });
});

describe("watchForUpdates", () => {
    it("recharge la page sans geste quand une nouvelle version prend la main", () => {
        const { reload, newVersionTakesControl } = setup(true);
        newVersionTakesControl();
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it("ne recharge pas à la première installation du service worker", () => {
        const { reload, newVersionTakesControl } = setup(false);
        newVersionTakesControl();
        expect(reload).not.toHaveBeenCalled();
    });

    it("ne recharge qu'une fois même si le contrôleur change deux fois", () => {
        const { reload, newVersionTakesControl } = setup(true);
        newVersionTakesControl();
        newVersionTakesControl();
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it("affiche le bandeau au lieu de recharger pendant une saisie", () => {
        const listener = vi.fn();
        const unsubscribe = onUpdatePendingChange(listener);
        document.body.innerHTML = '<div role="dialog"></div>';
        const { reload, newVersionTakesControl } = setup(true);
        newVersionTakesControl();
        expect(reload).not.toHaveBeenCalled();
        expect(isUpdatePending()).toBe(true);
        expect(listener).toHaveBeenCalledWith(true);
        unsubscribe();
    });

    it("cherche une nouvelle version à intervalle régulier et au retour sur l'application", () => {
        const { update, tick, intervalMs } = setup(true);
        expect(intervalMs).toBe(UPDATE_CHECK_INTERVAL_MS);
        tick();
        expect(update).toHaveBeenCalledTimes(1);

        Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
        expect(update).toHaveBeenCalledTimes(2);
    });
});
