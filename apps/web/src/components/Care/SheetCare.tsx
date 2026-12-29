import React, { useState } from "react";
import type { CareItem } from "@gastonapp/shared/types/care";
import type { LeftoverProposal, MealSlot } from "@gastonapp/shared/types/sheet";
import { SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import CareBlock, { careKey } from "./CareBlock";
import ReminderProposal from "../Sheet/ReminderProposal";
import { careService } from "../../services/CareService";
import { apiErrorMessage } from "../../services/SheetService";

interface SheetCareProps {
    slot: MealSlot;
    items: CareItem[];
    readOnly: boolean;
    onChanged: () => void;
    onOpen?: (treatmentId: number) => void;
}

const SheetCare: React.FC<SheetCareProps> = ({ slot, items, readOnly, onChanged, onOpen }) => {
    const [busy, setBusy] = useState<string | null>(null);
    const [proposal, setProposal] = useState<LeftoverProposal | null>(null);
    const [error, setError] = useState<string | null>(null);

    const run = async (item: CareItem, action: () => Promise<LeftoverProposal | null | void>) => {
        setBusy(careKey(item));
        setError(null);
        try {
            const result = await action();
            if (result) setProposal(result);
            onChanged();
        } catch (failure) {
            setError(apiErrorMessage(failure, "Le soin n'a pas pu être enregistré. Réessayez."));
        } finally {
            setBusy(null);
        }
    };

    const dose = (item: CareItem) => [{ treatment_id: item.treatment_id, meal_slot: item.meal_slot }];

    const onToggle = (item: CareItem) =>
        run(item, () => {
            if (item.not_taken) return careService.give(dose(item), false);
            if (item.done) return careService.ungive(dose(item));
            return careService.give(dose(item));
        });

    const onNotTaken = (item: CareItem) => run(item, () => careService.give(dose(item), true));

    if (items.length === 0 && !error && !proposal) return null;

    return (
        <CareBlock
            slotLabel={SLOT_LABELS[slot] ?? slot}
            items={items}
            canCheck={!readOnly}
            busy={busy}
            onToggle={onToggle}
            onNotTaken={readOnly ? undefined : onNotTaken}
            onOpen={readOnly || !onOpen ? undefined : (item) => onOpen(item.treatment_id)}
        >
            {error && (
                <p role="alert" data-testid="care-error" className="mt-2 px-1 text-base font-semibold text-feuille-danger">
                    {error}
                </p>
            )}
            {proposal && (
                <ReminderProposal
                    key={(proposal.dose_ids ?? []).join("-")}
                    proposal={proposal}
                    onSaved={onChanged}
                    onRefused={() => setProposal(null)}
                />
            )}
        </CareBlock>
    );
};

export default SheetCare;
