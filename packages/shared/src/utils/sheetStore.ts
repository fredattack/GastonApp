import type {
    MealSlot,
    MenuDraft,
    MenuPayload,
    Sheet,
    SheetLine,
} from "../types/sheet";
import { MENU_RULE } from "../types/sheet";
import { applyDraft, computeTotals } from "./sheet";

/**
 * Mémoire locale de la feuille : la dernière version connue (lisible sans réseau)
 * et la file des gestes faits sans réseau, à envoyer au retour du réseau.
 */
const SHEET_KEY = "gaston.feuille.menus.derniere";
const QUEUE_KEY = "gaston.feuille.menus.attente";

export interface CachedSheet {
    sheet: Sheet;
    savedAt: string;
}

export type PendingAction =
    | {
          kind: "check";
          line_id: string;
          slot: MealSlot;
          schedule_ids: number[];
          pet_ids?: number[];
          date: string;
          checked_at: string;
          by: string;
      }
    | {
          kind: "uncheck";
          line_id: string;
          slot: MealSlot;
          schedule_ids: number[];
          pet_ids?: number[];
          date: string;
      }
    | {
          kind: "update";
          line_id: string;
          /** Les animaux et les menus de la ligne au moment du geste. */
          pet_ids: number[];
          /** Les repas de la ligne au moment du geste : la file peut partir avant que la feuille soit relue. */
          meal_slots?: MealSlot[];
          replaces: number[];
          draft: Partial<MenuDraft>;
          /** Règle des menus au moment du geste ; absente pour un geste mis en file avant la règle 2. */
          rule?: number;
      };

/** Ce que la feuille demande au stockage de l'appareil : le localStorage du web, SQLite sur le téléphone. */
export interface DeviceStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

export interface SheetStore {
    loadCachedSheet(): CachedSheet | null;
    saveCachedSheet(sheet: Sheet): void;
    loadQueue(): PendingAction[];
    saveQueue(queue: PendingAction[]): void;
    /** Oublie la feuille et la file : déconnexion, changement de foyer. */
    clear(): void;
    /** Change à chaque oubli : une réponse arrivée après ne doit plus rien écrire. */
    epoch(): number;
}

export const createSheetStore = (device: () => DeviceStorage): SheetStore => {
    let epoch = 0;
    const read = <T>(key: string): T | null => {
        try {
            const raw = device().getItem(key);
            return raw ? (JSON.parse(raw) as T) : null;
        } catch {
            return null;
        }
    };
    const write = (key: string, value: unknown): void => {
        try {
            device().setItem(key, JSON.stringify(value));
        } catch {
            // stockage plein ou indisponible : la feuille reste utilisable en ligne
        }
    };
    return {
        loadCachedSheet: () => read<CachedSheet>(SHEET_KEY),
        saveCachedSheet: (sheet) => write(SHEET_KEY, { sheet, savedAt: new Date().toISOString() }),
        loadQueue: () => read<PendingAction[]>(QUEUE_KEY) ?? [],
        saveQueue: (queue) => write(QUEUE_KEY, queue),
        epoch: () => epoch,
        clear: () => {
            epoch += 1;
            try {
                device().removeItem(SHEET_KEY);
                device().removeItem(QUEUE_KEY);
            } catch {
                // rien à faire
            }
        },
    };
};

const sameMeal = (
    a: PendingAction,
    lineId: string,
    slot: MealSlot,
    date: string,
): boolean =>
    (a.kind === "check" || a.kind === "uncheck") &&
    a.line_id === lineId &&
    a.slot === slot &&
    a.date === date;

/**
 * Ajoute un geste à la file sans jamais créer de doublon : une coche puis son
 * annulation s'annulent, deux modifications d'une même ligne fusionnent.
 */
