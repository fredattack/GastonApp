import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { GENDERS, petFormErrors, petFormOf, petPayloadOf, SPECIES } from "@gastonapp/shared/utils/pets";
import { useState } from "react";
import { Switch, View } from "react-native";
import { petService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { Chip, DateField, Problem, Question } from "@/ui/form";
import { Body, Button, Field } from "@/ui/kit";
import { colors } from "@/ui/theme";

interface PetFormProps {
    /** L'animal à modifier ; absent pour en ajouter un. */
    pet?: HouseholdPet;
    onSaved: (pet: HouseholdPet) => void;
}

export const PetForm = ({ pet, onSaved }: PetFormProps) => {
    const [form, setForm] = useState(() => petFormOf(pet));
    const [birthDate, setBirthDate] = useState<string | null>(form.birthDate);
    const [tried, setTried] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const errors = petFormErrors({ ...form, birthDate: birthDate ?? "" });
    if (birthDate === null) errors.push({ field: "birthDate", message: "La date de naissance doit être complète, par exemple 05/12/2020" });
    const problem = (field: string) => (tried ? errors.find((item) => item.field === field)?.message : null);

    const save = async () => {
        setTried(true);
        if (errors.length > 0) return;
        setBusy(true);
        setError(null);
        const payload = petPayloadOf({ ...form, birthDate });
        try {
            onSaved(pet ? await petService.update(pet.id, payload) : await petService.create(payload));
        } catch (failure) {
            setError(errorText(failure, "L'animal n'a pas pu être enregistré. Réessayez."));
        }
        setBusy(false);
    };

    return (
        <View style={{ gap: 12 }}>
            <Field label="Nom" value={form.name} maxLength={50} onChangeText={(name) => setForm({ ...form, name })} />
            <Problem>{problem("name")}</Problem>
            <Question label="Espèce" error={problem("species")}>
                {SPECIES.map((item) => (
                    <Chip key={item.value} single label={item.label} on={form.species === item.value} onPress={() => setForm({ ...form, species: item.value })} />
                ))}
            </Question>
            <Question label="Sexe (facultatif)">
                {GENDERS.map((item) => (
                    <Chip key={item.value} single label={item.label} on={form.gender === item.value} onPress={() => setForm({ ...form, gender: item.value })} />
                ))}
            </Question>
            <Field label="Race (facultatif)" value={form.breed} maxLength={50} onChangeText={(breed) => setForm({ ...form, breed })} />
            <DateField label="Date de naissance (facultatif)" value={form.birthDate} onChange={setBirthDate} />
            <Problem>{problem("birthDate")}</Problem>
            {pet && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
                    <Switch accessibilityLabel="Actif" value={form.isActive} onValueChange={(isActive) => setForm({ ...form, isActive })} trackColor={{ true: colors.sauge, false: colors.line }} />
                    <Body>{form.isActive ? "Actif" : "Inactif"}</Body>
                </View>
            )}
            <Problem>{error}</Problem>
            <Button label={pet ? "Enregistrer" : "Ajouter l'animal"} onPress={save} disabled={busy} />
        </View>
    );
};
