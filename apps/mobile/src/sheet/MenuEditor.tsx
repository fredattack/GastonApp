import type { FoodKind, MealSlot, MenuChange, MenuDraft, QuantityMode, SheetLine, SheetPet } from "@gastonapp/shared/types/sheet";
import { CONTAINERS } from "@gastonapp/shared/utils/boxes";
import {
    describeChange,
    digitsOnly,
    EMPTY_PACKAGES,
    evaluateMenu,
    foodsWith,
    type PackagesDraft,
    packagesOf,
    searchFoods,
    startingGrams,
} from "@gastonapp/shared/utils/menuForm";
import { SPECIES } from "@gastonapp/shared/utils/pets";
import {
    FOOD_KIND_LABELS,
    foodKey,
    foodLabel,
    formatDay,
    formatGrams,
    formatTime,
    gramsToText,
    groupFromPerPet,
    guessFoodKind,
    MEAL_SLOTS,
    parseGrams,
    perPetFromGroup,
    SLOT_LABELS,
} from "@gastonapp/shared/utils/sheet";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { sheetService } from "@/api/client";
import { Chip, IconButton, Problem, Question, SmallButton } from "@/ui/form";
import { Body, Button, Field, Notice } from "@/ui/kit";
import { colors } from "@/ui/theme";
import { addFood, useFoods } from "./useFoods";

export interface NewPet {
    name: string;
    species: string;
}

interface MenuEditorProps {
    /** Menu à modifier ; absent pour un nouveau. */
    line?: SheetLine;
    /** Menu dont le nouveau part. */
    template?: SheetLine;
    existing: SheetLine[];
    pets: SheetPet[];
    /** Depuis la fiche d'un animal : le menu est pour lui seul. */
    forPet?: SheetPet;
    quantityMode?: QuantityMode;
    onQuantityMode?: (mode: QuantityMode) => void;
    onClose: () => void;
    onSave: (draft: MenuDraft, newPet?: NewPet) => void;
}

const NEW_FOOD = "";
const FOOD_KINDS: FoodKind[] = ["croquettes", "patee", "autre"];
const MAX_SIZES = 3;

const toggled = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

