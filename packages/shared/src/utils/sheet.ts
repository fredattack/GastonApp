import type {
    Sheet,
    Food,
    FoodKind,
    FoodTotal,
    MealSlot,
    MenuDraft,
    SheetLine,
    SheetMeal,
    SheetSettings,
    SheetTotals,
} from "../types/sheet";

export const HOUSE_TIMEZONE = "Europe/Brussels";

export const DEFAULT_SETTINGS: SheetSettings = {
    screen: "sheet",
    order: [],
    merge_same_menu: true,
    group_by: "animal",
    sort: "manual",
    text_size: "normal",
    quantity_mode: "group",
    show_totals: true,
    show_checks: true,
    remind_unchecked: false,
    show_suspended: false,
};

export const MEAL_SLOTS: MealSlot[] = ["morning", "noon", "evening"];

export const SLOT_LABELS: Record<string, string> = {
    morning: "Matin",
    noon: "Midi",
    evening: "Soir",
};

export const STARTER_FOODS: Food[] = [
    { id: null, name: "Croquettes", brand: null, type: "croquettes", key: "croquettes" },
    { id: null, name: "Pâtée", brand: null, type: "patee", key: "patee" },
];

export const FOOD_KIND_LABELS: Record<FoodKind, string> = {
    croquettes: "Croquettes",
    patee: "Pâtée",
    autre: "Autre",
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Clé d'un aliment, la même que côté serveur : sans accent, en minuscules. */
export const foodKey = (foodType: string): string =>
    foodType
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "non-specifie";

export const guessFoodKind = (key: string): FoodKind => {
    if (/croquette|sec|dur|granule|foin/.test(key)) return "croquettes";
    if (/patee|mou|humide|boite|sachet|viande|thon/.test(key)) return "patee";
    return "autre";
};

const knownKinds = new Map<string, FoodKind>();

export const rememberFoodKinds = (foods: Pick<Food, "key" | "type">[]): void => {
    knownKinds.clear();
    foods.forEach((food) => knownKinds.set(food.key, food.type));
};

const TONES = { croquettes: "dur", patee: "mou", autre: "autre" } as const;

export const foodTone = (key: string): "dur" | "mou" | "autre" => {
    const name = key.split("|")[0];
    return TONES[knownKinds.get(name) ?? guessFoodKind(name)];
};

export const foodLabel = (food: Pick<Food, "name" | "brand">): string =>
    food.brand && !foodKey(food.name).includes(foodKey(food.brand))
        ? `${food.name} · ${food.brand}`
        : food.name;

export const groupFromPerPet = (perPet: number, pets: number): number =>
    round2(perPet * pets);

export const perPetFromGroup = (group: number, pets: number): number =>
    pets > 0 ? round2(group / pets) : group;

const toGrams = (quantity: number, unit: string): [number, string] => {
    const normalized = (unit || "g").trim().toLowerCase();
    if (["g", "gr", "gramme", "grammes"].includes(normalized)) return [quantity, "g"];
    if (["kg", "kilo", "kilos"].includes(normalized)) return [quantity * 1000, "g"];
    return [quantity, normalized];
};

const sumTotals = (
    lines: SheetLine[],
    quantityOf: (line: SheetLine) => number,
): SheetTotals => {
    const byFood = new Map<string, FoodTotal>();
    lines
        .filter((line) => line.is_active)
        .forEach((line) => {
            const [quantity, unit] = toGrams(quantityOf(line), line.unit);
            const key = unit === "g" ? line.food_key : `${line.food_key}|${unit}`;
            const current = byFood.get(key) ?? {
                key,
                food_type: line.food_type,
                unit,
                quantity: 0,
            };
            byFood.set(key, { ...current, quantity: current.quantity + quantity });
        });
    const list = [...byFood.values()]
        .map((total) => ({ ...total, quantity: round2(total.quantity) }))
        .sort((a, b) => b.quantity - a.quantity);
    return {
        by_food: list,
        all: round2(
            list
                .filter((total) => total.unit === "g")
                .reduce((sum, total) => sum + total.quantity, 0),
        ),
    };
};

export const dailyQuantity = (line: Pick<SheetLine, "meals">): number =>
    round2(line.meals.reduce((sum, meal) => sum + Number(meal.quantity), 0));

/** Totaux du jour par aliment, sur les lignes actives seulement. */
export const computeTotals = (lines: SheetLine[]): SheetTotals =>
    sumTotals(lines, (line) => dailyQuantity(line));

/** Le repas d'une ligne pour un moment de la journée, s'il y en a un. */
export const mealForSlot = (
    line: SheetLine,
    slot: MealSlot,
): SheetMeal | null => line.meals.find((meal) => meal.slot === slot) ?? null;

/** Applique une saisie à une ligne, comme le serveur le fera. */
export const applyDraft = (
    line: SheetLine,
    draft: Partial<MenuDraft>,
): SheetLine => {
    const slots = draft.meal_slots ?? line.meals.map((meal) => meal.slot);
    const meals = MEAL_SLOTS.filter((slot) => slots.includes(slot)).map((slot) => {
        const existing = mealForSlot(line, slot);
        return {
            slot,
            label: SLOT_LABELS[slot],
            quantity:
                draft.quantity_per_meal ??
                existing?.quantity ??
                line.quantity_per_meal ??
                line.meals[0]?.quantity ??
                0,
            schedule_ids: existing?.schedule_ids ?? [],
            total: existing?.total ?? line.pet_ids.length,
            done: existing?.done ?? 0,
            check: existing?.check ?? null,
        };
    });
    const quantities = [...new Set(meals.map((meal) => meal.quantity))];
    const foodType = draft.food_type ?? line.food_type;
    const next: SheetLine = {
        ...line,
        food_type: foodType,
        food_key: foodKey(foodType),
        note: draft.note === undefined ? line.note : draft.note,
        is_active: draft.is_active ?? line.is_active,
        meals,
        meals_per_day: meals.length,
        quantity_per_meal: quantities.length === 1 ? quantities[0] : null,
    };
    return { ...next, daily_quantity: dailyQuantity(next) };
};

/** « 1180 g », « 7,5 g » : virgule décimale, pas de zéro inutile. */
export const formatGrams = (grams: number, decimals = 2): string =>
    `${new Intl.NumberFormat("fr-BE", {
        maximumFractionDigits: decimals,
        useGrouping: false,
    }).format(grams)}\u00a0g`;

/** « 2 × 220 g », « 160 g » pour un seul repas, ou la quantité du repas montré si les repas diffèrent. */
export const formatRation = (
    line: Pick<SheetLine, "meals" | "quantity_per_meal">,
    slot?: MealSlot,
): string => {
    if (line.quantity_per_meal === null) {
        const meal =
            line.meals.find((item) => item.slot === slot) ?? line.meals[0];
        return formatGrams(meal?.quantity ?? 0);
    }
    return line.meals.length > 1
        ? `${line.meals.length}\u00a0×\u00a0${formatGrams(line.quantity_per_meal)}`
        : formatGrams(line.quantity_per_meal);
};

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
        sorted.sort(
            (a, b) => a.position - b.position || a.id.localeCompare(b.id),
        );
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

/** Les repas présents sur la feuille, dans l'ordre de la journée. */
export const slotsOf = (lines: SheetLine[]): MealSlot[] => {
    const present = new Set<MealSlot>();
    lines
        .filter((line) => line.is_active)
        .forEach((line) => line.meals.forEach((meal) => present.add(meal.slot)));
    return MEAL_SLOTS.filter((slot) => present.has(slot));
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
        return computeTotals(active).by_food.map((total) => {
            const members = active.filter(
                (line) =>
                    (toGrams(0, line.unit)[1] === "g"
                        ? line.food_key
                        : `${line.food_key}|${toGrams(0, line.unit)[1]}`) === total.key,
            );
            return {
                key: total.key,
                title: total.food_type,
                slot: null,
                lines: members,
                totals: computeTotals(members),
            };
        });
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
                totals: sumTotals(
                    members,
                    (line) => Number(mealForSlot(line, slot)?.quantity ?? 0),
                ),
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

/** « 2026-12-29 » à l'heure de la maison. */
export const dayKey = (date: Date): string =>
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

/** « sam. 28 nov. », pour les écrans étroits */
export const formatShortDate = (iso: string): string =>
    new Intl.DateTimeFormat("fr-BE", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: HOUSE_TIMEZONE,
    }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));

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
    return Number.isFinite(value) && value >= 0 ? round2(value) : null;
};

