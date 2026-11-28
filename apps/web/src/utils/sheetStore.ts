import type { LineDraft, Sheet, SheetLine } from "../types/sheet";
import { computeTotals, dailyQuantity, mealsFor } from "./sheet";

/**
 * Mémoire locale de la feuille : la dernière version connue (lisible sans réseau)
 * et la file des gestes faits sans réseau, à envoyer au retour du réseau.
 */
const SHEET_KEY = "gaston.feuille.derniere";
const QUEUE_KEY = "gaston.feuille.attente";

export interface CachedSheet {
    sheet: Sheet;
    savedAt: string;
}

export type PendingAction =
    | {
          kind: "check";
          line_id: number;
          meal: number;
          date: string;
          checked_at: string;
          by: string;
      }
    | { kind: "uncheck"; line_id: number; meal: number; date: string }
    | {
          kind: "update";
          line_id: number;
          patch: Partial<LineDraft> & { is_active?: boolean };
      };

const read = <T>(key: string): T | null => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
    } catch {
        return null;
    }
};

const write = (key: string, value: unknown): void => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // stockage plein ou indisponible : la feuille reste utilisable en ligne
    }
};

export const loadCachedSheet = (): CachedSheet | null =>
    read<CachedSheet>(SHEET_KEY);

export const saveCachedSheet = (sheet: Sheet): void =>
    write(SHEET_KEY, { sheet, savedAt: new Date().toISOString() });

export const clearSheetStore = (): void => {
    try {
        localStorage.removeItem(SHEET_KEY);
        localStorage.removeItem(QUEUE_KEY);
    } catch {
        // rien à faire
    }
};

export const loadQueue = (): PendingAction[] =>
    read<PendingAction[]>(QUEUE_KEY) ?? [];

export const saveQueue = (queue: PendingAction[]): void =>
    write(QUEUE_KEY, queue);

const sameMeal = (
    a: PendingAction,
    lineId: number,
    meal: number,
    date: string,
): boolean =>
    (a.kind === "check" || a.kind === "uncheck") &&
    a.line_id === lineId &&
    a.meal === meal &&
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
                    ? { ...existing, patch: { ...existing.patch, ...action.patch } }
                    : item,
            );
        }
        return [...queue, action];
    }

    const opposite = action.kind === "check" ? "uncheck" : "check";
    const pendingOpposite = queue.find(
        (item) =>
            item.kind === opposite &&
            sameMeal(item, action.line_id, action.meal, action.date),
    );
    if (pendingOpposite) {
        return queue.filter((item) => item !== pendingOpposite);
    }
    const duplicate = queue.some(
        (item) =>
            item.kind === action.kind &&
            sameMeal(item, action.line_id, action.meal, action.date),
    );
    return duplicate ? queue : [...queue, action];
};

/** Applique un geste à une ligne, comme le serveur le fera. */
const applyToLine = (line: SheetLine, action: PendingAction): SheetLine => {
    if (action.line_id !== line.id) return line;

    if (action.kind === "update") {
        const next = { ...line, ...action.patch };
        return {
            ...next,
            daily_quantity: dailyQuantity(next),
            meals: mealsFor(next.meals_per_day, line.meals),
        };
    }

    return {
        ...line,
        meals: line.meals.map((meal) => {
            if (meal.meal !== action.meal) return meal;
            if (action.kind === "uncheck") return { ...meal, check: null };
            return {
                ...meal,
                check: meal.check ?? { by: action.by, at: action.checked_at },
            };
        }),
    };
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
                : `check:${action.line_id}:${action.meal}`,
        ),
    );
