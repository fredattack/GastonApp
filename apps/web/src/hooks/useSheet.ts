import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
    MealSlot,
    MenuDraft,
    Sheet,
    SheetLine,
    SheetSettings,
} from "@gastonapp/shared/types/sheet";
import { MENU_RULE } from "@gastonapp/shared/types/sheet";
import { applyDraft, formatRation, linesInPetOrder, scheduleIdsOf } from "@gastonapp/shared/utils/sheet";
import { rememberFeedingScreen } from "../utils/feedingScreen";
import {
    apiErrorMessage,
    isNetworkError,
    sheetService,
} from "../services/SheetService";
import {
    applyPending,
    enqueue,
    loadCachedSheet,
    loadQueue,
    menuPayload,
    PendingAction,
    pendingKeys,
    saveCachedSheet,
    saveQueue,
    sharesCheck,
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

const setMealCheck = (
    sheet: Sheet,
    lineId: string,
    slot: MealSlot,
    check: { by: string; at: string } | null,
    petIds?: number[],
): Sheet => ({
    ...sheet,
    lines: sheet.lines.map((line) =>
        sharesCheck(line, slot, lineId, petIds)
            ? {
                  ...line,
                  meals: line.meals.map((meal) =>
                      meal.slot === slot
                          ? {
                                ...meal,
                                check: check ? (meal.check ?? check) : null,
                                done: check ? meal.total : 0,
                            }
                          : meal,
                  ),
              }
            : line,
    ),
});

interface Options {
    /** Prénom affiché sur les coches faites depuis cet appareil. */
    userName: string;
    /** Jour consulté (AAAA-MM-JJ). Vide : aujourd'hui. */
    date?: string;
    petId?: number;
    /** Rafraîchissement automatique (désactivé dans les tests). */
    autoRefresh?: boolean;
}

export const useSheet = ({ userName, date, petId, autoRefresh = true }: Options) => {
    const [server, setServer] = useState<Sheet | null>(null);
    const [queue, setQueue] = useState<PendingAction[]>(() => loadQueue());
    const [status, setStatus] = useState<SheetStatus>("loading");
    const [offline, setOffline] = useState(false);
    const [shownSince, setShownSince] = useState<string | null>(null);
    const [notice, setNotice] = useState<SheetNotice | null>(null);

    const serverRef = useRef<Sheet | null>(null);
    const queueRef = useRef<PendingAction[]>(queue);
    const flushing = useRef(false);
    const sending = useRef<Promise<boolean>>(Promise.resolve(true));
    const inFlight = useRef<PendingAction | null>(null);
    const noticeId = useRef(0);
    const dateRef = useRef<string | undefined>(date);
    dateRef.current = date;
    const petRef = useRef<number | undefined>(petId);
    petRef.current = petId;

    const settingsChanges = useRef(0);
    const settingsSending = useRef(0);

    /** Une relecture partie avant un réglage, ou pendant son envoi, garde les réglages affichés. */
    const read = useCallback(async (): Promise<Sheet> => {
        const changesBefore = settingsChanges.current;
        const fresh =
            petRef.current === undefined
                ? await sheetService.getSheet(dateRef.current)
                : await sheetService.getSheet(dateRef.current, petRef.current);
        const shown = serverRef.current;
        const outdated = changesBefore !== settingsChanges.current || settingsSending.current > 0;
        return outdated && shown ? { ...fresh, settings: shown.settings } : fresh;
    }, []);
    const remembered = useCallback(
        (): boolean => !dateRef.current && petRef.current === undefined,
        [],
    );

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

    /**
     * Envoie les gestes en attente, dans l'ordre. Retourne faux si le réseau manque.
     * Une modification de menu peut changer le regroupement des lignes : la feuille
     * est alors relue en entier.
     */
    const sendQueue = useCallback(async (): Promise<boolean> => {
        try {
            // Un geste fait pendant la relecture qui suit un changement de menu doit partir aussi.
            do {
                let menusChanged = false;
                while (queueRef.current.length > 0) {
                    const action = queueRef.current[0];
                    inFlight.current = action;
                    try {
                        if (action.kind === "check") {
                            await sheetService.check({
                                schedule_ids: action.schedule_ids,
                                date: action.date,
                                fed_at: action.checked_at,
                            });
                            const current = serverRef.current;
                            if (current && current.date === action.date) {
                                commitServer(
                                    setMealCheck(
                                        current,
                                        action.line_id,
                                        action.slot,
                                        { by: action.by, at: action.checked_at },
                                        action.pet_ids,
                                    ),
                                );
                            }
                        } else if (action.kind === "uncheck") {
                            await sheetService.uncheck({
                                schedule_ids: action.schedule_ids,
                                date: action.date,
                            });
                            const current = serverRef.current;
                            if (current && current.date === action.date) {
                                commitServer(
                                    setMealCheck(current, action.line_id, action.slot, null, action.pet_ids),
                                );
                            }
                        } else {
                            const current = serverRef.current;
                            const line = current?.lines.find(
                                (item) => item.id === action.line_id,
                            );
                            await sheetService.saveMenu(menuPayload(action, line));
                            const latest = serverRef.current;
                            if (latest && line) {
                                commitServer({
                                    ...latest,
                                    lines: latest.lines.map((item) =>
                                        item.id === line.id
                                            ? applyDraft(item, action.draft)
                                            : item,
                                    ),
                                });
                            }
                            menusChanged = true;
                        }
                        commitQueue(
                            queueRef.current.filter((item) => item !== action),
                        );
                    } catch (error) {
                        if (isNetworkError(error)) {
                            setOffline(true);
                            return false;
                        }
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
                if (menusChanged) {
                    try {
                        const fresh = await read();
                        commitServer(fresh);
                    } catch {
                        // la prochaine lecture automatique rattrapera
                    }
                }
            } while (queueRef.current.length > 0);
            if (serverRef.current && remembered()) {
                saveCachedSheet(serverRef.current);
            }
            return true;
        } finally {
            inFlight.current = null;
            flushing.current = false;
        }
    }, [commitQueue, commitServer, read, remembered, say]);

    const flush = useCallback((): Promise<boolean> => {
        if (flushing.current) return Promise.resolve(true);
        flushing.current = true;
        sending.current = sendQueue();
        return sending.current;
    }, [sendQueue]);

    const load = useCallback(async () => {
        const sent = await flush();
        if (!sent && serverRef.current) return;
        try {
            const fresh = await read();
            commitServer(fresh);
            if (remembered()) saveCachedSheet(fresh);
            setShownSince(null);
            setOffline(false);
            setStatus("ready");
        } catch (error) {
            const network = isNetworkError(error);
            if (serverRef.current) {
                setOffline(true);
                return;
            }
            const cached = remembered() ? loadCachedSheet() : null;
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
    }, [commitServer, date, petId, flush, read, remembered]);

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
        (id: string): SheetLine | undefined =>
            serverRef.current
                ? applyPending(serverRef.current, queueRef.current).lines.find(
                      (line) => line.id === id,
                  )
                : undefined,
        [],
    );

    const draftOf = (line: SheetLine): MenuDraft => ({
        pet_ids: line.pet_ids,
        meal_slots: line.meals.map((meal) => meal.slot),
        food_type: line.food_type,
        quantity_per_meal: line.quantity_per_meal ?? line.meals[0]?.quantity ?? 0,
        note: line.note,
        is_active: line.is_active,
    });

    /** Modifie les menus d'une ligne : appliqué tout de suite, annulable, envoyé dès que possible. */
    const updateLine = useCallback(
        (
            id: string,
            draft: Partial<MenuDraft>,
            message?: (line: SheetLine) => string,
        ) => {
            const before = findLine(id);
            if (!before) return;
            const current = draftOf(before);
            const changed = (Object.keys(draft) as (keyof MenuDraft)[]).filter(
                (key) =>
                    JSON.stringify(draft[key]) !== JSON.stringify(current[key]) ||
                    (key === "quantity_per_meal" && before.quantity_per_meal === null),
            );
            if (changed.length === 0) return;
            const previous: Partial<MenuDraft> = Object.fromEntries(
                changed.map((key) => [key, current[key]]),
            );
            const base = {
                kind: "update" as const,
                line_id: id,
                pet_ids: before.pet_ids,
                meal_slots: current.meal_slots,
                replaces: before.schedule_ids ?? [],
                rule: MENU_RULE,
            };
            // Un repas ou un animal ajouté crée un menu : il lui faut tout (aliment, quantité, note).
            const composes = (draft.portions?.length ?? 0) > 0;
            const creates =
                changed.includes("meal_slots") || changed.includes("pet_ids") || composes;
            const next = creates
                ? { ...current, ...draft }
                : (Object.fromEntries(
                      changed.map((key) => [key, draft[key]]),
                  ) as Partial<MenuDraft>);
            perform({ ...base, draft: next });
            const after = applyDraft(before, next);
            say(
                message
                    ? message(after)
                    : `${after.label} : ${formatRation(after)}.`,
                "info",
                composes ||
                    (before.quantity_per_meal === null && changed.includes("quantity_per_meal"))
                    ? undefined
                    : () => {
                          const now = findLine(id);
                          perform({
                              ...base,
                              pet_ids: previous.pet_ids ?? before.pet_ids,
                              replaces: now?.schedule_ids ?? base.replaces,
                              draft: creates ? current : previous,
                          });
                      },
            );
        },
        [findLine, perform, say],
    );

    const toggleCheck = useCallback(
        (lineId: string, slot: MealSlot) => {
            const current = serverRef.current;
            const line = findLine(lineId);
            const meal = line?.meals.find((item) => item.slot === slot);
            if (!current || !line || !meal) return;
            const petIds = meal.pets?.map((pet) => pet.pet_id) ?? line.pet_ids;
            if (meal.check) {
                perform({
                    kind: "uncheck",
                    line_id: lineId,
                    slot,
                    schedule_ids: meal.schedule_ids,
                    pet_ids: petIds,
                    date: current.date,
                });
            } else {
                perform({
                    kind: "check",
                    line_id: lineId,
                    slot,
                    schedule_ids: meal.schedule_ids,
                    pet_ids: petIds,
                    date: current.date,
                    checked_at: new Date().toISOString(),
                    by: userName,
                });
            }
        },
        [findLine, perform, userName],
    );

    /** Gestes qui demandent le réseau : nouvelle ligne, ordre, « tout est donné ». */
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

    /** Nouvelle ligne : crée au besoin l'animal, puis ses menus. */
    const createLine = useCallback(
        async (
            draft: MenuDraft,
            newPet?: { name: string; species: string },
        ): Promise<boolean> => {
            const result = await online(async () => {
                const petIds = [...draft.pet_ids];
                if (newPet) {
                    petIds.push(
                        await sheetService.createPet(newPet.name, newPet.species),
                    );
                }
                const composed = draft.portions && draft.portions.length > 0;
                await sheetService.saveMenu({
                    version: MENU_RULE,
                    pet_ids: petIds,
                    meal_slots: draft.meal_slots,
                    notes: draft.note,
                    ...(composed
                        ? {
                              portions: [
                                  { food_type: draft.food_type, quantity_per_meal: draft.quantity_per_meal },
                                  ...(draft.portions ?? []),
                              ].map((portion) => ({
                                  food_type: portion.food_type,
                                  group_quantity: portion.quantity_per_meal,
                              })),
                          }
                        : { food_type: draft.food_type, group_quantity: draft.quantity_per_meal }),
                });
                return read();
            }, "La ligne n'a pas pu être ajoutée.");
            if (!result) return false;
            commitServer(result);
            say("Le menu est ajouté à la feuille.");
            return true;
        },
        [commitServer, online, read, say],
    );

    const saveOrder = useCallback(
        async (petIds: number[]) => {
            const manual = serverRef.current?.settings.sort === "manual";
            const result = await online(async () => {
                await sheetService.savePetOrder(petIds);
                if (!manual) await sheetService.updateSettings({ sort: "manual" });
                return read();
            }, "L'ordre n'a pas pu être enregistré.");
            if (result) commitServer(result);
            return !!result;
        },
        [commitServer, online, read],
    );

    /** Monte ou descend une ligne ; l'ordre des animaux qui en découle vaut pour tout le foyer. */
    const moveLine = useCallback(
        (id: string, direction: -1 | 1) => {
            const current = serverRef.current;
            if (!current) return;
            const ordered = [...current.lines].sort(
                (a, b) => a.position - b.position || a.id.localeCompare(b.id),
            );
            const index = ordered.findIndex((line) => line.id === id);
            const target = index + direction;
            if (index === -1 || target < 0 || target >= ordered.length) return;
            [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
            commitServer({
                ...current,
                lines: ordered.map((line, position) => ({
                    ...line,
                    position: position + 1,
                })),
            });
            saveOrder([...new Set(ordered.flatMap((line) => line.pet_ids))]);
        },
        [commitServer, saveOrder],
    );

    const orderPets = useCallback(
        async (petIds: number[]) => {
            const current = serverRef.current;
            if (current) {
                const rank = new Map(petIds.map((id, index) => [id, index]));
                commitServer({
                    ...current,
                    lines: linesInPetOrder(current.lines, petIds),
                    pets: [...current.pets].sort(
                        (a, b) => (rank.get(a.id) ?? petIds.length) - (rank.get(b.id) ?? petIds.length),
                    ),
                });
            }
            if (await saveOrder(petIds)) say("L'ordre des animaux est enregistré pour tout le foyer.");
        },
        [commitServer, saveOrder, say],
    );

    const deleteLine = useCallback(
        async (id: string) => {
            const line = findLine(id);
            if (!line) return false;
            const result = await online(async () => {
                const done = await sheetService.deleteMenus(scheduleIdsOf(line));
                return { done, sheet: await read() };
            }, "Le menu n'a pas pu être supprimé.");
            if (!result) return false;
            commitServer(result.sheet);
            const erased = result.done.meals_erased;
            say(
                erased > 0
                    ? `Le menu de ${line.label} est supprimé, avec ${erased} repas coché${erased > 1 ? "s" : ""}.`
                    : `Le menu de ${line.label} est supprimé.`,
            );
            return true;
        },
        [commitServer, findLine, online, read, say],
    );

    const checkSlot = useCallback(
        async (slot: MealSlot) => {
            // Les coches déjà parties doivent être arrivées, sinon une annulation en route déferait celle-ci.
            await sending.current;
            const before = serverRef.current
                ? applyPending(serverRef.current, queueRef.current)
                : null;
            if (!before) return;
            const missing = before.lines
                .filter((line) => line.is_active)
                .flatMap((line) =>
                    line.meals
                        .filter((meal) => meal.slot === slot && !meal.check)
                        .map((meal) => ({
                            line_id: line.id,
                            slot: meal.slot,
                            schedule_ids: meal.schedule_ids,
                        })),
                );
            if (missing.length === 0) return;
            const result = await online(async () => {
                await sheetService.check({
                    schedule_ids: missing.flatMap((item) => item.schedule_ids),
                    date: before.date,
                });
                return read();
            }, "Le repas n'a pas pu être marqué.");
            if (!result) return;
            commitServer(result);
            say("Tout le repas est marqué comme donné.", "info", () => {
                missing.forEach((item) =>
                    perform({ kind: "uncheck", ...item, date: before.date }),
                );
            });
        },
        [commitServer, online, perform, read, say],
    );

    const updateSettings = useCallback(
        async (patch: Partial<SheetSettings>) => {
            const current = serverRef.current;
            if (!current) return;
            if (patch.screen) rememberFeedingScreen(patch.screen);
            settingsChanges.current += 1;
            settingsSending.current += 1;
            commitServer({
                ...current,
                settings: { ...current.settings, ...patch },
            });
            const saved = await online(
                () => sheetService.updateSettings(patch),
                "Le réglage n'a pas pu être enregistré.",
            ).finally(() => {
                settingsSending.current -= 1;
            });
            const latest = serverRef.current;
            if (saved && latest) {
                const next = { ...latest, settings: saved };
                commitServer(next);
                if (remembered()) saveCachedSheet(next);
                if (patch.merge_same_menu !== undefined) load();
            }
        },
        [commitServer, load, online, remembered],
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
        moveLine,
        orderPets,
        deleteLine,
        toggleCheck,
        checkSlot,
        updateSettings,
    };
};

export type SheetController = ReturnType<typeof useSheet>;
