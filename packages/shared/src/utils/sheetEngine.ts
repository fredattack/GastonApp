import type { createSheetService } from "../api/sheet";
import { apiErrorMessage, isNetworkError } from "../api/errors";
import type { MealSlot, MenuDraft, Sheet, SheetLine, SheetSettings } from "../types/sheet";
import { MENU_RULE } from "../types/sheet";
import { applyDraft, dayKey, formatRation, linesInPetOrder, scheduleIdsOf, sheetForNewDay } from "./sheet";
import {
    applyPending,
    enqueue,
    menuPayload,
    type PendingAction,
    pendingKeys,
    sharesCheck,
    type SheetStore,
} from "./sheetStore";

export type SheetStatus = "loading" | "ready" | "error";

export interface SheetNotice {
    id: number;
    message: string;
    tone: "info" | "error";
    undo?: () => void;
}

export interface SheetView {
    /** Jour consulté (AAAA-MM-JJ). Vide : aujourd'hui. */
    date?: string;
    petId?: number;
}

export interface SheetState {
    sheet: Sheet | null;
    status: SheetStatus;
    /** Le dernier appel n'a pas atteint le serveur. */
    offline: boolean;
    /** Date d'enregistrement de la feuille affichée quand elle vient de la mémoire de l'appareil. */
    shownSince: string | null;
    /** Éléments pas encore envoyés (« en attente »). */
    pending: Set<string>;
    pendingCount: number;
    notice: SheetNotice | null;
}

export type SheetService = ReturnType<typeof createSheetService>;

const NO_NETWORK = "Pas de réseau : ce changement attendra le retour du réseau.";

/** Pas de réseau, ou serveur momentanément injoignable (redémarrage, trop d'appels) : le geste attend. */
const mustWait = (error: unknown): boolean =>
    isNetworkError(error) ||
    [429, 502, 503, 504].includes((error as { response?: { status?: number } }).response?.status ?? 0);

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
                          ? { ...meal, check: check ? (meal.check ?? check) : null, done: check ? meal.total : 0 }
                          : meal,
                  ),
              }
            : line,
    ),
});

const draftOf = (line: SheetLine): MenuDraft => ({
    pet_ids: line.pet_ids,
    meal_slots: line.meals.map((meal) => meal.slot),
    food_type: line.food_type,
    quantity_per_meal: line.quantity_per_meal ?? line.meals[0]?.quantity ?? 0,
    note: line.note,
    is_active: line.is_active,
});

/**
 * La feuille et ses gestes, sans écran : lecture, coches, menus, file d'attente sans réseau.
 * Le web et l'application mobile s'y abonnent avec le même code.
 */
export class SheetEngine {
    /** Prénom affiché sur les coches faites depuis cet appareil. */
    private userName = "Moi";

    private state: SheetState;
    private readonly listeners = new Set<() => void>();
    private view: SheetView = {};
    private server: Sheet | null = null;
    private queue: PendingAction[];
    /** Jour de la dernière lecture : au changement de jour, les coches affichées ne valent plus. */
    private readDay: string | null = null;
    private flushing = false;
    private sending: Promise<boolean> = Promise.resolve(true);
    private inFlight: PendingAction | null = null;
    private noticeId = 0;
    private settingsChanges = 0;
    private settingsSending = 0;
    private epoch: number;

    constructor(
        private readonly service: SheetService,
        private readonly store: SheetStore,
        /** Sans réseau, « tout est donné » attend dans la file au lieu d'être refusé. */
        private readonly queuesWholeMeal = false,
    ) {
        this.epoch = store.epoch();
        this.queue = store.loadQueue();
        this.state = {
            sheet: null,
            status: "loading",
            offline: false,
            shownSince: null,
            pending: pendingKeys(this.queue),
            pendingCount: this.queue.length,
            notice: null,
        };
    }

    signAs = (userName: string): void => {
        this.userName = userName;
    };

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    getState = (): SheetState => this.state;

    private set(patch: Partial<SheetState>): void {
        this.state = { ...this.state, ...patch };
        this.listeners.forEach((listener) => listener());
    }

    /** Une relecture partie avant un réglage, ou pendant son envoi, garde les réglages affichés. */
    private async read(): Promise<Sheet> {
        const changesBefore = this.settingsChanges;
        const { date, petId } = this.view;
        const fresh = petId === undefined ? await this.service.getSheet(date) : await this.service.getSheet(date, petId);
        const outdated = changesBefore !== this.settingsChanges || this.settingsSending > 0;
        return outdated && this.server ? { ...fresh, settings: this.server.settings } : fresh;
    }