/** Qui mange, à quels repas, combien, de quoi. Les règles sont celles du web (`menuForm`). */
export const MenuEditor = ({ line, template, existing, pets, forPet, quantityMode = "group", onQuantityMode, onClose, onSave }: MenuEditorProps) => {
    const source = line ?? template;
    const [petIds, setPetIds] = useState<number[]>(forPet ? [forPet.id] : (source?.pet_ids ?? []));
    const [adding, setAdding] = useState(!forPet && !line && pets.length === 0);
    const [newPet, setNewPet] = useState<NewPet>({ name: "", species: "dog" });
    const [slots, setSlots] = useState<MealSlot[]>(source ? source.meals.map((meal) => meal.slot) : ["morning", "evening"]);
    const [mode, setMode] = useState<QuantityMode>(quantityMode);
    const [grams, setGrams] = useState(() => startingGrams(source, !!forPet, quantityMode));
    const [gramsTyped, setGramsTyped] = useState(false);
    const catalog = useFoods();
    const foods = useMemo(() => foodsWith(catalog, source), [catalog, source]);
    const [food, setFood] = useState(source ? source.food_key : "croquettes");
    const [search, setSearch] = useState("");
    const [newFood, setNewFood] = useState<{ name: string; brand: string; kind: FoodKind | null }>({ name: "", brand: "", kind: null });
    const [packages, setPackages] = useState<PackagesDraft | null>(null);
    const [extras, setExtras] = useState<{ id: number; food: string; grams: string }[]>([]);
    const [note, setNote] = useState(source?.note ?? "");
    const [tried, setTried] = useState(false);
    const [saving, setSaving] = useState(false);
    const [changes, setChanges] = useState<MenuChange[]>([]);

    useEffect(() => {
        const ids = line?.schedule_ids ?? [];
        if (ids.length === 0) return undefined;
        let alive = true;
        sheetService
            .changes(ids)
            .then((items) => alive && setChanges(items))
            .catch(() => undefined);
        return () => {
            alive = false;
        };
    }, [line?.schedule_ids]);

    const withNewPet = adding && newPet.name.trim() !== "";
    const addingFood = food === NEW_FOOD;
    const typedFood = newFood.name.trim().replace(/\s+/g, " ");
    const known = addingFood ? foods.find((item) => typedFood !== "" && item.key === foodKey(typedFood)) : undefined;
    const chosen = addingFood ? known : foods.find((item) => item.key === food);
    const foodType = chosen?.name ?? (addingFood ? typedFood : "");
    const newKind = newFood.kind ?? guessFoodKind(foodKey(typedFood));
    const menu = evaluateMenu({ petIds, withNewPet, forOnePet: !!forPet, slots, mode, grams, foodType, extras, foods, note, line, existing, pets });
    const { petCount, several, perPet, groupQuantity, eachQuantity, errors } = menu;
    const { shown, none, hidden, exactMatch } = searchFoods(foods, search, food);
    const problem = (text: string | null) => (tried ? text : null);
    const perMeal = several && perPet ? "Grammes par repas, par animal" : several ? "Grammes par repas, pour tout le groupe" : "Grammes par repas";

    const chooseMode = (next: QuantityMode) => {
        if (next === mode) return;
        const quantity = parseGrams(grams);
        if (!gramsTyped && quantity !== null && several) setGrams(gramsToText(next === "pet" ? perPetFromGroup(quantity, petCount) : groupFromPerPet(quantity, petCount)));
        setMode(next);
        onQuantityMode?.(next);
    };

    const openNewFood = () => {
        setFood(NEW_FOOD);
        if (search.trim() !== "" && !exactMatch) setNewFood((current) => ({ ...current, name: search.trim() }));
        setSearch("");
    };

    const changeExtra = (id: number, patch: { food?: string; grams?: string }) =>
        setExtras((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));

    const addExtra = () => {
        const used = [food, ...extras.map((extra) => extra.food)];
        setExtras([...extras, { id: Math.max(0, ...extras.map((extra) => extra.id)) + 1, food: foods.find((item) => !used.includes(item.key))?.key ?? "", grams: "" }]);
    };

    const submit = async () => {
        setTried(true);
        if (saving || !menu.draft) return;
        let name = foodType;
        if (addingFood && !known) {
            setSaving(true);
            // Sans réseau ou refusé, le menu garde le nom tapé : l'aliment reste utilisable.
            name = await addFood(typedFood, newFood.brand.trim() || null, newKind, packages ? packagesOf(packages) : null)
                .then((added) => added.name)
                .catch(() => typedFood);
        }
        onSave({ ...menu.draft, food_type: name }, withNewPet ? { name: newPet.name.trim(), species: newPet.species } : undefined);
        onClose();
    };

    return (
        <>
            {template && !line && <Body muted>Copie du menu de {template.label}. Choisissez pour qui, puis ajustez ce qu&apos;il faut.</Body>}
            {forPet && <Body>Pour {forPet.name}</Body>}
            {!forPet && (
                <Question label="Qui mange ?" error={problem(errors.pets)}>
                    {pets.map((pet) => (
                        <Chip key={pet.id} label={pet.name} on={petIds.includes(pet.id)} onPress={() => setPetIds(toggled(petIds, pet.id))} />
                    ))}
                    {!line && <Chip label="Nouvel animal" icon="Plus" on={adding} onPress={() => setAdding(!adding)} />}
                </Question>
            )}
            {adding && (
                <>
                    <Field label="Nom du nouvel animal" value={newPet.name} maxLength={120} onChangeText={(name) => setNewPet({ ...newPet, name })} />
                    <Question label="Espèce">
                        {SPECIES.map((item) => (
                            <Chip key={item.value} single label={item.label} on={newPet.species === item.value} onPress={() => setNewPet({ ...newPet, species: item.value })} />
                        ))}
                    </Question>
                </>
            )}
            <Question label="À quels repas ?" error={problem(errors.slots)}>
                {MEAL_SLOTS.map((slot) => (
                    <Chip key={slot} label={SLOT_LABELS[slot]} on={slots.includes(slot)} onPress={() => setSlots(toggled(slots, slot))} />
                ))}
            </Question>
            {several && (
                <Question label="La quantité est donnée">
                    <Chip single label="Par animal" on={mode === "pet"} onPress={() => chooseMode("pet")} />
                    <Chip single label="Pour tout le groupe" on={mode === "group"} onPress={() => chooseMode("group")} />
                </Question>
            )}
            <Field
                label={perMeal}
                value={grams}
                keyboardType="decimal-pad"
                placeholder={perPet ? "Exemple : 50" : "Exemple : 220"}
                placeholderTextColor={colors.muted}
                onChangeText={(text) => {
                    setGrams(digitsOnly(text));
                    setGramsTyped(true);
                }}
            />
            {several && groupQuantity !== null && eachQuantity !== null && (
                <Body muted>
                    {perPet
                        ? `Soit ${formatGrams(groupQuantity)} par repas pour les ${petCount} animaux.`
                        : `Soit ${formatGrams(eachQuantity)} par repas pour chacun des ${petCount} animaux.`}
                </Body>
            )}
            <Problem>{problem(errors.grams)}</Problem>

            {foods.length > 6 && <Field label="Chercher un aliment" value={search} onChangeText={setSearch} maxLength={100} />}
            <Question label="Quel aliment ?" error={problem(errors.food)}>
                {shown.map((item) => (
                    <Chip key={item.key} single label={foodLabel(item)} on={food === item.key} onPress={() => setFood(item.key)} />
                ))}
                <Chip single icon="Plus" label={search.trim() !== "" && !exactMatch ? `Ajouter « ${search.trim()} »` : "Ajouter un aliment"} on={addingFood} onPress={openNewFood} />
            </Question>
            {none && <Body muted>Aucun aliment à ce nom pour l&apos;instant.</Body>}
            {hidden > 0 && <Body muted>{hidden === 1 ? "1 autre aliment : cherchez-le par son nom." : `${hidden} autres aliments : cherchez par nom.`}</Body>}
            {addingFood && (
                <View style={styles.box}>
                    <Field label="Nom de l'aliment" value={newFood.name} maxLength={100} onChangeText={(name) => setNewFood({ ...newFood, name })} />
                    {known && <Notice>{`« ${foodLabel(known)} » est déjà dans vos aliments : c'est lui qui sera utilisé.`}</Notice>}
                    {!known && (
                        <>
                            <Field label="Marque (facultatif)" value={newFood.brand} maxLength={100} onChangeText={(brand) => setNewFood({ ...newFood, brand })} />
                            <Question label="Type d'aliment">
                                {FOOD_KINDS.map((kind) => (
                                    <Chip key={kind} single label={FOOD_KIND_LABELS[kind]} on={newKind === kind} onPress={() => setNewFood({ ...newFood, kind })} />
                                ))}
                            </Question>
                            {packages ? (
                                <Packages value={packages} onChange={setPackages} />
                            ) : (
                                <Button kind="link" label="Vendu en boîte ou en boudin ? Taille (facultatif)" onPress={() => setPackages(EMPTY_PACKAGES)} />
                            )}
                        </>
                    )}
                </View>
            )}

            {extras.map((extra, index) => (
                <View key={extra.id} style={styles.box}>
                    <Question label={`Aliment ${index + 2} de ce repas`}>
                        {foods.map((item) => (
                            <Chip key={item.key} single label={foodLabel(item)} on={extra.food === item.key} onPress={() => changeExtra(extra.id, { food: item.key })} />
                        ))}
                    </Question>
                    <Field
                        label={`${perPet ? "Grammes par repas, par animal" : "Grammes par repas"}, aliment ${index + 2}`}
                        value={extra.grams}
                        keyboardType="decimal-pad"
                        onChangeText={(text) => changeExtra(extra.id, { grams: digitsOnly(text) })}
                    />
                    <SmallButton icon="X" label="Retirer cet aliment" onPress={() => setExtras(extras.filter((item) => item.id !== extra.id))} />
                </View>
            ))}
            <SmallButton icon="Plus" label="Ajouter un autre aliment à ce repas" onPress={addExtra} />
            <Problem>{problem(errors.extras)}</Problem>
            <Problem>{menu.taken}</Problem>

            <Field label="Note (facultatif)" value={note} maxLength={255} onChangeText={setNote} placeholder="Dans le garage, séparer des autres…" placeholderTextColor={colors.muted} />
            {menu.notice && <Notice>{menu.notice}</Notice>}
            {tried && !menu.draft && <Problem>Il reste quelque chose à corriger plus haut.</Problem>}
            <Button label={line ? "Enregistrer" : forPet ? `Ajouter au menu de ${forPet.name}` : "Ajouter à la feuille"} onPress={submit} disabled={saving} />

            {changes.length > 0 && (
                <View style={styles.history}>
                    <Body>Ce qui a changé</Body>
                    {changes.slice(0, 8).map((change) => (
                        <Body key={change.id} muted>
                            {describeChange(change)}, par {change.by}, {formatDay(change.at)} à {formatTime(change.at)}
                        </Body>
                    ))}
                </View>
            )}
        </>
    );
};

