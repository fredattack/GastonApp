import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    apiErrorMessage,
    isNetworkError,
    sheetService,
} from "../services/SheetService";
import type {
    LineDraft,
    MealSlot,
    Sheet,
    SheetLine,
    SheetSettings,
} from "../types/sheet";
import { computeTotals, formatRation } from "../utils/sheet";
import {
    applyPending,
    enqueue,
    loadCachedSheet,
    loadQueue,
    PendingAction,
    pendingKeys,
    saveCachedSheet,
    saveQueue,
} from "../utils/sheetStore";

export type SheetStatus = "loading" | "ready" | "error";

export interface SheetNotice {
    id: number;
    message: string;
    tone: "info" | "error";
    undo?: () => void;
}

const REFRESH_MS = 15_000;
const NO_NETWORK = "Pas de réseau : ce changement attendra le retour du réseau.";

const withTotals = (sheet: Sheet, lines: SheetLine[]): Sheet => ({
    ...sheet,
    lines,
    totals: computeTotals(lines),
});

interface Options {
    /** Prénom affiché sur les coches faites depuis cet appareil. */
    userName: string;
    /** Jour consulté (AAAA-MM-JJ). Vide : aujourd'hui. */
    date?: string;
    /** Rafraîchissement automatique (désactivé dans les tests). */
    autoRefresh?: boolean;
}