    /** Rien ne s'écrit plus sur l'appareil après une déconnexion ou un changement de foyer. */
    private get mayWrite(): boolean {
        return this.epoch === this.store.epoch();
    }

    /** La mémoire a été vidée (changement de foyer) : la feuille et la file d'avant ne valent plus. */
    private renew(): void {
        if (this.mayWrite) return;
        this.epoch = this.store.epoch();
        this.commitQueue(this.store.loadQueue());
        this.commitServer(null, { status: "loading", notice: null });
    }

    private get remembered(): boolean {
        return !this.view.date && this.view.petId === undefined;
    }

    private commitServer(next: Sheet | null, patch: Partial<SheetState> = {}): void {
        this.server = next;
        this.set({ ...patch, sheet: next && applyPending(next, this.queue) });
    }

    /** Une feuille qui vient d'être relue vaut aussi pour la prochaine ouverture sans réseau. */
    private commitRead(fresh: Sheet, patch: Partial<SheetState> = {}): void {
        this.remember(fresh);
        this.commitServer(fresh, patch);
    }

    private commitQueue(next: PendingAction[]): void {
        this.queue = next;
        if (this.mayWrite) this.store.saveQueue(next);
        this.set({
            sheet: this.server && applyPending(this.server, next),
            pending: pendingKeys(next),
            pendingCount: next.length,
        });
    }

    private say(message: string, tone: "info" | "error" = "info", undo?: () => void): void {
        this.noticeId += 1;
        this.set({ notice: { id: this.noticeId, message, tone, undo } });
    }

    dismissNotice = (): void => this.set({ notice: null });

    /** Ouvre un jour, ou le menu d'un seul animal. */
    open = (view: SheetView): Promise<void> => {
        this.view = view;
        this.readDay = null;
        this.commitServer(null, { status: "loading", notice: null });
        return this.load();
    };

    private async send(action: PendingAction): Promise<void> {
        if (action.kind === "update") {
            const line = this.server?.lines.find((item) => item.id === action.line_id);
            await this.service.saveMenu(menuPayload(action, line));
            if (this.server && line) {
                this.commitServer({
                    ...this.server,
                    lines: this.server.lines.map((item) =>
                        item.id === line.id ? applyDraft(item, action.draft) : item,
                    ),
                });
            }
            return;
        }
        const check = action.kind === "check" ? { by: action.by, at: action.checked_at } : null;
        const payload = { schedule_ids: action.schedule_ids, date: action.date };
        if (check) await this.service.check({ ...payload, fed_at: check.at });
        else await this.service.uncheck(payload);
        if (this.server && this.server.date === action.date) {
            this.commitServer(setMealCheck(this.server, action.line_id, action.slot, check, action.pet_ids));
        }
    }

    /**
     * Envoie les gestes en attente, dans l'ordre. Retourne faux si le réseau manque.
     * Une modification de menu peut changer le regroupement des lignes : la feuille
     * est alors relue en entier.
     */
    private async sendQueue(): Promise<boolean> {
        try {
            // Un geste fait pendant la relecture qui suit un changement de menu doit partir aussi.
            do {
                let menusChanged = false;
                while (this.queue.length > 0) {
                    const action = this.queue[0];
                    this.inFlight = action;
                    try {
                        await this.send(action);
                        if (action.kind === "update") menusChanged = true;
                        this.commitQueue(this.queue.filter((item) => item !== action));
                    } catch (error) {
                        if (mustWait(error)) {
                            this.set({ offline: true });
                            return false;
                        }
                        this.commitQueue(this.queue.filter((item) => item !== action));
                        this.say(apiErrorMessage(error, "Ce changement n'a pas pu être enregistré."), "error");
                    }
                }
                if (menusChanged) {
                    const { view } = this;
                    try {
                        const fresh = await this.read();
                        if (view === this.view) this.commitRead(fresh);
                    } catch {
                        // la prochaine lecture automatique rattrapera
                    }
                }
            } while (this.queue.length > 0);
            if (this.server) this.remember(this.server);
            return true;
        } finally {
            this.inFlight = null;
            this.flushing = false;
        }
    }

    private flush(): Promise<boolean> {
        if (this.flushing) return Promise.resolve(true);
        this.flushing = true;
        this.sending = this.sendQueue();
        return this.sending;
    }

    private remember(sheet: Sheet): void {
        if (this.remembered && this.mayWrite) this.store.saveCachedSheet(sheet);
    }

    private startNewDay(): void {
        const now = new Date();
        const today = dayKey(now);
        if (!this.server || !this.remembered || !this.readDay || this.readDay === today) return;
        this.readDay = today;
        this.commitServer(sheetForNewDay(this.server, now));
    }

