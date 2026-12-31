import React, { useState } from "react";
import type { DraftPet } from "@gastonapp/shared/types/onboarding";
import { GENDERS } from "@gastonapp/shared/utils/pets";
import { dayKey } from "@gastonapp/shared/utils/sheet";
import { field } from "../../pages/Comfort/PageFrame";
import BottomSheet from "../Sheet/BottomSheet";
import { chip, danger, primary } from "./bits";

interface PetSheetProps {
    pet: DraftPet;
    onSave: (change: Partial<DraftPet>) => void;
    /** Absent quand la fiche existe déjà. */
    onRemove?: () => void;
    onClose: () => void;
}

/** Corriger un animal à la main, sans quitter la question en cours. */
const PetSheet: React.FC<PetSheetProps> = ({ pet, onSave, onRemove, onClose }) => {
    const [name, setName] = useState(pet.name ?? "");
    const [breed, setBreed] = useState(pet.breed ?? "");
    const [gender, setGender] = useState(pet.gender);
    const [born, setBorn] = useState(pet.birth_date ?? "");
    const [approximate, setApproximate] = useState(pet.birth_date_is_approximate);
    const today = dayKey(new Date());

    return (
        <BottomSheet title={pet.name ?? (pet.species === "dog" ? "Ce chien" : "Ce chat")} onClose={onClose} testId="onboarding-pet">
            <form
                className="space-y-3 pt-1"
                onSubmit={(event) => {
                    event.preventDefault();
                    onSave({
                        ...(onRemove ? { name: name.trim() || null, breed: breed.trim() || null } : {}),
                        gender,
                        birth_date: born || null,
                        birth_date_is_approximate: born !== "" && approximate,
                    });
                    onClose();
                }}
            >
                {onRemove && (
                    <>
                        <label className="block text-base font-semibold">
                            Nom
                            <input value={name} maxLength={50} autoComplete="off" onChange={(event) => setName(event.target.value)} className={field} />
                        </label>
                        <label className="block text-base font-semibold">
                            Race (facultatif)
                            <input value={breed} maxLength={50} autoComplete="off" onChange={(event) => setBreed(event.target.value)} className={field} />
                        </label>
                    </>
                )}
                <fieldset>
                    <legend className="text-base font-semibold">Sexe (facultatif)</legend>
                    <div className="mt-1 flex gap-2">
                        {GENDERS.map((item) => (
                            <button
                                key={item.value}
                                type="button"
                                aria-pressed={gender === item.value}
                                onClick={() => setGender(item.value)}
                                className={`${chip} ${gender === item.value ? "!bg-feuille-sauge border-feuille-sauge text-white" : "border-feuille-line"}`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </fieldset>
                <label className="block text-base font-semibold">
                    Date de naissance (facultatif)
                    <input type="date" value={born} max={today} onChange={(event) => setBorn(event.target.value)} className={field} />
                </label>
                {born !== "" && (
                    <label className="flex min-h-[44px] items-center gap-3 text-lg">
                        <input type="checkbox" checked={approximate} onChange={(event) => setApproximate(event.target.checked)} className="h-6 w-6 accent-feuille-sauge" />
                        Date à peu près
                    </label>
                )}
                <button type="submit" className={primary}>
                    Enregistrer
                </button>
                {onRemove && (
                    <button
                        type="button"
                        className={danger}
                        onClick={() => {
                            onRemove();
                            onClose();
                        }}
                    >
                        Retirer cet animal
                    </button>
                )}
            </form>
        </BottomSheet>
    );
};

export default PetSheet;
