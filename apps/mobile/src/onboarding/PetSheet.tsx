import type { DraftPet } from "@gastonapp/shared/types/onboarding";
import { GENDERS } from "@gastonapp/shared/utils/pets";
import { useState } from "react";
import { BottomSheet } from "@/ui/BottomSheet";
import { Chip, DateField, Problem, Question } from "@/ui/form";
import { Button, Field } from "@/ui/kit";
import { SwitchRow } from "@/ui/SwitchRow";
import { dayKey } from "@gastonapp/shared/utils/sheet";

interface PetSheetProps {
    pet: DraftPet;
    onSave: (change: Partial<DraftPet>) => void;
    /** Absent quand la fiche existe déjà. */
    onRemove?: () => void;
    onClose: () => void;
}

/** Corriger un animal à la main, sans quitter la question en cours. */
export const PetSheet = ({ pet, onSave, onRemove, onClose }: PetSheetProps) => {
    const [name, setName] = useState(pet.name ?? "");
    const [breed, setBreed] = useState(pet.breed ?? "");
    const [gender, setGender] = useState(pet.gender);
    const [born, setBorn] = useState<string | null>(pet.birth_date ?? "");
    const [approximate, setApproximate] = useState(pet.birth_date_is_approximate);
    const [tried, setTried] = useState(false);
    const wrong = born === null || born > dayKey(new Date());

    const save = () => {
        setTried(true);
        if (wrong) return;
        onSave({
            ...(onRemove ? { name: name.trim() || null, breed: breed.trim() || null } : {}),
            gender,
            birth_date: born || null,
            birth_date_is_approximate: !!born && approximate,
        });
        onClose();
    };

    return (
        <BottomSheet title={pet.name ?? (pet.species === "dog" ? "Ce chien" : "Ce chat")} onClose={onClose} testID="onboarding-pet">
            {onRemove && (
                <>
                    <Field label="Nom" value={name} onChangeText={setName} maxLength={50} autoCorrect={false} />
                    <Field label="Race (facultatif)" value={breed} onChangeText={setBreed} maxLength={50} />
                </>
            )}
            <Question label="Sexe (facultatif)">
                {GENDERS.map((item) => (
                    <Chip key={item.value} single label={item.label} on={gender === item.value} onPress={() => setGender(item.value)} />
                ))}
            </Question>
            <DateField label="Date de naissance (facultatif)" value={pet.birth_date ?? ""} onChange={setBorn} />
            <Problem>{tried && wrong ? "La date doit être complète et déjà passée, par exemple 05/12/2020." : null}</Problem>
            {born !== "" && <SwitchRow label="Date à peu près" value={approximate} onChange={setApproximate} />}
            <Button label="Enregistrer" onPress={save} />
            {onRemove && (
                <Button
                    kind="dangerOutline"
                    label="Retirer cet animal"
                    onPress={() => {
                        onRemove();
                        onClose();
                    }}
                />
            )}
        </BottomSheet>
    );
};