export const gramsToText = (grams: number): string =>
    String(round2(grams)).replace(".", ",");

/** Applique un pas (+5, -10...) sans jamais passer sous zéro. */
export const stepGrams = (text: string, step: number): string =>
    gramsToText(Math.max(0, (parseGrams(text) ?? 0) + step));

/** Heure (de la maison) à partir de laquelle un repas non coché mérite un rappel. */
export const REMINDER_HOURS: Record<MealSlot, number> = {
    morning: 9.5,
    noon: 13.5,
    evening: 19.5,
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
    const due = MEAL_SLOTS.filter((slot) => hour >= REMINDER_HOURS[slot]).reverse();

    const found = due
        .map((slot) => ({
            slot,
            missing: lines
                .filter((line) => line.is_active)
                .flatMap((line) => line.meals)
                .filter((meal) => meal.slot === slot && !meal.check && !meal.check_with).length,
        }))
        .find((item) => item.missing > 0);

    if (!found) return null;

    const names: Record<MealSlot, string> = {
        morning: "du matin",
        noon: "de midi",
        evening: "du soir",
    };
    return {
        ...found,
        message:
            found.missing === 1
                ? `Le repas ${names[found.slot]} n'est pas coché pour 1 ligne.`
                : `Le repas ${names[found.slot]} n'est pas coché pour ${found.missing} lignes.`,
    };
};

