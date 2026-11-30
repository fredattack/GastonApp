import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Pause, Play } from "@phosphor-icons/react";
import BottomSheet from "./BottomSheet";
import type {
    MealSlot,
    MenuChange,
    MenuDraft,
    SheetLine,
    SheetPet,
} from "../../types/sheet";
import {
    COMMON_FOODS,
    MEAL_SLOTS,
    SLOT_LABELS,
    foodKey,
    formatDay,
    formatGrams,
    formatTime,
    gramsToText,
    parseGrams,
} from "../../utils/sheet";

export interface NewPet {
    name: string;
    species: string;
}

interface LineEditorProps {
    /** Ligne à modifier ; absente pour un nouveau menu. */
    line?: SheetLine;
    /** Les animaux du foyer. */
    pets: SheetPet[];
    forPet?: SheetPet;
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
    pets,
    forPet,
    canMoveUp,
    canMoveDown,
    onClose,
    onSave,
    onMove,
    onToggleActive,
    loadChanges,
}) => {
    const [petIds, setPetIds] = useState<number[]>(
        forPet ? [forPet.id] : (line?.pet_ids ?? []),
    );
    const [newName, setNewName] = useState("");
    const [newSpecies, setNewSpecies] = useState("dog");
    const [adding, setAdding] = useState(
        !forPet && !line && pets.length === 0,
    );
    const [slots, setSlots] = useState<MealSlot[]>(
        line ? line.meals.map((meal) => meal.slot) : ["morning", "evening"],
    );
    const [grams, setGrams] = useState(
        line
            ? gramsToText(line.quantity_per_meal ?? line.meals[0]?.quantity ?? 0)
            : "",
    );
    const known = line
        ? COMMON_FOODS.find((food) => foodKey(food) === line.food_key)
        : COMMON_FOODS[0];
    const [food, setFood] = useState<string>(known ?? "");
    const [otherFood, setOtherFood] = useState(known ? "" : (line?.food_type ?? ""));
    const [note, setNote] = useState(line?.note ?? "");
    const [tried, setTried] = useState(false);
    const [changes, setChanges] = useState<MenuChange[] | null>(null);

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
    const foodType = (food === "" ? otherFood : food).trim();
    const typedPet = adding && newName.trim() !== "";
    const petCount = petIds.length + (typedPet ? 1 : 0);
    const petsError = petCount === 0 ? "Indiquez qui mange." : null;
    const slotsError = slots.length === 0 ? "Choisissez au moins un repas." : null;
    const gramsError = quantity === null ? "Indiquez les grammes par repas." : null;
    const foodError = foodType === "" ? "Indiquez l'aliment." : null;

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        setTried(true);
        if (petsError || slotsError || foodError || quantity === null) return;
        onSave(
            {
                pet_ids: petIds,
                meal_slots: MEAL_SLOTS.filter((slot) => slots.includes(slot)),
                food_type: foodType,
                quantity_per_meal: quantity,
                note: note.trim() === "" ? null : note.trim(),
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
            title={line ? "Modifier le menu" : "Ajouter un menu"}
            onClose={onClose}
            testId="line-editor"
        >
            <form onSubmit={submit} noValidate className="space-y-3 pt-1">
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

                <label className="block text-base font-semibold">
                    {petCount > 1
                        ? "Grammes par repas, pour tout le groupe"
                        : "Grammes par repas"}
                    <input
                        className={inputClass}
                        value={grams}
                        onChange={(event) =>
                            setGrams(event.target.value.replace(/[^0-9.,]/g, ""))
                        }
                        inputMode="decimal"
                        placeholder="Exemple : 220"
                        autoComplete="off"
                        data-testid="editor-grams"
                        aria-invalid={tried && !!gramsError}
                    />
                    {error(gramsError)}
                </label>

                <div>
                    <span className="mb-1 block text-base font-semibold">
                        Quel aliment ?
                    </span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Aliment">
                        {COMMON_FOODS.map((name) => (
                            <button
                                key={name}
                                type="button"
                                aria-pressed={food === name}
                                data-testid={`editor-food-${foodKey(name)}`}
                                onClick={() => setFood(name)}
                                className={chipClass(food === name)}
                            >
                                {name}
                            </button>
                        ))}
                        <button
                            type="button"
                            aria-pressed={food === ""}
                            data-testid="editor-food-other"
                            onClick={() => setFood("")}
                            className={chipClass(food === "")}
                        >
                            Autre
                        </button>
                    </div>
                    {food === "" && (
                        <label className="block text-base font-semibold">
                            <span className="sr-only">Nom de l'aliment</span>
                            <input
                                className={inputClass}
                                value={otherFood}
                                onChange={(event) => setOtherFood(event.target.value)}
                                placeholder="Thon, foin, viande crue…"
                                maxLength={100}
                                autoComplete="off"
                                data-testid="editor-food-name"
                            />
                        </label>
                    )}
                    {error(foodError)}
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

                <button
                    type="submit"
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