    load = async (): Promise<void> => {
        const { view } = this;
        this.renew();
        this.startNewDay();
        const sent = await this.flush();
        if (view !== this.view || (!sent && this.server)) return;
        try {
            const fresh = await this.read();
            if (view !== this.view) return;
            this.readDay = dayKey(new Date());
            this.commitRead(fresh, { shownSince: null, offline: false, status: "ready" });
        } catch (error) {
            if (view !== this.view) return;
            if (this.server) {
                this.set({ offline: true });
                return;
            }
            const cached = this.remembered ? this.store.loadCachedSheet() : null;
            if (cached) {
                this.readDay = dayKey(new Date(cached.savedAt));
                this.commitServer(cached.sheet, { shownSince: cached.savedAt, offline: true, status: "ready" });
                this.startNewDay();
                return;
            }
            this.set({ offline: isNetworkError(error), status: "error" });
        }
    };

    /** Applique tout de suite à l'écran, puis envoie (ou garde en attente sans réseau). */
    private perform(action: PendingAction): void {
        this.commitQueue(enqueue(this.queue, action, this.inFlight));
        this.flush();
    }

    private findLine(id: string): SheetLine | undefined {
        return this.state.sheet?.lines.find((line) => line.id === id);
    }

    /** Modifie les menus d'une ligne : appliqué tout de suite, annulable, envoyé dès que possible. */
    updateLine = (id: string, draft: Partial<MenuDraft>, message?: (line: SheetLine) => string): void => {
        const before = this.findLine(id);
        if (!before) return;
        const current = draftOf(before);
        const changed = (Object.keys(draft) as (keyof MenuDraft)[]).filter(
            (key) =>
                JSON.stringify(draft[key]) !== JSON.stringify(current[key]) ||
                (key === "quantity_per_meal" && before.quantity_per_meal === null),
        );
        if (changed.length === 0) return;
        const previous: Partial<MenuDraft> = Object.fromEntries(changed.map((key) => [key, current[key]]));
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
        const creates = changed.includes("meal_slots") || changed.includes("pet_ids") || composes;
        const next = creates
            ? { ...current, ...draft }
            : (Object.fromEntries(changed.map((key) => [key, draft[key]])) as Partial<MenuDraft>);
        this.perform({ ...base, draft: next });
        const after = applyDraft(before, next);
        const undoable =
            !composes && !(before.quantity_per_meal === null && changed.includes("quantity_per_meal"));
        this.say(
            message ? message(after) : `${after.label} : ${formatRation(after)}.`,
            "info",
            undoable
                ? () =>
                      this.perform({
                          ...base,
                          pet_ids: previous.pet_ids ?? before.pet_ids,
                          replaces: this.findLine(id)?.schedule_ids ?? base.replaces,
                          draft: creates ? current : previous,
                      })
                : undefined,
        );
    };

    toggleCheck = (lineId: string, slot: MealSlot): void => {
        this.startNewDay();
        const line = this.findLine(lineId);
        const meal = line?.meals.find((item) => item.slot === slot);
        if (!this.server || !line || !meal) return;
        const target = {
            line_id: lineId,
            slot,
            schedule_ids: meal.schedule_ids,
            pet_ids: meal.pets?.map((pet) => pet.pet_id) ?? line.pet_ids,
            date: this.server.date,
        };
        this.perform(
            meal.check
                ? { kind: "uncheck", ...target }
                : { kind: "check", ...target, checked_at: new Date().toISOString(), by: this.userName },
        );
    };

    /** Gestes qui demandent le réseau : nouvelle ligne, ordre, « tout est donné ». */
    private async online<T>(work: () => Promise<T>, fallback: string): Promise<T | null> {
        try {
            const result = await work();
            this.set({ offline: false });
            return result;
        } catch (error) {
            if (isNetworkError(error)) {
                this.set({ offline: true });
                this.say(NO_NETWORK, "error");
            } else {
                this.say(apiErrorMessage(error, fallback), "error");
            }
            return null;
        }
    }

