export type RepeatUnit = "daily" | "weekly" | "monthly";

export interface Recurrence {
    frequency_type: RepeatUnit;
    frequency: number;
    days?: string[] | null;
    end_date?: string | null;
    occurrences?: number | null;
}

export interface CalendarEntry {
    /** null pour une date calculée d'une série : elle se désigne par `master_id` et son jour. */
    id: number | null;
    master_id: number | null;
    title: string;
    type: string;
    petId: number[] | null;
    start_date: string;
    end_date: string | null;
    series_start: string | null;
    is_full_day: boolean;
    is_recurring: boolean;
    is_done: boolean;
    notes: string | null;
    recurrence?: Recurrence | null;
}

export interface CalendarDraft {
    title: string;
    type: string;
    petId: number[];
    start_date: string;
    end_date: string | null;
    is_full_day: boolean;
    is_recurring: boolean;
    notes: string | null;
    recurrence: Recurrence | null;
}

/** Sur une série : ce jour-là seulement, ou toutes les dates. */
export type CalendarScope = "single" | "series";
