export type HealthEventType = "medical" | "appointment" | "vaccination" | "deworming" | "medication";

export interface HealthAppointment {
    id: number | null;
    master_id: number | null;
    title: string;
    type: HealthEventType;
    start_date: string;
    is_full_day: boolean;
    is_overdue: boolean;
    pet_names: string[];
}

export interface HealthWeight {
    pet_id: number;
    pet_name: string;
    value: number;
    unit: string;
    measured_at: string;
    previous_value: number | null;
    previous_measured_at: string | null;
}

export interface HealthSummary {
    appointments: HealthAppointment[];
    weights: HealthWeight[];
}
