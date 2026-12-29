import { createCalendarService } from "@gastonapp/shared/api/calendar";
import axiosClient from "../providers/apiClientProvider/axiosClient";
import RestEventRepository from "../repository/RestEventRepository";

const calendar = createCalendarService(axiosClient);

export default class EventService {
    private eventRepository: RestEventRepository;

    constructor() {
        this.eventRepository = new RestEventRepository();
    }

    async getEventsForPeriod(
        start_date: string,
        end_date: string,
    ): Promise<EventFormData[]> {
        try {
            return await this.eventRepository.fetchEventsForPeriod(
                start_date,
                end_date,
            );
        } catch (error) {
            console.error("Error fetching events for period:", error);
            throw error;
        }
    }

    /** Sur une série, « single » retire seulement le jour de cet événement. */
    delete = calendar.remove;

    async changeDoneStatus(event: Event) {
        const payload = {
            id: event.id,
            master_id: event.master_id,
            is_done: !event.is_done,
            date: event.start_date,
        };
        try {
            return await this.eventRepository
                .changeDoneStatus(payload)
                .then((resp) => {
                    return true;
                });
        } catch (error) {
            console.error("Error changing done status:", error);
            throw error;
        }
    }

    async update(
        event: EventFormData,
        withRecurrences: boolean,
        date: string | Date | null = null,
    ) {
        try {
            return await this.eventRepository.update(
                event,
                withRecurrences,
                date,
            );
        } catch (error) {
            console.error("Error updating event:", error);
            throw error;
        }
    }
}