export const useSheet = ({ userName, date, autoRefresh = true }: Options) => {
    const [server, setServer] = useState<Sheet | null>(null);
    const [queue, setQueue] = useState<PendingAction[]>(() => loadQueue());
    const [status, setStatus] = useState<SheetStatus>("loading");
    const [offline, setOffline] = useState(false);
    const [shownSince, setShownSince] = useState<string | null>(null);
    const [notice, setNotice] = useState<SheetNotice | null>(null);

    const serverRef = useRef<Sheet | null>(null);
    const queueRef = useRef<PendingAction[]>(queue);
    const flushing = useRef(false);
    const inFlight = useRef<PendingAction | null>(null);
    const noticeId = useRef(0);

    const commitServer = useCallback((next: Sheet | null) => {
        serverRef.current = next;
        setServer(next);
    }, []);

    const commitQueue = useCallback((next: PendingAction[]) => {
        queueRef.current = next;
        saveQueue(next);
        setQueue(next);
    }, []);

    const say = useCallback(
        (message: string, tone: "info" | "error" = "info", undo?: () => void) => {
            noticeId.current += 1;
            setNotice({ id: noticeId.current, message, tone, undo });
        },
        [],
    );

    const dismissNotice = useCallback(() => setNotice(null), []);

    /** Envoie les gestes en attente, dans l'ordre. Retourne faux si le réseau manque. */
    const flush = useCallback(async (): Promise<boolean> => {
        if (flushing.current) return true;
        flushing.current = true;
        try {
            while (queueRef.current.length > 0) {
                const action = queueRef.current[0];
                inFlight.current = action;
                try {
                    if (action.kind === "check") {
                        const { check } = await sheetService.check({
                            line_id: action.line_id,
                            meal: action.meal,
                            date: action.date,
                            checked_at: action.checked_at,
                        });
                        const current = serverRef.current;
                        if (current && current.date === action.date) {
                            commitServer({
                                ...current,
                                lines: current.lines.map((line) =>
                                    line.id === action.line_id
                                        ? {
                                              ...line,
                                              meals: line.meals.map((meal) =>
                                                  meal.meal === action.meal
                                                      ? { ...meal, check }
                                                      : meal,
                                              ),
                                          }
                                        : line,
                                ),
                            });
                        }
                    } else if (action.kind === "uncheck") {
                        await sheetService.uncheck({
                            line_id: action.line_id,
                            meal: action.meal,
                            date: action.date,
                        });
                        const current = serverRef.current;
                        if (current && current.date === action.date) {
                            commitServer({
                                ...current,
                                lines: current.lines.map((line) =>
                                    line.id === action.line_id
                                        ? {
                                              ...line,
                                              meals: line.meals.map((meal) =>
                                                  meal.meal === action.meal
                                                      ? { ...meal, check: null }
                                                      : meal,
                                              ),
                                          }
                                        : line,
                                ),
                            });
                        }
                    } else {
                        const { line } = await sheetService.updateLine(
                            action.line_id,
                            action.patch,
                        );
                        const current = serverRef.current;
                        if (current) {
                            commitServer(
                                withTotals(
                                    current,
                                    current.lines.map((item) =>
                                        item.id === line.id
                                            ? {
                                                  ...line,
                                                  meals: current.is_today
                                                      ? line.meals
                                                      : item.meals,
                                              }
                                            : item,
                                    ),
                                ),
                            );
                        }
                    }
                    commitQueue(
                        queueRef.current.filter((item) => item !== action),
                    );
                } catch (error) {
                    if (isNetworkError(error)) {
                        setOffline(true);
                        return false;
                    }
                    // Refus du serveur : on abandonne ce geste et on le dit.
                    commitQueue(
                        queueRef.current.filter((item) => item !== action),
                    );
                    say(
                        apiErrorMessage(
                            error,
                            "Ce changement n'a pas pu être enregistré.",
                        ),
                        "error",
                    );
                }
            }
            if (serverRef.current) saveCachedSheet(serverRef.current);
            return true;
        } finally {
            inFlight.current = null;
            flushing.current = false;
        }
    }, [commitQueue, commitServer, say]);

    const load = useCallback(async () => {
        const sent = await flush();
        if (!sent && serverRef.current) return;
        try {
            const fresh = await sheetService.getSheet(date);
            commitServer(fresh);
            if (!date) saveCachedSheet(fresh);
            setShownSince(null);
            setOffline(false);
            setStatus("ready");
        } catch (error) {
            const network = isNetworkError(error);
            if (serverRef.current) {
                setOffline(true);
                return;
            }
            const cached = !date ? loadCachedSheet() : null;
            if (cached) {
                commitServer(cached.sheet);
                setShownSince(cached.savedAt);
                setOffline(true);
                setStatus("ready");
                return;
            }
            setOffline(network);
            setStatus("error");
        }
    }, [commitServer, date, flush]);

    useEffect(() => {
        serverRef.current = null;
        setServer(null);
        setStatus("loading");
        load();
    }, [load]);

    useEffect(() => {
        if (!autoRefresh) return undefined;
        const tick = () => {
            if (document.visibilityState === "visible") load();
        };
        const timer = window.setInterval(tick, REFRESH_MS);
        window.addEventListener("online", tick);
        window.addEventListener("focus", tick);
        document.addEventListener("visibilitychange", tick);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("online", tick);
            window.removeEventListener("focus", tick);
            document.removeEventListener("visibilitychange", tick);
        };
    }, [autoRefresh, load]);

    /** Applique tout de suite à l'écran, puis envoie (ou garde en attente sans réseau). */
    const perform = useCallback(
        (action: PendingAction) => {
            commitQueue(enqueue(queueRef.current, action, inFlight.current));
            flush();
        },
        [commitQueue, flush],
    );

    const sheet = useMemo(
        () => (server ? applyPending(server, queue) : null),
        [server, queue],
    );

    const findLine = useCallback(
        (id: number): SheetLine | undefined =>
            serverRef.current
                ? applyPending(serverRef.current, queueRef.current).lines.find(
                      (line) => line.id === id,
                  )
                : undefined,
        [],
    );

    const updateLine = useCallback(
        (
            id: number,
            patch: Partial<LineDraft> & { is_active?: boolean },
            message?: (line: SheetLine) => string,
        ) => {
            const before = findLine(id);
            if (!before) return;
            const changed = (Object.keys(patch) as (keyof typeof patch)[]).filter(
                (key) => patch[key] !== before[key],
            );
            if (changed.length === 0) return;
            const previous = Object.fromEntries(
                changed.map((key) => [key, before[key]]),
            ) as typeof patch;
            perform({ kind: "update", line_id: id, patch });
            const after = { ...before, ...patch };
            say(
                message
                    ? message(after)
                    : `${after.label} : ${formatRation(after)}.`,
                "info",
                () => perform({ kind: "update", line_id: id, patch: previous }),
            );
        },
        [findLine, perform, say],
    );

    const toggleCheck = useCallback(
        (lineId: number, meal: number) => {
            const current = serverRef.current;
            const line = findLine(lineId);
            if (!current || !line) return;
            const done = line.meals.find((item) => item.meal === meal)?.check;
            if (done) {
                perform({
                    kind: "uncheck",
                    line_id: lineId,
                    meal,
                    date: current.date,
                });
            } else {
                perform({
                    kind: "check",
                    line_id: lineId,
                    meal,
                    date: current.date,
                    checked_at: new Date().toISOString(),
                    by: userName,
                });
            }
        },
        [findLine, perform, userName],
    );

    /** Gestes qui demandent le réseau : ajout, retrait, ordre, « tout est donné ». */
    const online = useCallback(
        async <T,>(work: () => Promise<T>, fallback: string): Promise<T | null> => {
            try {
                const result = await work();
                setOffline(false);
                return result;
            } catch (error) {
                if (isNetworkError(error)) {
                    setOffline(true);
                    say(NO_NETWORK, "error");
                } else {
                    say(apiErrorMessage(error, fallback), "error");
                }
                return null;
            }
        },
        [say],
    );

    const restoreLine = useCallback(
        async (id: number) => {
            const result = await online(
                () => sheetService.restoreLine(id),
                "La ligne n'a pas pu être remise.",
            );
            if (result) await load();
        },
        [load, online],
    );

    const removeLine = useCallback(
        async (id: number) => {
            const line = findLine(id);
            const current = serverRef.current;
            if (!line || !current) return;
            const result = await online(async () => {
                await sheetService.removeLine(id);
                return true;
            }, "La ligne n'a pas pu être retirée.");
            if (!result) return;
            commitServer(
                withTotals(
                    current,
                    current.lines.filter((item) => item.id !== id),
                ),
            );
            say(`${line.label} est retiré de la feuille.`, "info", () => {
                restoreLine(id);
            });
        },
        [commitServer, findLine, online, restoreLine, say],
    );

    const createLine = useCallback(
        async (draft: LineDraft): Promise<boolean> => {
            const result = await online(
                () => sheetService.createLine(draft),
                "La ligne n'a pas pu être ajoutée.",
            );
            const current = serverRef.current;
            if (!result || !current) return false;
            commitServer(withTotals(current, [...current.lines, result.line]));
            say(`${result.line.label} est ajouté à la feuille.`, "info", () => {
                removeLine(result.line.id);
            });
            return true;
        },
        [commitServer, online, removeLine, say],
    );

    const reorder = useCallback(
        async (ids: number[]) => {
            const current = serverRef.current;
            if (!current) return;
            const position = new Map(ids.map((id, index) => [id, index + 1]));
            commitServer({
                ...current,
                lines: current.lines.map((line) => ({
                    ...line,
                    position: position.get(line.id) ?? line.position,
                })),
            });
            const result = await online(
                () => sheetService.reorder(ids),
                "L'ordre n'a pas pu être enregistré.",
            );
            if (result) commitServer(result);
            else commitServer(current);
        },
        [commitServer, online],
    );

    const moveLine = useCallback(
        (id: number, direction: -1 | 1) => {
            const current = serverRef.current;
            if (!current) return;
            const ordered = [...current.lines]
                .sort((a, b) => a.position - b.position || a.id - b.id)
                .map((line) => line.id);
            const index = ordered.indexOf(id);
            const target = index + direction;
            if (index === -1 || target < 0 || target >= ordered.length) return;
            [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
            reorder(ordered);
        },
        [reorder],
    );

    const checkSlot = useCallback(
        async (slot: MealSlot) => {
            const before = serverRef.current
                ? applyPending(serverRef.current, queueRef.current)
                : null;
            if (!before) return;
            const missing = before.lines
                .filter((line) => line.is_active)
                .flatMap((line) =>
                    line.meals
                        .filter(
                            (meal) =>
                                (meal.slot === slot || meal.slot === "jour") &&
                                !meal.check,
                        )
                        .map((meal) => ({ line_id: line.id, meal: meal.meal })),
                );
            if (missing.length === 0) return;
            const result = await online(
                () => sheetService.checkSlot(slot),
                "Le repas n'a pas pu être marqué.",
            );
            if (!result) return;
            commitServer(result);
            say("Tout le repas est marqué comme donné.", "info", () => {
                missing.forEach((item) =>
                    perform({ kind: "uncheck", ...item, date: before.date }),
                );
            });
        },
        [commitServer, online, perform, say],
    );

    const updateSettings = useCallback(
        async (patch: Partial<SheetSettings>) => {
            const current = serverRef.current;
            if (!current) return;
            commitServer({
                ...current,
                settings: { ...current.settings, ...patch },
            });
            const saved = await online(
                () => sheetService.updateSettings(patch),
                "Le réglage n'a pas pu être enregistré.",
            );
            const latest = serverRef.current;
            if (saved && latest) {
                const next = { ...latest, settings: saved };
                commitServer(next);
                if (!date) saveCachedSheet(next);
            }
        },
        [commitServer, date, online],
    );

    return {
        sheet,
        status,
        /** Le dernier appel n'a pas atteint le serveur. */
        offline,
        /** Date d'enregistrement de la feuille affichée quand elle vient de la mémoire de l'appareil. */
        shownSince,
        /** Éléments pas encore envoyés (« en attente »). */
        pending: useMemo(() => pendingKeys(queue), [queue]),
        pendingCount: queue.length,
        notice,
        dismissNotice,
        reload: load,
        updateLine,
        createLine,
        removeLine,
        restoreLine,
        moveLine,
        toggleCheck,
        checkSlot,
        updateSettings,
    };
};

export type SheetController = ReturnType<typeof useSheet>;