const Packages = ({ value, onChange }: { value: PackagesDraft; onChange: (next: PackagesDraft) => void }) => (
    <>
        <Question label="Contenant">
            {CONTAINERS.map((label) => (
                <Chip key={label} single label={label} on={value.label === label} onPress={() => onChange({ ...value, label })} />
            ))}
        </Question>
        {value.sizes.map((size, index) => (
            <View key={index} style={styles.size}>
                <View style={styles.fill}>
                    <Field
                        label={index === 0 ? "Taille, en grammes" : `Autre taille ${index + 1}, en grammes`}
                        value={size}
                        keyboardType="decimal-pad"
                        onChangeText={(text) => onChange({ ...value, sizes: value.sizes.map((item, at) => (at === index ? digitsOnly(text) : item)) })}
                    />
                </View>
                {index > 0 && <IconButton icon="X" label="Retirer cette taille" onPress={() => onChange({ ...value, sizes: value.sizes.filter((_, at) => at !== index) })} />}
            </View>
        ))}
        {value.sizes.length < MAX_SIZES && <SmallButton icon="Plus" label="Une autre taille" onPress={() => onChange({ ...value, sizes: [...value.sizes, ""] })} />}
    </>
);

const styles = StyleSheet.create({
    fill: { flex: 1 },
    box: { gap: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, padding: 12 },
    size: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
    history: { gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
});
