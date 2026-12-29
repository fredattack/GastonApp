import type { AxiosInstance } from "axios";
import type { CalendarDraft, CalendarEntry, CalendarScope } from "../types/calendar";

type Target = Pick<CalendarEntry, "id" | "master_id" | "start_date">;

const idOf = (entry: Target): number | null => entry.id ?? entry.master_id;

/** Le jour visé, pour ne toucher qu'à une date d'une série. */
const dayOf = (entry: Target, scope: CalendarScope) => (scope === "single" && entry.id === null ? { occurrence_date: entry.start_date.slice(0, 10) } : {});

export const createCalendarService = (http: AxiosInstance) => ({
    /** Jours au format AAAA-MM-JJ, tous deux compris. */
    async between(from: string, to: string): Promise<CalendarEntry[]> {
        const filters = { start_date: `${from} 00:00:00`, end_date: `${to} 23:59:59` };
        return (await http.get<{ data: CalendarEntry[] }>("/events/for-calendar", { params: { filters } })).data.data;
    },
    async create(draft: CalendarDraft): Promise<void> {
        await http.post("/events", draft);
    },
    async update(entry: Target, draft: CalendarDraft, scope: CalendarScope): Promise<void> {
        await http.put(`/events/${idOf(entry)}`, { ...draft, scope, ...dayOf(entry, scope) });
    },
    async remove(entry: Target, scope: CalendarScope): Promise<void> {
        await http.delete(`/events/${idOf(entry)}`, { params: { scope, ...dayOf(entry, scope) } });
    },
    async setDone(entry: Target, isDone: boolean): Promise<void> {
        await http.post("/events/change-done-status", {
            ...(entry.id === null ? { master_id: entry.master_id } : { id: entry.id }),
            is_done: isDone,
            date: entry.start_date,
        });
    },
});
