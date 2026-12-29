import React, { useEffect, useMemo, useState } from "react";
import {
    ArrowDown,
    ArrowUp,
    MagnifyingGlass,
    Pause,
    Play,
    Plus,
    X,
} from "@phosphor-icons/react";
import type {
    Food,
    FoodKind,
    MealSlot,
    MenuChange,
    MenuDraft,
    MenuPortion,
    QuantityMode,
    SheetLine,
    SheetPet,
} from "@gastonapp/shared/types/sheet";
import {
    FOOD_KIND_LABELS,
    MEAL_SLOTS,
    SLOT_LABELS,
    foodKey,
    foodLabel,
    formatDay,
    formatGrams,
    formatTime,
    gramsToText,
    groupFromPerPet,
    guessFoodKind,
    parseGrams,
    perPetFromGroup,
    addedFoodsNotice,
    foodTakenElsewhere,
    mealFoods,
} from "@gastonapp/shared/utils/sheet";
import BottomSheet from "./BottomSheet";
import PackagesField, { EMPTY_PACKAGES, packagesOf, type PackagesDraft } from "./PackagesField";
import Segmented from "./Segmented";
import { useFoods } from "../../hooks/useFoods";

export interface NewPet {
    name: string;
    species: string;
}

interface LineEditorProps {
    /** Ligne à modifier ; absente pour un nouveau menu. */
    line?: SheetLine;
    template?: SheetLine;
    /** Les lignes de la feuille, pour dire quels aliments ces repas ont déjà. */
    existing?: SheetLine[];
    /** Les animaux du foyer. */
    pets: SheetPet[];
    forPet?: SheetPet;
    quantityMode?: QuantityMode;
    onQuantityMode?: (mode: QuantityMode) => void;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onClose: () => void;
    onSave: (draft: MenuDraft, newPet?: NewPet) => void;
    onMove?: (direction: -1 | 1) => void;
    onToggleActive?: () => void;
    loadChanges?: (scheduleIds: number[]) => Promise<MenuChange[]>;
}

const FIELD_LABELS: Record<string, string> = {
    quantity: "Quantité",
    food_type: "Aliment",
    notes: "Note",
    unit: "Unité",
    meal_slot: "Repas",
};

const NEW_FOOD = "";
const SHOWN_FOODS = 10;
const FOOD_KINDS: FoodKind[] = ["croquettes", "patee", "autre"];

const SPECIES = [
    { value: "dog", label: "Chien" },
    { value: "cat", label: "Chat" },
    { value: "other", label: "Autre" },
];

const describeChange = (change: MenuChange): string => {
    const meal = change.meal_slot
        ? ` (${SLOT_LABELS[change.meal_slot].toLowerCase()})`
        : "";
    if (change.field === "created") {
        return `Menu créé${meal} : ${change.new_value ?? ""}`;
    }
    if (change.field === "is_active") {
        return change.new_value === "1"
            ? `Menu repris${meal}`
            : `Menu suspendu${meal}`;
    }
    const show = (value: string | null): string => {
        if (value === null || value === "") return "rien";
        if (change.field === "quantity") return formatGrams(Number(value));
        return value;
    };
    return `${FIELD_LABELS[change.field] ?? change.field}${meal} : ${show(change.old_value)} → ${show(change.new_value)}`;
};

const inputClass =
    "mt-1 block min-h-[48px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none";

const actionClass =
    "flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-feuille-line px-3 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge disabled:opacity-40";

const chipClass = (on: boolean): string =>
    `min-h-[44px] rounded-full border-2 px-3.5 text-base font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-1 ${
        on
            ? "border-feuille-sauge bg-feuille-sauge text-white"
            : "border-feuille-line bg-white text-feuille-ink"
    }`;

/**
 * Ajouter ou modifier un menu depuis la feuille : quels animaux, à quels repas,
 * combien, de quoi. Ce sont les menus eux-mêmes qui sont écrits.
 */