export const scheduleIdsOf = (line: SheetLine): number[] => [
    ...new Set([
        ...(line.schedule_ids ?? []),
        ...line.meals.flatMap((meal) => meal.schedule_ids),
    ]),
];

/** Range les lignes selon un ordre d'animaux : une ligne prend la place de son premier animal. */
export const linesInPetOrder = (lines: SheetLine[], petIds: number[]): SheetLine[] => {
    const rank = new Map(petIds.map((id, index) => [id, index]));
    const placeOf = (line: SheetLine) =>
        Math.min(...line.pet_ids.map((id) => rank.get(id) ?? petIds.length));
    return [...lines]
        .sort((a, b) => placeOf(a) - placeOf(b) || a.position - b.position || a.id.localeCompare(b.id))
        .map((line, index) => ({ ...line, position: index + 1 }));
};

export interface MealFoods {
    pet: string;
    slot: MealSlot;
    foods: string[];
}

/** Les aliments déjà donnés à ces animaux à ces repas, hors lignes suspendues et hors ligne modifiée. */
export const mealFoods = (
    lines: SheetLine[],
    petIds: number[],
    slots: MealSlot[],
    pets: { id: number; name: string }[],
    exceptLineId?: string,
): MealFoods[] =>
    petIds.flatMap((petId) =>
        slots.flatMap((slot) => {
            const foods = lines
                .filter(
                    (line) =>
                        line.is_active &&
                        line.id !== exceptLineId &&
                        line.pet_ids.includes(petId) &&
                        line.meals.some((meal) => meal.slot === slot),
                )
                .map((line) => line.food_type);
            if (foods.length === 0) return [];
            return [
                {
                    pet: pets.find((pet) => pet.id === petId)?.name ?? String(petId),
                    slot,
                    foods: [...new Set(foods)],
                },
            ];
        }),
    );

