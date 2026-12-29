import type { CalendarEntry, CalendarScope } from "@gastonapp/shared/types/calendar";
import type { HouseholdPet } from "@gastonapp/shared/types/pet";
import { emptyEventForm, type EventForm, EVENT_KINDS, eventDraftOf, eventFormError, eventFormOf, kindLabel, repeatText, REPEATS } from "@gastonapp/shared/utils/calendar";
import { houseToday } from "@gastonapp/shared/utils/care";
import { typeClock } from "@gastonapp/shared/utils/phoneReminders";
import { useState } from "react";
import { calendarService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { Chip, DateField, Problem, Question } from "@/ui/form";
import { Body, Button, Field } from "@/ui/kit";

interface EventEditorProps {
    pets: HouseholdPet[];
    /** Jour proposé pour un nouvel événement. */
    day: string;
    entry?: CalendarEntry;
    scope?: CalendarScope;
    onSaved: (message: string) => void;
}

/** Ajouter un événement au calendrier, ou en modifier un : une seule date, ou toute la série. */
export const EventEditor = ({ pets, day, entry, scope = "single", onSaved }: EventEditorProps) => {
    const [form, setForm] = useState<EventForm>(() => (entry ? eventFormOf(entry, scope) : emptyEventForm(day, pets.length === 1 ? [pets[0].id] : [])));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const change = (patch: Partial<EventForm>) => setForm((current) => ({ ...current, ...patch }));

    const oneDate = entry !== undefined && entry.id === null && scope === "single";
    const kinds = EVENT_KINDS.some((kind) => kind.value === form.type) ? EVENT_KINDS : [...EVENT_KINDS, { value: form.type, label: kindLabel(form.type) }];
    const rhythm = form.recurrence;
    const isRhythm = (type: string, frequency: number) => rhythm?.frequency_type === type && rhythm.frequency === frequency;
    const unusual = rhythm && !REPEATS.some((repeat) => isRhythm(repeat.type, repeat.frequency));
    const everyone = pets.length > 1 && pets.every((pet) => form.petIds.includes(pet.id));

    const save = async () => {
        const problem = eventFormError(form, entry ? undefined : houseToday());
        setError(problem);
        if (problem) return;
        setBusy(true);
        try {
            const draft = eventDraftOf(form);
            if (entry) await calendarService.update(entry, draft, scope);
            else await calendarService.create(draft);
            onSaved(entry ? `« ${draft.title} » est modifié.` : `« ${draft.title} » est au calendrier.`);
        } catch (failure) {
            setError(errorText(failure, "L'événement n'a pas pu être enregistré. Réessayez."));
            setBusy(false);
        }
    };

    return (
        <>
            {oneDate && <Body muted>Seule cette date change. Les autres dates de la série restent comme elles sont.</Body>}
            <Field label="Quoi ?" value={form.title} maxLength={255} onChangeText={(title) => change({ title })} placeholder="Vaccin annuel, tonte…" />
            <Question label="Type">
                {kinds.map((kind) => (
                    <Chip key={kind.value} single label={kind.label} on={form.type === kind.value} onPress={() => change({ type: kind.value })} />
                ))}
            </Question>
            <Question label="Pour quel animal ?">
                {pets.length > 1 && <Chip label="Tous" on={everyone} onPress={() => change({ petIds: everyone ? [] : pets.map((pet) => pet.id) })} />}
                {pets.map((pet) => (
                    <Chip
                        key={pet.id}
                        label={pet.name}
                        on={form.petIds.includes(pet.id)}
                        onPress={() => change({ petIds: form.petIds.includes(pet.id) ? form.petIds.filter((id) => id !== pet.id) : [...form.petIds, pet.id] })}
                    />
                ))}
            </Question>
            <DateField label={form.recurrence ? "Premier jour" : "Quel jour ?"} value={form.day ?? ""} onChange={(next) => change({ day: next || null })} />
            <Question label="À quelle heure ?">
                <Chip label="Toute la journée" on={form.fullDay} onPress={() => change({ fullDay: !form.fullDay })} />
            </Question>
            {form.fullDay ? (
                <DateField label="Dernier jour, si cela dure (facultatif)" value={form.endDay ?? ""} onChange={(endDay) => change({ endDay })} />
            ) : (
                <Field label="Heure" value={form.clock} onChangeText={(text) => change({ clock: typeClock(text) })} placeholder="14:30" keyboardType="number-pad" maxLength={5} />
            )}
            {!oneDate && (
                <>
                    <Question label="Se répète ?">
                        <Chip single label="Non" on={!rhythm} onPress={() => change({ recurrence: null })} />
                        {REPEATS.map((repeat) => {
                            const next = { frequency_type: repeat.type, frequency: repeat.frequency };
                            return (
                                <Chip
                                    key={`${repeat.type}-${repeat.frequency}`}
                                    single
                                    label={repeatText(next)}
                                    on={isRhythm(repeat.type, repeat.frequency)}
                                    onPress={() => change({ recurrence: isRhythm(repeat.type, repeat.frequency) ? rhythm : next })}
                                />
                            );
                        })}
                        {unusual && <Chip single label={repeatText(rhythm)} on onPress={() => undefined} />}
                    </Question>
                    {rhythm && <DateField label="Jusqu'au (facultatif)" value={form.until ?? ""} onChange={(until) => change({ until })} />}
                </>
            )}
            <Field label="Note (facultatif)" value={form.notes} maxLength={1000} multiline onChangeText={(notes) => change({ notes })} placeholder="Adresse, carnet à prendre…" />
            <Problem>{error}</Problem>
            <Button label={entry ? "Enregistrer" : "Ajouter au calendrier"} onPress={save} disabled={busy} />
        </>
    );
};
