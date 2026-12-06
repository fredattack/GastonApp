export const UPDATE_CHECK_INTERVAL_MS = 60_000;

type Listener = (pending: boolean) => void;

let updatePending = false;
const listeners = new Set<Listener>();

export function isUpdatePending(): boolean {
    return updatePending;
}

export function onUpdatePendingChange(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function setUpdatePending(pending: boolean): void {
    updatePending = pending;
    listeners.forEach((listener) => listener(pending));
}

const NON_TEXT_INPUTS = new Set(["button", "checkbox", "radio", "submit", "reset", "range", "color", "file", "image", "hidden"]);

export function isUserEditing(doc: Document = document): boolean {
    if (doc.querySelector('dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]')) {
        return true;
    }

    const active = doc.activeElement as HTMLElement | null;
    if (!active) {
        return false;
    }
    if (active.isContentEditable) {
        return (active.textContent ?? "").trim() !== "";
    }
    if (active instanceof HTMLTextAreaElement) {
        return active.value !== "";
    }
    if (active instanceof HTMLInputElement) {
        return !NON_TEXT_INPUTS.has(active.type) && active.value !== "";
    }

    return false;
}

type UpdateEnvironment = {
    serviceWorker: ServiceWorkerContainer;
    doc: Document;
    reload: () => void;
    setInterval: (handler: () => void, ms: number) => unknown;
};

export function watchForUpdates(env: UpdateEnvironment, registration: Pick<ServiceWorkerRegistration, "update">): void {
    let controlled = !!env.serviceWorker.controller;
    let reloading = false;

    env.serviceWorker.addEventListener("controllerchange", () => {
        if (!controlled) {
            controlled = true;
            return;
        }
        if (reloading) {
            return;
        }
        if (isUserEditing(env.doc)) {
            setUpdatePending(true);
            return;
        }
        reloading = true;
        env.reload();
    });

    const checkForUpdate = () => {
        registration.update().catch(() => undefined);
    };

    env.doc.addEventListener("visibilitychange", () => {
        if (env.doc.visibilityState === "visible") {
            checkForUpdate();
        }
    });
    env.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
}

export function reloadForUpdate(): void {
    setUpdatePending(false);
    window.location.reload();
}

export function registerAppUpdates(): void {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
        return;
    }

    const register = () => {
        navigator.serviceWorker
            .register("/sw.js", { scope: "/", updateViaCache: "none" })
            .then((registration) =>
                watchForUpdates(
                    {
                        serviceWorker: navigator.serviceWorker,
                        doc: document,
                        reload: () => window.location.reload(),
                        setInterval: (handler, ms) => window.setInterval(handler, ms),
                    },
                    registration,
                ),
            )
            .catch(() => undefined);
    };

    if (document.readyState === "complete") {
        register();
    } else {
        window.addEventListener("load", register, { once: true });
    }
}
