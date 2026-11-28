import type {
    FoodType,
    MealSlot,
    SheetLine,
    SheetMeal,
    SheetSettings,
    SheetTotals,
} from "../types/sheet";

export const HOUSE_TIMEZONE = "Europe/Brussels";

export const DEFAULT_SETTINGS: SheetSettings = {
    group_by: "animal",
    sort: "manual",
    text_size: "normal",
    show_totals: true,
    show_checks: true,
    remind_unchecked: false,
};

export const FOOD_LABELS: Record<FoodType, { short: string; long: string }> = {
    dur: { short: "dur", long: "Croquettes" },
    mou: { short: "mou", long: "Pâtée" },
};

export const SLOT_LABELS: Record<string, string> = {
    matin: "Matin",
    midi: "Midi",
    soir: "Soir",
    jour: "Dans la journée",
};

const SLOT_ORDER = ["matin", "midi", "soir", "jour"];

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Les repas d'une ligne, déduits du nombre de repas par jour (comme le serveur). */
export const mealsFor = (
    mealsPerDay: number,
    existing: SheetMeal[] = [],
): SheetMeal[] =>
    Array.from({ length: mealsPerDay }, (_, index) => {
        const meal = index + 1;
        let slot: MealSlot = `repas-${meal}`;
        if (mealsPerDay === 1) slot = "jour";
        else if (mealsPerDay === 2) slot = meal === 1 ? "matin" : "soir";
        else if (mealsPerDay === 3) slot = ["matin", "midi", "soir"][index];
        return {
            meal,
            slot,
            label: SLOT_LABELS[slot] ?? `Repas ${meal}`,
            check: existing.find((item) => item.meal === meal)?.check ?? null,
        };
    });

export const dailyQuantity = (
    line: Pick<SheetLine, "meals_per_day" | "quantity_per_meal">,
): number => round1(line.meals_per_day * line.quantity_per_meal);

/** Totaux du jour par type, sur les lignes actives seulement. */
export const computeTotals = (lines: SheetLine[]): SheetTotals => {
    const totals = { dur: 0, mou: 0, all: 0 };
    lines
        .filter((line) => line.is_active)
        .forEach((line) => {
            totals[line.food_type] += dailyQuantity(line);
        });
    totals.dur = round1(totals.dur);
    totals.mou = round1(totals.mou);
    totals.all = round1(totals.dur + totals.mou);
    return totals;
};

/** « 1180 g », « 7,5 g » : virgule décimale, pas de zéro inutile. */
export const formatGrams = (grams: number): string =>
    `${new Intl.NumberFormat("fr-BE", {
        maximumFractionDigits: 1,
        useGrouping: false,
    }).format(grams)}\u00a0g`;

/** « 2 × 220 g » ou « 160 g » pour un seul repas. */
export const formatRation = (
    line: Pick<SheetLine, "meals_per_day" | "quantity_per_meal">,
): string =>
    line.meals_per_day > 1
        ? `${line.meals_per_day}\u00a0×\u00a0${formatGrams(line.quantity_per_meal)}`
        : formatGrams(line.quantity_per_meal);

export const sortLines = (
    lines: SheetLine[],
    sort: SheetSettings["sort"],
): SheetLine[] => {
    const sorted = [...lines];
    if (sort === "alpha") {
        sorted.sort((a, b) =>
            a.label.localeCompare(b.label, "fr", {
                numeric: true,
                sensitivity: "base",
            }),
        );
    } else if (sort === "quantity") {
        sorted.sort((a, b) => dailyQuantity(b) - dailyQuantity(a));
    } else {
        sorted.sort((a, b) => a.position - b.position || a.id - b.id);
    }
    return sorted;
};

export interface SheetGroup {
    key: string;
    title: string | null;
    /** Moment de la journée imposé par le groupe (regroupement par repas). */
    slot: MealSlot | null;
    lines: SheetLine[];
    totals: SheetTotals;
}

/** Les moments de la journée présents sur la feuille, dans l'ordre. */
export const slotsOf = (lines: SheetLine[]): MealSlot[] => {
    const present = new Set<string>();
    lines
        .filter((line) => line.is_active)
        .forEach((line) => line.meals.forEach((meal) => present.add(meal.slot)));
    return [...present].sort((a, b) => {
        const ia = SLOT_ORDER.indexOf(a);
        const ib = SLOT_ORDER.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });
};

/** Totaux d'un seul repas (une fois la quantité par repas) pour un groupe « par repas ». */
const mealTotals = (lines: SheetLine[]): SheetTotals => {
    const totals = { dur: 0, mou: 0, all: 0 };
    lines.forEach((line) => {
        totals[line.food_type] += line.quantity_per_meal;
    });
    totals.dur = round1(totals.dur);
    totals.mou = round1(totals.mou);
    totals.all = round1(totals.dur + totals.mou);
    return totals;
};