    /** Nouvelle ligne : crée au besoin l'animal, puis ses menus. */
    createLine = async (draft: MenuDraft, newPet?: { name: string; species: string }): Promise<boolean> => {
        const result = await this.online(async () => {
            const petIds = [...draft.pet_ids];
            if (newPet) petIds.push(await this.service.createPet(newPet.name, newPet.species));
            const composed = draft.portions && draft.portions.length > 0;
            await this.service.saveMenu({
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
            return this.read();
        }, "La ligne n'a pas pu être ajoutée.");
        if (!result) return false;
        this.commitRead(result);
        this.say("Le menu est ajouté à la feuille.");
        return true;
    };

    private async saveOrder(petIds: number[]): Promise<boolean> {
        const manual = this.server?.settings.sort === "manual";
        const result = await this.online(async () => {
            await this.service.savePetOrder(petIds);
            if (!manual) await this.service.updateSettings({ sort: "manual" });
            return this.read();
        }, "L'ordre n'a pas pu être enregistré.");
        if (result) this.commitRead(result);
        return !!result;
    }

    /** Monte ou descend une ligne ; l'ordre des animaux qui en découle vaut pour tout le foyer. */
    moveLine = (id: string, direction: -1 | 1): void => {
        if (!this.server) return;
        const ordered = [...this.server.lines].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
        const index = ordered.findIndex((line) => line.id === id);
        const target = index + direction;
        if (index === -1 || target < 0 || target >= ordered.length) return;
        [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
        this.commitServer({
            ...this.server,
            lines: ordered.map((line, position) => ({ ...line, position: position + 1 })),
        });
        this.saveOrder([...new Set(ordered.flatMap((line) => line.pet_ids))]);
    };

    orderPets = async (petIds: number[]): Promise<void> => {
        if (this.server) {
            const rank = new Map(petIds.map((id, index) => [id, index]));
            this.commitServer({
                ...this.server,
                lines: linesInPetOrder(this.server.lines, petIds),
                pets: [...this.server.pets].sort(
                    (a, b) => (rank.get(a.id) ?? petIds.length) - (rank.get(b.id) ?? petIds.length),
                ),
            });
        }
        if (await this.saveOrder(petIds)) this.say("L'ordre des animaux est enregistré pour tout le foyer.");
    };

    deleteLine = async (id: string): Promise<boolean> => {
        const line = this.findLine(id);
        if (!line) return false;
        const result = await this.online(async () => {
            const done = await this.service.deleteMenus(scheduleIdsOf(line));
            return { done, sheet: await this.read() };
        }, "Le menu n'a pas pu être supprimé.");
        if (!result) return false;
        this.commitRead(result.sheet);
        const erased = result.done.meals_erased;
        this.say(
            erased > 0
                ? `Le menu de ${line.label} est supprimé, avec ${erased} repas coché${erased > 1 ? "s" : ""}.`
                : `Le menu de ${line.label} est supprimé.`,
        );
        return true;
    };

    checkSlot = async (slot: MealSlot): Promise<void> => {
        // Les coches déjà parties doivent être arrivées, sinon une annulation en route déferait celle-ci.
        await this.sending;
        this.startNewDay();
        const before = this.state.sheet;
        if (!before) return;
        const missing = before.lines
            .filter((line) => line.is_active)
            .flatMap((line) =>
                line.meals
                    .filter((meal) => meal.slot === slot && !meal.check)
                    .map((meal) => ({ line_id: line.id, slot: meal.slot, schedule_ids: meal.schedule_ids })),
            );
        if (missing.length === 0) return;
        const at = new Date().toISOString();
        const result = await this.online(async () => {
            await this.service.check({
                schedule_ids: missing.flatMap((item) => item.schedule_ids),
                date: before.date,
            });
            return this.read();
        }, "Le repas n'a pas pu être marqué.");
        const undo = () =>
            missing.forEach((item) => this.perform({ kind: "uncheck", ...item, date: before.date }));
        if (result) {
            this.commitRead(result);
            this.say("Tout le repas est marqué comme donné.", "info", undo);
        } else if (this.queuesWholeMeal && this.state.offline) {
            missing.forEach((item) =>
                this.perform({ kind: "check", ...item, date: before.date, checked_at: at, by: this.userName }),
            );
            this.say("Tout le repas est marqué comme donné, à envoyer au retour du réseau.", "info", undo);
        }
    };

    updateSettings = async (patch: Partial<SheetSettings>): Promise<void> => {
        if (!this.server) return;
        this.settingsChanges += 1;
        this.settingsSending += 1;
        this.commitServer({ ...this.server, settings: { ...this.server.settings, ...patch } });
        const saved = await this.online(
            () => this.service.updateSettings(patch),
            "Le réglage n'a pas pu être enregistré.",
        ).finally(() => {
            this.settingsSending -= 1;
        });
        if (!saved || !this.server) return;
        this.commitServer({ ...this.server, settings: saved });
        this.remember(this.server);
        if (patch.merge_same_menu !== undefined) this.load();
    };
}
