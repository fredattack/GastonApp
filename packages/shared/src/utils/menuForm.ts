import type {
    Container,
    Food,
    FoodPackages,
    MealSlot,
    MenuChange,
    MenuDraft,
    MenuPortion,
    QuantityMode,
    SheetLine,
    SheetPet,
} from "../types/sheet";
import {
    addedFoodsNotice,
    foodKey,
    foodTakenElsewhere,
    formatGrams,
    gramsToText,
    groupFromPerPet,
    guessFoodKind,
    MEAL_SLOTS,
    mealFoods,
    parseGrams,
    perPetFromGroup,
    SLOT_LABELS,
} from "./sheet";

/** Les règles du formulaire de menu, sans écran : le web et l'application mobile calculent la même chose. */

const SHOWN_FOODS = 10;

export interface PackagesDraft {
    label: Container;
    sizes: string[];
}

export const EMPTY_PACKAGES: PackagesDraft = { label: "boîte", sizes: [""] };

export const draftOf = (packages: FoodPackages | null | undefined): PackagesDraft =>
    packages ? { label: packages.label, sizes: packages.sizes.map((size) => String(size)) } : EMPTY_PACKAGES;

export const packagesOf = (draft: PackagesDraft): FoodPackages | null => {
    const sizes = draft.sizes
        .map((size) => parseGrams(size))
        .filter((size): size is number => size !== null && size >= 1 && size <= 50000)
        .map((size) => Math.round(size));
    return sizes.length > 0 ? { label: draft.label, sizes: [...new Set(sizes)].sort((a, b) => a - b) } : null;
};

export const digitsOnly = (text: string): string => text.replace(/[^0-9.,]/g, "");

/** Le catalogue, avec l'aliment du menu ouvert même s'il n'y est plus. */
export const foodsWith = (catalog: Food[], source?: SheetLine): Food[] =>
    !source || catalog.some((item) => item.key === source.food_key)
        ? catalog
        : [
              ...catalog,
              { id: null, name: source.food_type, brand: null, type: guessFoodKind(source.food_key), key: source.food_key },
          ];

export const searchFoods = (foods: Food[], search: string, selected: string) => {
    const wanted = foodKey(search);
    const matches =
        search.trim() === "" ? foods : foods.filter((item) => foodKey(`${item.name} ${item.brand ?? ""}`).includes(wanted));
    const shown = matches.slice(0, SHOWN_FOODS).concat(matches.slice(SHOWN_FOODS).filter((item) => item.key === selected));
    return {
        shown,
        none: matches.length === 0,
        hidden: matches.length - shown.length,
        exactMatch: foods.some((item) => item.key === wanted),
    };
};

export const startingGrams = (source: SheetLine | undefined, forOnePet: boolean, mode: QuantityMode): string => {
    if (!source) return "";
    const forGroup = source.quantity_per_meal ?? source.meals[0]?.quantity ?? 0;
    return gramsToText(
        !forOnePet && source.pet_ids.length > 1 && mode === "pet"
            ? (source.quantity_per_pet ?? perPetFromGroup(forGroup, source.pet_ids.length))
            : forGroup,
    );
};

export interface MenuFormInput {
    petIds: number[];
    /** Un nouvel animal est en train d'être ajouté avec le menu. */
    withNewPet: boolean;
    forOnePet: boolean;
    slots: MealSlot[];
    mode: QuantityMode;
    grams: string;
    /** Nom de l'aliment choisi ou tapé ; vide s'il manque. */
    foodType: string;
    extras: { food: string; grams: string }[];
    foods: Food[];
    note: string;
    /** Le menu à modifier ; absent pour un nouveau. */
    line?: SheetLine;
    existing: SheetLine[];
    pets: SheetPet[];
}

export interface MenuFormResult {
    petCount: number;
    several: boolean;
    perPet: boolean;
    groupQuantity: number | null;
    eachQuantity: number | null;
    errors: { pets: string | null; slots: string | null; grams: string | null; food: string | null; extras: string | null };
    /** Un aliment déjà présent à ce repas : à dire tout de suite, et cela bloque l'envoi. */
    taken: string | null;
    notice: string | null;
    /** Le menu à enregistrer, vide tant qu'il reste quelque chose à corriger. */
    draft: MenuDraft | null;
}

