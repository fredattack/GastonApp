import type { CalendarEntry, CalendarScope } from "@gastonapp/shared/types/calendar";
import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { isInSeries, kindLabel, repeatText } from "@gastonapp/shared/utils/calendar";
import { namesText } from "@gastonapp/shared/utils/health";
import { clockOf } from "@gastonapp/shared/utils/reminders";
import { formatLongDate } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { calendarService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { BottomSheet } from "@/ui/BottomSheet";
import { Problem } from "@/ui/form";
import { Body, Button } from "@/ui/kit";
import { EventEditor } from "./EventEditor";

type Step = { kind: "show" } | { kind: "edit"; scope: CalendarScope } | { kind: "remove"; scope: CalendarScope };

interface EventDialogProps {
    /** L'événement ouvert ; absent pour en ajouter un. */
    entry?: CalendarEntry;
    day: string;
    pets: HouseholdPet[];
    onClose: () => void;
    onChanged: (message: string) => void;
}

const whenOf = (entry: CalendarEntry): string => {
    const first = formatLongDate(entry.start_date);
    const lasts = entry.end_date && entry.end_date.slice(0, 10) > entry.start_date.slice(0, 10);
    if (lasts) return `Du ${first} au ${formatLongDate(entry.end_date as string)}`;
    if (entry.is_full_day) return `${first}, toute la journée`;
    return `${first} à ${clockOf(entry.start_date)}${entry.end_date ? ` jusqu'à ${clockOf(entry.end_date)}` : ""}`;
};

export const EventDialog = ({ entry, day, pets, onClose, onChanged }: EventDialogProps) => {
    const [step, setStep] = useState<Step>({ kind: "show" });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const saved = (message: string) => {
        onChanged(message);
        onClose();
    };

    if (!entry) {
        return (
            <BottomSheet title="Ajouter au calendrier" onClose={onClose} testID="event-create">
                <EventEditor pets={pets} day={day} onSaved={saved} />
            </BottomSheet>
        );
    }

    const series = isInSeries(entry);
    const names = pets.filter((pet) => entry.petId?.includes(pet.id)).map((pet) => pet.name);

    const run = async (work: () => Promise<void>, message: string) => {
        setBusy(true);
        setError(null);
        try {
            await work();
            saved(message);
        } catch (failure) {
            setError(errorText(failure, "La modification n'a pas pu être enregistrée. Réessayez."));
            setBusy(false);
        }
    };

    if (step.kind === "edit") {
        return (
            <BottomSheet title={series && step.scope === "series" ? "Modifier la série" : "Modifier"} onClose={onClose} testID="event-edit">
                <EventEditor pets={pets} day={day} entry={entry} scope={step.scope} onSaved={saved} />
            </BottomSheet>
        );
    }

    if (step.kind === "remove") {
        const all = series && step.scope === "series";
        return (
            <BottomSheet title={all ? "Supprimer la série ?" : "Supprimer ?"} onClose={onClose} testID="event-remove">
                <Body>
                    {all
                        ? `« ${entry.title} » disparaîtra du calendrier à toutes ses dates, passées et à venir.`
                        : `« ${entry.title} », ${formatLongDate(entry.start_date)}, sera effacé${series ? ". Les autres dates restent" : ""}.`}
                </Body>
                <Problem>{error}</Problem>
                <Button kind="danger" label="Oui, supprimer" disabled={busy} onPress={() => run(() => calendarService.remove(entry, step.scope), `« ${entry.title} » est supprimé.`)} />
                <Button kind="link" label="Annuler" disabled={busy} onPress={() => setStep({ kind: "show" })} />
            </BottomSheet>
        );
    }

    return (
        <BottomSheet title={entry.title} onClose={onClose} testID="event-show">
            <Body>{whenOf(entry)}</Body>
            <Body muted>{[kindLabel(entry.type), namesText(names), entry.is_recurring && entry.recurrence ? repeatText(entry.recurrence).toLowerCase() : ""].filter(Boolean).join(" · ")}</Body>
            {entry.notes && <Body>{entry.notes}</Body>}
            <Problem>{error}</Problem>
            <Button
                label={entry.is_done ? "Finalement, pas encore fait" : "C'est fait"}
                kind={entry.is_done ? "outline" : "primary"}
                disabled={busy}
                onPress={() => run(() => calendarService.setDone(entry, !entry.is_done), entry.is_done ? `« ${entry.title} » est de nouveau à faire.` : `« ${entry.title} » est noté comme fait.`)}
            />
            <Button kind="outline" label={series ? "Modifier ce jour-là" : "Modifier"} disabled={busy} onPress={() => setStep({ kind: "edit", scope: "single" })} />
            {series && <Button kind="outline" label="Modifier toute la série" disabled={busy} onPress={() => setStep({ kind: "edit", scope: "series" })} />}
            <Button kind="dangerOutline" label={series ? "Supprimer ce jour-là" : "Supprimer"} disabled={busy} onPress={() => setStep({ kind: "remove", scope: "single" })} />
            {series && <Button kind="dangerOutline" label="Supprimer toute la série" disabled={busy} onPress={() => setStep({ kind: "remove", scope: "series" })} />}
        </BottomSheet>
    );
};