export const enqueue = (
    fullQueue: PendingAction[],
    action: PendingAction,
    /** Geste en cours d'envoi : on n'y touche plus, il est déjà parti. */
    inFlight: PendingAction | null = null,
): PendingAction[] => {
    if (inFlight && fullQueue.includes(inFlight)) {
        const rest = fullQueue.filter((item) => item !== inFlight);
        return [inFlight, ...enqueue(rest, action)];
    }
    const queue = fullQueue;
    if (action.kind === "update") {
        const existing = queue.find(
            (item) => item.kind === "update" && item.line_id === action.line_id,
        );
        if (existing && existing.kind === "update") {
            return queue.map((item) =>
                item === existing
                    ? { ...existing, draft: { ...existing.draft, ...action.draft } }
                    : item,
            );
        }
        return [...queue, action];
    }

    const opposite = action.kind === "check" ? "uncheck" : "check";
    const pendingOpposite = queue.find(
        (item) =>
            item.kind === opposite &&
            sameMeal(item, action.line_id, action.slot, action.date),
    );
    if (pendingOpposite) {
        return queue.filter((item) => item !== pendingOpposite);
    }
    const duplicate = queue.some(
        (item) =>
            item.kind === action.kind &&
            sameMeal(item, action.line_id, action.slot, action.date),
    );
    return duplicate ? queue : [...queue, action];
};

/** Un repas se coche par animal : un repas dont tous les animaux sont cochés ailleurs suit. */
export const sharesCheck = (
    line: SheetLine,
    slot: MealSlot,
    lineId: string,
    petIds?: number[],
): boolean => {
    if (line.id === lineId) return true;
    if (!petIds || petIds.length === 0) return false;
    const meal = line.meals.find((item) => item.slot === slot);
    const mealPets = meal?.pets?.map((pet) => pet.pet_id) ?? line.pet_ids;
    return !!meal && mealPets.length > 0 && mealPets.every((id) => petIds.includes(id));
};

/** Applique un geste à une ligne, comme le serveur le fera. */
const applyToLine = (line: SheetLine, action: PendingAction): SheetLine => {
    if (action.kind === "update") {
        return action.line_id === line.id ? applyDraft(line, action.draft) : line;
    }
    if (!sharesCheck(line, action.slot, action.line_id, action.pet_ids)) return line;

    return {
        ...line,
        meals: line.meals.map((meal) => {
            if (meal.slot !== action.slot) return meal;
            if (action.kind === "uncheck") {
                return { ...meal, check: null, done: 0 };
            }
            return {
                ...meal,
                done: meal.total,
                check: meal.check ?? { by: action.by, at: action.checked_at },
            };
        }),
    };
};

/** Ce qu'une modification de ligne envoie à l'API des menus. */
export const menuPayload = (
    action: Extract<PendingAction, { kind: "update" }>,
    line?: SheetLine,
): MenuPayload => {
    const { draft } = action;
    const payload: MenuPayload = {
        pet_ids: draft.pet_ids ?? action.pet_ids,
        meal_slots:
            draft.meal_slots ??
            action.meal_slots ??
            line?.meals.map((meal) => meal.slot) ??
            [],
        replaces: action.replaces,
    };
    if (action.rule !== undefined) payload.version = action.rule;
    if (draft.portions && draft.portions.length > 0 && action.rule === MENU_RULE) {
        const first = {
            food_type: draft.food_type ?? line?.food_type ?? "",
            quantity_per_meal:
                draft.quantity_per_meal ??
                line?.quantity_per_meal ??
                line?.meals[0]?.quantity ??
                0,
        };
        payload.portions = [first, ...draft.portions].map((portion) => ({
            food_type: portion.food_type,
            group_quantity: portion.quantity_per_meal,
        }));
    } else {
        if (draft.food_type !== undefined) payload.food_type = draft.food_type;
        if (draft.quantity_per_meal !== undefined) {
            payload.group_quantity = draft.quantity_per_meal;
        }
    }
    if (draft.note !== undefined) payload.notes = draft.note;
    if (draft.is_active !== undefined) payload.is_active = draft.is_active;
    return payload;
};

/** La feuille telle que la personne doit la voir : serveur + gestes en attente. */
export const applyPending = (sheet: Sheet, queue: PendingAction[]): Sheet => {
    if (queue.length === 0) return sheet;
    const lines = queue
        .filter(
            (action) => action.kind === "update" || action.date === sheet.date,
        )
        .reduce(
            (current, action) =>
                current.map((line) => applyToLine(line, action)),
            sheet.lines,
        );
    return { ...sheet, lines, totals: computeTotals(lines) };
};

export const applyAction = (sheet: Sheet, action: PendingAction): Sheet =>
    applyPending(sheet, [action]);

/** Clés des éléments encore en attente d'envoi, pour l'affichage. */
export const pendingKeys = (queue: PendingAction[]): Set<string> =>
    new Set(
        queue.map((action) =>
            action.kind === "update"
                ? `line:${action.line_id}`
                : `check:${action.line_id}:${action.slot}`,
        ),
    );