const LineEditor: React.FC<LineEditorProps> = ({
    line,
    template,
    existing = [],
    pets,
    forPet,
    quantityMode = "group",
    onQuantityMode,
    canMoveUp,
    canMoveDown,
    onClose,
    onSave,
    onMove,
    onToggleActive,
    loadChanges,
}) => {
    const source = line ?? template;
    const [petIds, setPetIds] = useState<number[]>(
        forPet ? [forPet.id] : (source?.pet_ids ?? []),
    );
    const [newName, setNewName] = useState("");
    const [newSpecies, setNewSpecies] = useState("dog");
    const [adding, setAdding] = useState(
        !forPet && !line && pets.length === 0,
    );
    const [slots, setSlots] = useState<MealSlot[]>(
        source ? source.meals.map((meal) => meal.slot) : ["morning", "evening"],
    );
    const [mode, setMode] = useState<QuantityMode>(quantityMode);
    const [grams, setGrams] = useState(() => {
        if (!source) return "";
        const forGroup = source.quantity_per_meal ?? source.meals[0]?.quantity ?? 0;
        const several = !forPet && source.pet_ids.length > 1;
        return gramsToText(
            several && quantityMode === "pet"
                ? (source.quantity_per_pet ?? perPetFromGroup(forGroup, source.pet_ids.length))
                : forGroup,
        );
    });
    const [gramsTyped, setGramsTyped] = useState(false);
    const { foods: catalog, add: addFood } = useFoods();
    const foods = useMemo<Food[]>(() => {
        if (!source || catalog.some((item) => item.key === source.food_key)) return catalog;
        return [
            ...catalog,
            {
                id: null,
                name: source.food_type,
                brand: null,
                type: guessFoodKind(source.food_key),
                key: source.food_key,
            },
        ];
    }, [catalog, source]);
    const [food, setFood] = useState<string>(source ? source.food_key : "croquettes");
    const [search, setSearch] = useState("");
    const [otherFood, setOtherFood] = useState("");
    const [brand, setBrand] = useState("");
    const [kind, setKind] = useState<FoodKind | null>(null);
    const [packDraft, setPackDraft] = useState<PackagesDraft | null>(null);
    const [saving, setSaving] = useState(false);
    const [note, setNote] = useState(source?.note ?? "");
    const [tried, setTried] = useState(false);
    const [changes, setChanges] = useState<MenuChange[] | null>(null);
    const [extras, setExtras] = useState<{ id: number; food: string; grams: string }[]>([]);
    const [nextExtra, setNextExtra] = useState(1);

    useEffect(() => {
        let alive = true;
        const ids = line?.schedule_ids ?? [];
        if (line && loadChanges && ids.length > 0) {
            loadChanges(ids)
                .then((items) => alive && setChanges(items))
                .catch(() => alive && setChanges([]));
        }
        return () => {
            alive = false;
        };
    }, [line, loadChanges]);

    const toggle = <T,>(list: T[], value: T): T[] =>
        list.includes(value)
            ? list.filter((item) => item !== value)
            : [...list, value];

    const quantity = parseGrams(grams);
    const typedPet = adding && newName.trim() !== "";
    const petCount = petIds.length + (typedPet ? 1 : 0);
    const several = !forPet && petCount > 1;
    const perPet = several && mode === "pet";
    const groupQuantity =
        quantity === null ? null : perPet ? groupFromPerPet(quantity, petCount) : quantity;
    const eachQuantity =
        groupQuantity === null ? null : perPetFromGroup(groupQuantity, petCount);

    const chooseMode = (next: QuantityMode) => {
        if (next === mode) return;
        if (!gramsTyped && quantity !== null && several) {
            setGrams(
                gramsToText(
                    next === "pet"
                        ? perPetFromGroup(quantity, petCount)
                        : groupFromPerPet(quantity, petCount),
                ),
            );
        }
        setMode(next);
        onQuantityMode?.(next);
    };

    const addingFood = food === NEW_FOOD;
    const typedFood = otherFood.trim().replace(/\s+/g, " ");
    const alreadyKnown = addingFood
        ? foods.find((item) => typedFood !== "" && item.key === foodKey(typedFood))
        : undefined;
    const chosen = addingFood ? alreadyKnown : foods.find((item) => item.key === food);
    const foodType = chosen?.name ?? (addingFood ? typedFood : "");
    const newKind = kind ?? guessFoodKind(foodKey(typedFood));

    const wanted = foodKey(search);
    const matches =
        search.trim() === ""
            ? foods
            : foods.filter((item) =>
                  foodKey(`${item.name} ${item.brand ?? ""}`).includes(wanted),
              );
    const shown = matches
        .slice(0, SHOWN_FOODS)
        .concat(
            matches.slice(SHOWN_FOODS).filter((item) => item.key === food),
        );
    const hidden = matches.length - shown.length;
    const exactMatch = foods.some((item) => item.key === wanted);

    const openNewFood = () => {
        setFood(NEW_FOOD);
        if (search.trim() !== "" && !exactMatch) setOtherFood(search.trim());
        setSearch("");
    };

    const chosenSlots = MEAL_SLOTS.filter((slot) => slots.includes(slot));
    const toGroup = (text: string): number | null => {
        const value = parseGrams(text);
        if (value === null || value <= 0) return null;
        return perPet ? groupFromPerPet(value, petCount) : value;
    };
    const extraFoods = extras.map((extra) => foods.find((item) => item.key === extra.food)?.name ?? "");
    const portions: MenuPortion[] = extras.flatMap((extra, index) => {
        const grouped = toGroup(extra.grams);
        return extraFoods[index] !== "" && grouped !== null
            ? [{ food_type: extraFoods[index], quantity_per_meal: grouped }]
            : [];
    });
    const extrasError = extras.some((extra, index) => extraFoods[index] === "")
        ? "Choisissez l'aliment de chaque ligne ajoutée."
        : extras.some((extra) => toGroup(extra.grams) === null)
          ? "Indiquez les grammes de chaque aliment ajouté."
          : new Set([foodKey(foodType), ...extraFoods.map(foodKey)]).size !== extras.length + 1
            ? "Le même aliment apparaît deux fois dans ce repas."
            : null;

    const present = mealFoods(existing, line ? line.pet_ids : petIds, chosenSlots, pets, line?.id);
    const notice = line ? null : addedFoodsNotice(present, [foodType, ...extraFoods].filter((name) => name !== ""));
    const takenError = line
        ? foodTakenElsewhere(present, [
              ...(foodKey(foodType) !== line.food_key ? [foodType] : []),
              ...extraFoods.filter((name) => name !== ""),
          ])
        : null;

    const addExtra = () => {
        const used = new Set([food, ...extras.map((extra) => extra.food)]);
        const free = foods.find((item) => !used.has(item.key));
        setExtras([...extras, { id: nextExtra, food: free?.key ?? "", grams: "" }]);
        setNextExtra(nextExtra + 1);
    };

    const petsError = petCount === 0 ? "Indiquez qui mange." : null;
    const slotsError = slots.length === 0 ? "Choisissez au moins un repas." : null;
    const gramsError = quantity === null ? "Indiquez les grammes par repas." : null;
    const foodError = foodType === "" ? "Indiquez l'aliment." : null;

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setTried(true);
        if (saving || petsError || slotsError || foodError || extrasError || takenError || groupQuantity === null) return;
        let name = foodType;
        if (addingFood && !alreadyKnown) {
            setSaving(true);
            name = await addFood(
                typedFood,
                brand.trim() === "" ? null : brand.trim(),
                newKind,
                packDraft ? packagesOf(packDraft) : null,
            )
                .then((added) => added.name)
                .catch(() => typedFood);
        }
        onSave(
            {
                pet_ids: petIds,
                meal_slots: MEAL_SLOTS.filter((slot) => slots.includes(slot)),
                food_type: name,
                quantity_per_meal: groupQuantity,
                note: note.trim() === "" ? null : note.trim(),
                ...(portions.length > 0 ? { portions } : {}),
            },
            typedPet ? { name: newName.trim(), species: newSpecies } : undefined,
        );
        onClose();
    };

    const error = (message: string | null) =>
        tried &&
        message && (
            <span className="mt-1 block text-base font-semibold text-feuille-danger">
                {message}
            </span>
        );

    return (
        <BottomSheet
            title={line ? "Modifier le menu" : template ? "Dupliquer le menu" : "Ajouter un menu"}
            onClose={onClose}
            testId="line-editor"
        >
            <form onSubmit={submit} noValidate className="space-y-3 pt-1">
                {template && !line && (
                    <p className="text-base text-feuille-muted" data-testid="editor-copy-of">
                        Copie du menu de {template.label}. Choisissez pour qui, puis
                        ajustez ce qu'il faut.
                    </p>
                )}
                {forPet && (
                    <p className="text-lg font-semibold" data-testid="editor-for-pet">
                        Pour {forPet.name}
                    </p>
                )}
                {!forPet && (
                    <div>
                        <span className="mb-1 block text-base font-semibold">
                            Qui mange ?
                        </span>
                        <div className="flex flex-wrap gap-1.5" data-testid="editor-pets">
                            {pets.map((pet) => (
                                <button
                                    key={pet.id}
                                    type="button"
                                    aria-pressed={petIds.includes(pet.id)}
                                    data-testid={`editor-pet-${pet.id}`}
                                    data-pet={pet.name}
                                    onClick={() => setPetIds(toggle(petIds, pet.id))}
                                    className={chipClass(petIds.includes(pet.id))}
                                >
                                    {pet.name}
                                </button>
                            ))}
                            {!line && (
                                <button
                                    type="button"
                                    aria-pressed={adding}
                                    data-testid="editor-new-pet"
                                    onClick={() => setAdding(!adding)}
                                    className={`${chipClass(adding)} border-dashed`}
                                >
                                    Nouvel animal
                                </button>
                            )}
                        </div>
                        {adding && (
                            <div className="mt-2 flex gap-2">
                                <label className="min-w-0 flex-1 text-base font-semibold">
                                    <span className="sr-only">Nom du nouvel animal</span>
                                    <input
                                        className={`${inputClass} mt-0`}
                                        value={newName}
                                        onChange={(event) => setNewName(event.target.value)}
                                        placeholder="Son nom"
                                        maxLength={120}
                                        autoComplete="off"
                                        data-testid="editor-new-pet-name"
                                    />
                                </label>
                                <label className="text-base font-semibold">
                                    <span className="sr-only">Espèce</span>
                                    <select
                                        className={`${inputClass} mt-0`}
                                        value={newSpecies}
                                        onChange={(event) => setNewSpecies(event.target.value)}
                                        data-testid="editor-new-pet-species"
                                    >
                                        {SPECIES.map((species) => (
                                            <option key={species.value} value={species.value}>
                                                {species.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                        )}
                        {error(petsError)}
                    </div>
                )}

                <div>
                    <span className="mb-1 block text-base font-semibold">
                        À quels repas ?
                    </span>
                    <div className="flex gap-1.5" role="group" aria-label="Repas">
                        {MEAL_SLOTS.map((slot) => (
                            <button
                                key={slot}
                                type="button"
                                aria-pressed={slots.includes(slot)}
                                data-testid={`editor-slot-${slot}`}
                                onClick={() => setSlots(toggle(slots, slot))}
                                className={`${chipClass(slots.includes(slot))} flex-1`}
                            >
                                {SLOT_LABELS[slot]}
                            </button>
                        ))}
                    </div>
                    {error(slotsError)}
                </div>

                {several && (
                    <div>
                        <span className="mb-1 block text-base font-semibold">
                            La quantité est donnée
                        </span>
                        <Segmented<QuantityMode>
                            label="La quantité est donnée"
                            testId="editor-quantity-mode"
                            value={mode}
                            onChange={chooseMode}
                            options={[
                                { value: "pet", label: "Par animal", testId: "editor-mode-pet" },
                                {
                                    value: "group",
                                    label: "Pour tout le groupe",
                                    testId: "editor-mode-group",
                                },
                            ]}
                        />
                    </div>
                )}

                <div>
                    <label className="block text-base font-semibold">
                        {!several && "Grammes par repas"}
                        {several && perPet && "Grammes par repas, par animal"}
                        {several && !perPet && "Grammes par repas, pour tout le groupe"}
                        <input
                            className={inputClass}
                            value={grams}
                            onChange={(event) => {
                                setGrams(event.target.value.replace(/[^0-9.,]/g, ""));
                                setGramsTyped(true);
                            }}
                            inputMode="decimal"
                            placeholder={perPet ? "Exemple : 50" : "Exemple : 220"}
                            autoComplete="off"
                            data-testid="editor-grams"
                            aria-invalid={tried && !!gramsError}
                            aria-describedby={several ? "editor-grams-other" : undefined}
                        />
                    </label>
                    {several && groupQuantity !== null && eachQuantity !== null && (
                        <p
                            id="editor-grams-other"
                            data-testid="editor-grams-other"
                            data-group={groupQuantity}
                            data-each={eachQuantity}
                            className="mt-1 text-base font-semibold text-feuille-muted"
                        >
                            {perPet
                                ? `Soit ${formatGrams(groupQuantity)} par repas pour les ${petCount} animaux.`
                                : `Soit ${formatGrams(eachQuantity)} par repas pour chacun des ${petCount} animaux.`}
                            {!perPet &&
                                groupFromPerPet(eachQuantity, petCount) !== groupQuantity &&
                                ` Au centième près : ${formatGrams(groupFromPerPet(eachQuantity, petCount))} en tout.`}
                        </p>
                    )}
                    {error(gramsError)}
                </div>

                <div>
                    <span className="mb-1 block text-base font-semibold">
                        Quel aliment ?
                    </span>
                    <label className="relative mb-2 block">
                        <span className="sr-only">Chercher un aliment</span>
                        <MagnifyingGlass
                            size={20}
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-feuille-muted"
                        />
                        <input
                            type="search"
                            className={`${inputClass} mt-0 pl-10`}
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Chercher un aliment, une marque"
                            maxLength={100}
                            autoComplete="off"
                            data-testid="editor-food-search"
                        />
                    </label>
                    <div
                        className="flex flex-wrap gap-1.5"
                        role="group"
                        aria-label="Aliment"
                        data-testid="editor-foods"
                    >
                        {shown.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                aria-pressed={food === item.key}
                                data-testid={`editor-food-${item.key}`}
                                data-food={item.name}
                                data-kind={item.type}
                                onClick={() => setFood(item.key)}
                                className={`${chipClass(food === item.key)} max-w-full break-words py-1.5 text-left`}
                            >
                                {foodLabel(item)}
                            </button>
                        ))}
                        <button
                            type="button"
                            aria-pressed={addingFood}
                            data-testid="editor-food-other"
                            onClick={openNewFood}
                            className={`${chipClass(addingFood)} inline-flex max-w-full items-center gap-1 break-words border-dashed py-1.5 text-left`}
                        >
                            <Plus size={18} weight="bold" aria-hidden="true" className="flex-shrink-0" />
                            {search.trim() !== "" && !exactMatch
                                ? `Ajouter « ${search.trim()} »`
                                : "Ajouter un aliment"}
                        </button>
                    </div>
                    {matches.length === 0 && (
                        <p className="mt-1 text-base text-feuille-muted" data-testid="editor-foods-none">
                            Aucun aliment à ce nom pour l'instant.
                        </p>
                    )}
                    {hidden > 0 && (
                        <p className="mt-1 text-base text-feuille-muted" data-testid="editor-foods-more">
                            {hidden === 1
                                ? "1 autre aliment : cherchez-le par son nom."
                                : `${hidden} autres aliments : cherchez par nom.`}
                        </p>
                    )}
                    {addingFood && (
                        <div
                            className="mt-2 space-y-2 rounded-2xl border-2 border-dashed border-feuille-line p-3"
                            data-testid="editor-new-food"
                        >
                            <label className="block text-base font-semibold">
                                Nom de l'aliment
                                <input
                                    className={inputClass}
                                    value={otherFood}
                                    onChange={(event) => setOtherFood(event.target.value)}
                                    placeholder="Thon, foin, Medium Adult…"
                                    maxLength={100}
                                    autoComplete="off"
                                    data-testid="editor-food-name"
                                />
                            </label>
                            {alreadyKnown && (
                                <p
                                    className="text-base font-semibold text-feuille-sauge"
                                    data-testid="editor-food-known"
                                >
                                    « {foodLabel(alreadyKnown)} » est déjà dans vos aliments :
                                    c'est lui qui sera utilisé.
                                </p>
                            )}
                            {!alreadyKnown && (
                                <>
                                    <label className="block text-base font-semibold">
                                        Marque (facultatif)
                                        <input
                                            className={inputClass}
                                            value={brand}
                                            onChange={(event) => setBrand(event.target.value)}
                                            placeholder="Royal Canin, Hill's…"
                                            maxLength={100}
                                            autoComplete="off"
                                            data-testid="editor-food-brand"
                                        />
                                    </label>
                                    <div>
                                        <span className="mb-1 block text-base font-semibold">
                                            Type
                                        </span>
                                        <Segmented<FoodKind>
                                            label="Type d'aliment"
                                            testId="editor-food-kind"
                                            value={newKind}
                                            onChange={setKind}
                                            options={FOOD_KINDS.map((value) => ({
                                                value,
                                                label: FOOD_KIND_LABELS[value],
                                                testId: `editor-food-kind-${value}`,
                                            }))}
                                        />
                                    </div>
                                    {packDraft ? (
                                        <PackagesField
                                            value={packDraft}
                                            onChange={setPackDraft}
                                            testId="editor-food-packages"
                                        />
                                    ) : (
                                        <button
                                            type="button"
                                            data-testid="editor-food-packages-open"
                                            onClick={() => setPackDraft(EMPTY_PACKAGES)}
                                            className="flex min-h-[44px] items-center rounded-full px-1 text-base font-semibold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                        >
                                            Vendu en boîte ou en boudin ? Taille (facultatif)
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                    {error(foodError)}
                </div>

                <div data-testid="editor-portions">
                    {extras.length > 0 && (
                        <span className="mb-1 block text-base font-semibold">
                            Autres aliments de ce repas
                        </span>
                    )}
                    <ul className="space-y-2">
                        {extras.map((extra, index) => (
                            <li
                                key={extra.id}
                                className="flex items-end gap-2"
                                data-testid="editor-portion"
                            >
                                <label className="min-w-0 flex-1 text-base font-semibold">
                                    <span className="sr-only">Aliment ajouté {index + 2}</span>
                                    <select
                                        className={`${inputClass} mt-0`}
                                        value={extra.food}
                                        onChange={(event) =>
                                            setExtras(
                                                extras.map((item) =>
                                                    item.id === extra.id
                                                        ? { ...item, food: event.target.value }
                                                        : item,
                                                ),
                                            )
                                        }
                                        data-testid="editor-portion-food"
                                    >
                                        <option value="">Choisir…</option>
                                        {foods.map((item) => (
                                            <option key={item.key} value={item.key}>
                                                {foodLabel(item)}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="w-28 flex-shrink-0 text-base font-semibold">
                                    <span className="sr-only">
                                        {perPet ? "Grammes par repas, par animal" : "Grammes par repas"}
                                    </span>
                                    <input
                                        className={`${inputClass} mt-0`}
                                        value={extra.grams}
                                        onChange={(event) =>
                                            setExtras(
                                                extras.map((item) =>
                                                    item.id === extra.id
                                                        ? {
                                                              ...item,
                                                              grams: event.target.value.replace(/[^0-9.,]/g, ""),
                                                          }
                                                        : item,
                                                ),
                                            )
                                        }
                                        inputMode="decimal"
                                        placeholder="g"
                                        autoComplete="off"
                                        data-testid="editor-portion-grams"
                                    />
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setExtras(extras.filter((item) => item.id !== extra.id))}
                                    aria-label="Retirer cet aliment"
                                    data-testid="editor-portion-remove"
                                    className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl border-2 border-feuille-line bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                >
                                    <X size={20} aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                    </ul>
                    <button
                        type="button"
                        onClick={addExtra}
                        data-testid="editor-add-portion"
                        className={`${actionClass} mt-2 w-full border-dashed bg-white text-feuille-ink`}
                    >
                        <Plus size={18} weight="bold" aria-hidden="true" />
                        Ajouter un autre aliment à ce repas
                    </button>
                    {error(extrasError)}
                    {takenError && (
                        <p
                            role="alert"
                            data-testid="editor-food-taken"
                            className="mt-2 rounded-xl border-2 border-feuille-danger bg-white px-3 py-2 text-base font-semibold text-feuille-danger"
                        >
                            {takenError}
                        </p>
                    )}
                </div>

                <label className="block text-base font-semibold">
                    Note (facultatif)
                    <input
                        className={inputClass}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Dans le garage, séparer des autres…"
                        maxLength={255}
                        autoComplete="off"
                        data-testid="editor-note"
                    />
                </label>

                {notice && (
                    <p
                        role="status"
                        data-testid="editor-replaces"
                        className="rounded-xl border-2 border-feuille-line bg-feuille-surface px-3 py-2 text-base font-semibold text-feuille-ink"
                    >
                        {notice}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={saving}
                    data-testid="editor-save"
                    className="min-h-[52px] w-full rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    {line && "Enregistrer"}
                    {!line && (forPet ? `Ajouter au menu de ${forPet.name}` : "Ajouter à la feuille")}
                </button>
            </form>

            {line && (
                <div className="mt-4 border-t border-feuille-line pt-4">
                    <div className="grid grid-cols-2 gap-2">
                        {onMove && (
                            <>
                                <button
                                    type="button"
                                    className={actionClass}
                                    disabled={!canMoveUp}
                                    data-testid="editor-up"
                                    onClick={() => onMove(-1)}
                                >
                                    <ArrowUp size={20} aria-hidden="true" /> Monter
                                </button>
                                <button
                                    type="button"
                                    className={actionClass}
                                    disabled={!canMoveDown}
                                    data-testid="editor-down"
                                    onClick={() => onMove(1)}
                                >
                                    <ArrowDown size={20} aria-hidden="true" /> Descendre
                                </button>
                            </>
                        )}
                        <button
                            type="button"
                            className={`${actionClass} col-span-2`}
                            data-testid="editor-suspend"
                            onClick={() => {
                                onToggleActive?.();
                                onClose();
                            }}
                        >
                            {line.is_active ? (
                                <>
                                    <Pause size={20} aria-hidden="true" /> Suspendre
                                    ce menu
                                </>
                            ) : (
                                <>
                                    <Play size={20} aria-hidden="true" /> Reprendre
                                    ce menu
                                </>
                            )}
                        </button>
                    </div>

                    {changes && changes.length > 0 && (
                        <div className="mt-4" data-testid="editor-history">
                            <h3 className="text-base font-bold">
                                Ce qui a changé
                            </h3>
                            <ul className="mt-1 space-y-1">
                                {changes.slice(0, 8).map((change) => (
                                    <li
                                        key={change.id}
                                        className="text-base text-feuille-muted"
                                    >
                                        <span className="font-semibold text-feuille-ink">
                                            {describeChange(change)}
                                        </span>
                                        , par {change.by}, {formatDay(change.at)} à{" "}
                                        {formatTime(change.at)}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </BottomSheet>
    );
};

export default LineEditor;