const extrasErrorOf = (names: string[], quantities: (number | null)[], foodType: string): string | null => {
    if (names.some((name) => name === "")) return "Choisissez l'aliment de chaque ligne ajoutée.";
    if (quantities.some((quantity) => quantity === null)) return "Indiquez les grammes de chaque aliment ajouté.";
    return new Set([foodKey(foodType), ...names.map(foodKey)]).size !== names.length + 1
        ? "Le même aliment apparaît deux fois dans ce repas."
        : null;
};

export const evaluateMenu = (input: MenuFormInput): MenuFormResult => {
    const { petIds, foodType, line, foods } = input;
    const quantity = parseGrams(input.grams);
    const petCount = petIds.length + (input.withNewPet ? 1 : 0);
    const several = !input.forOnePet && petCount > 1;
    const perPet = several && input.mode === "pet";
    const toGroup = (value: number): number => (perPet ? groupFromPerPet(value, petCount) : value);
    const groupQuantity = quantity === null ? null : toGroup(quantity);

    const extraFoods = input.extras.map((extra) => foods.find((item) => item.key === extra.food)?.name ?? "");
    const extraQuantities = input.extras.map((extra) => {
        const value = parseGrams(extra.grams);
        return value === null || value <= 0 ? null : toGroup(value);
    });
    const slots = MEAL_SLOTS.filter((slot) => input.slots.includes(slot));
    const namedExtras = extraFoods.filter((name) => name !== "");
    const present = mealFoods(input.existing, line ? line.pet_ids : petIds, slots, input.pets, line?.id);
    const errors = {
        pets: petCount === 0 ? "Indiquez qui mange." : null,
        slots: slots.length === 0 ? "Choisissez au moins un repas." : null,
        grams: quantity === null ? "Indiquez les grammes par repas." : null,
        food: foodType === "" ? "Indiquez l'aliment." : null,
        extras: extrasErrorOf(extraFoods, extraQuantities, foodType),
    };
    const taken = line
        ? foodTakenElsewhere(present, [...(foodKey(foodType) !== line.food_key ? [foodType] : []), ...namedExtras])
        : null;
    const portions: MenuPortion[] = extraFoods.map((food, index) => ({
        food_type: food,
        quantity_per_meal: extraQuantities[index] ?? 0,
    }));
    const note = input.note.trim();
    const complete = groupQuantity !== null && !taken && Object.values(errors).every((error) => error === null);

    return {
        petCount,
        several,
        perPet,
        groupQuantity,
        eachQuantity: groupQuantity === null ? null : perPetFromGroup(groupQuantity, petCount),
        errors,
        taken,
        notice: line ? null : addedFoodsNotice(present, [foodType, ...extraFoods].filter((name) => name !== "")),
        draft: complete
            ? {
                  pet_ids: petIds,
                  meal_slots: slots,
                  food_type: foodType,
                  quantity_per_meal: groupQuantity,
                  note: note === "" ? null : note,
                  ...(portions.length > 0 ? { portions } : {}),
              }
            : null,
    };
};

const FIELD_LABELS: Record<string, string> = {
    quantity: "Quantité",
    food_type: "Aliment",
    notes: "Note",
    unit: "Unité",
    meal_slot: "Repas",
};

export const describeChange = (change: MenuChange): string => {
    const meal = change.meal_slot ? ` (${SLOT_LABELS[change.meal_slot].toLowerCase()})` : "";
    if (change.field === "created") return `Menu créé${meal} : ${change.new_value ?? ""}`;
    if (change.field === "is_active") return change.new_value === "1" ? `Menu repris${meal}` : `Menu suspendu${meal}`;
    const show = (value: string | null): string => {
        if (value === null || value === "") return "rien";
        return change.field === "quantity" ? formatGrams(Number(value)) : value;
    };
    return `${FIELD_LABELS[change.field] ?? change.field}${meal} : ${show(change.old_value)} → ${show(change.new_value)}`;
};