/** Range les lignes actives selon les réglages de la personne. */
export const groupLines = (
    lines: SheetLine[],
    settings: SheetSettings,
): SheetGroup[] => {
    const active = sortLines(
        lines.filter((line) => line.is_active),
        settings.sort,
    );

    if (settings.group_by === "type") {
        return (["dur", "mou"] as FoodType[])
            .map((type) => {
                const members = active.filter((line) => line.food_type === type);
                return {
                    key: type,
                    title: FOOD_LABELS[type].long,
                    slot: null,
                    lines: members,
                    totals: computeTotals(members),
                };
            })
            .filter((group) => group.lines.length > 0);
    }

    if (settings.group_by === "meal") {
        return slotsOf(active).map((slot) => {
            const members = active.filter((line) =>
                line.meals.some((meal) => meal.slot === slot),
            );
            return {
                key: slot,
                title: SLOT_LABELS[slot] ?? slot,
                slot,
                lines: members,
                totals: mealTotals(members),
            };
        });
    }

    return [
        {
            key: "all",
            title: null,
            slot: null,
            lines: active,
            totals: computeTotals(active),
        },
    ];
};

/**
 * Le repas d'une ligne à montrer pour un moment de la journée.
 * Une ligne « une fois par jour » montre sa coche du jour quel que soit le moment.
 */
export const mealForSlot = (
    line: SheetLine,
    slot: MealSlot,
): SheetMeal | null =>
    line.meals.find((meal) => meal.slot === slot) ??
    line.meals.find((meal) => meal.slot === "jour") ??
    null;

/** « 7 h 40 » à l'heure de la maison. */
export const formatTime = (iso: string): string => {
    const parts = new Intl.DateTimeFormat("fr-BE", {
        hour: "numeric",
        minute: "2-digit",
        hour12: false,
        timeZone: HOUSE_TIMEZONE,
    }).formatToParts(new Date(iso));
    const hour = parts.find((part) => part.type === "hour")?.value ?? "";
    const minute = parts.find((part) => part.type === "minute")?.value ?? "";
    return `${Number(hour)}\u00a0h\u00a0${minute}`;
};

const dayKey = (date: Date): string =>
    new Intl.DateTimeFormat("fr-CA", { timeZone: HOUSE_TIMEZONE }).format(date);

/** « aujourd'hui », « hier », sinon « mardi 24 novembre ». */
export const formatDay = (iso: string, now: Date = new Date()): string => {
    const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
    const today = dayKey(now);
    const yesterday = dayKey(new Date(now.getTime() - 24 * 3600 * 1000));
    const key = dayKey(date);
    if (key === today) return "aujourd'hui";
    if (key === yesterday) return "hier";
    return new Intl.DateTimeFormat("fr-BE", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: HOUSE_TIMEZONE,
    }).format(date);
};

/** « samedi 28 novembre » */
export const formatLongDate = (iso: string): string =>
    new Intl.DateTimeFormat("fr-BE", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: HOUSE_TIMEZONE,
    }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));

/** Saisie au pavé : chiffres et une virgule, une décimale au plus. */
export const pressKey = (
    current: string,
    key: string,
    fresh: boolean,
): string => {
    if (key === "back") {
        if (fresh) return "";
        return current.slice(0, -1);
    }
    if (key === ",") {
        if (fresh || current === "") return "0,";
        return current.includes(",") ? current : `${current},`;
    }
    const base = fresh || current === "0" ? "" : current;
    const [whole, decimals] = base.split(",");
    if (decimals !== undefined && decimals.length >= 1) return base;
    if (decimals === undefined && whole.length >= 5) return base;
    return `${base}${key}`;
};

export const parseGrams = (text: string): number | null => {
    if (text.trim() === "") return null;
    const value = Number(text.replace(",", "."));
    return Number.isFinite(value) && value >= 0 ? round1(value) : null;
};

export const gramsToText = (grams: number): string =>
    String(round1(grams)).replace(".", ",");

/** Applique un pas (+5, -10...) sans jamais passer sous zéro. */
export const stepGrams = (text: string, step: number): string =>
    gramsToText(Math.max(0, (parseGrams(text) ?? 0) + step));

/** Heure (de la maison) à partir de laquelle un repas non coché mérite un rappel. */
export const REMINDER_HOURS: Record<string, number> = {
    matin: 9.5,
    midi: 13.5,
    soir: 19.5,
};

const houseHour = (now: Date): number => {
    const parts = new Intl.DateTimeFormat("fr-BE", {
        hour: "numeric",
        minute: "2-digit",
        hour12: false,
        timeZone: HOUSE_TIMEZONE,
    }).formatToParts(now);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
    const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
    return (hour % 24) + minute / 60;
};

export interface DueReminder {
    slot: MealSlot;
    missing: number;
    message: string;
}

/**
 * Le rappel à afficher, s'il y en a un : le dernier repas dont l'heure est passée
 * et qui a encore des lignes non cochées. Un seul rappel à la fois.
 */
export const dueReminder = (
    lines: SheetLine[],
    now: Date = new Date(),
): DueReminder | null => {
    const hour = houseHour(now);
    const due = Object.entries(REMINDER_HOURS)
        .filter(([, limit]) => hour >= limit)
        .map(([slot]) => slot)
        .reverse();

    const found = due
        .map((slot) => ({
            slot,
            missing: lines
                .filter((line) => line.is_active)
                .flatMap((line) => line.meals)
                .filter((meal) => meal.slot === slot && !meal.check).length,
        }))
        .find((item) => item.missing > 0);

    if (!found) return null;

    const names: Record<string, string> = {
        matin: "du matin",
        midi: "de midi",
        soir: "du soir",
    };
    return {
        ...found,
        message:
            found.missing === 1
                ? `Le repas ${names[found.slot]} n'est pas coché pour 1 ligne.`
                : `Le repas ${names[found.slot]} n'est pas coché pour ${found.missing} lignes.`,
    };
};