export const addedFoodsNotice = (existing: MealFoods[], added: string[]): string | null => {
    if (existing.length === 0 || added.length === 0) return null;
    const addedKeys = added.map(foodKey);
    const already = existing.filter((item) =>
        item.foods.some((food) => addedKeys.includes(foodKey(food))),
    );
    const plain = (food: string) => `« ${food} »`;
    const facts = existing
        .map(
            (item) =>
                `${item.pet} a déjà ${item.foods.map(plain).join(" et ")} au ${SLOT_LABELS[item.slot].toLowerCase()}`,
        )
        .join(", ");
    const news = added.map(plain).join(" et ");
    const then =
        already.length > 0
            ? `${news} y ${added.length > 1 ? "sont" : "est"} : sa quantité sera remplacée là où l'aliment est déjà.`
            : `${news} s'y ${added.length > 1 ? "ajouteront" : "ajoutera"}. Pour remplacer, modifiez ce menu.`;
    return `${facts} : ${then}`;
};

/** D-69 : un aliment déjà donné au même repas, sur une autre ligne, ne se rajoute pas par une modification. */
export const foodTakenElsewhere = (
    existing: MealFoods[],
    foods: string[],
): string | null => {
    const keys = foods.map(foodKey);
    for (const item of existing) {
        const taken = item.foods.find((food) => keys.includes(foodKey(food)));
        if (taken) {
            return `${item.pet} a déjà « ${taken} » au ${SLOT_LABELS[item.slot].toLowerCase()}. Pour changer sa quantité, modifiez cette ligne-là.`;
        }
    }
    return null;
};

/** L'identifiant serveur porte l'état (« :a », « :s ») : comme clé React, il recréerait la ligne et fermerait son menu. */
export const rowKeys = (lines: SheetLine[]): Map<string, string> => {
    const stable = (line: SheetLine) => line.id.replace(/:[as]$/, "");
    const counts = new Map<string, number>();
    lines.forEach((line) => counts.set(stable(line), (counts.get(stable(line)) ?? 0) + 1));
    return new Map(
        lines.map((line) => [line.id, counts.get(stable(line)) === 1 ? stable(line) : line.id]),
    );
};

export const defaultSlotOf = (
    currentSlot: MealSlot | undefined,
    slots: MealSlot[],
): MealSlot => {
    if (!currentSlot) return "morning";
    if (slots.includes(currentSlot)) return currentSlot;
    if (currentSlot === "noon" && slots.includes("morning")) return "morning";
    return slots[slots.length - 1] ?? "morning";
};

export const slotProgressOf = (
    lines: SheetLine[],
    slot: MealSlot,
): { total: number; done: number } => {
    const meals = lines
        .filter((line) => line.is_active)
        .flatMap((line) =>
            line.meals.filter((meal) => meal.slot === slot && !meal.check_with),
        );
    return { total: meals.length, done: meals.filter((meal) => meal.check).length };
};

export const yesterdayOf = (today: string): string => {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
};

/** Le repas en cours, avec les mêmes heures que l'API. */
export const slotAt = (now: Date): MealSlot => {
    const hour = houseHour(now);
    if (hour < 11) return "morning";
    return hour < 16 ? "noon" : "evening";
};

/**
 * La feuille d'un jour passé, remise à zéro pour aujourd'hui : mêmes menus, rien de donné.
 * Sans réseau, les coches d'hier ne doivent jamais passer pour celles du jour.
 */
export const sheetForNewDay = (sheet: Sheet, now: Date): Sheet => {
    const date = dayKey(now);
    const care = sheet.care && {
        morning: sheet.care.morning,
        noon: sheet.care.noon,
        evening: sheet.care.evening,
    };
    if (care) {
        MEAL_SLOTS.forEach((slot) => {
            care[slot] = (care[slot] ?? [])
                .filter((item) => !item.ends_on || item.ends_on.slice(0, 10) >= date)
                .map((item) => ({ ...item, done: false, not_taken: false, dose_id: null, given_by: null, given_at: null }));
        });
    }
    return {
        ...sheet,
        date,
        current_slot: slotAt(now),
        lines: sheet.lines.map((line) => ({
            ...line,
            meals: line.meals.map((meal) => ({
                ...meal,
                check: null,
                done: 0,
                ...(meal.pets && {
                    pets: meal.pets.map((pet) => ({ ...pet, done: false, unfinished: false, log_id: null, reminder_id: null })),
                }),
            })),
        })),
        leftover_reminders: [],
        leftover_proposals: [],
        ...(care && { care }),
    };
};
