import React from "react";
import type { HealthAppointment } from "@gastonapp/shared/types/health";
import { formatShortDate, formatTime } from "@gastonapp/shared/utils/sheet";
import { namesText } from "@gastonapp/shared/utils/health";
import { EmptyCard } from "./HealthSection";

const TYPE_LABELS: Record<string, string> = {
    medical: "Soin",
    appointment: "Rendez-vous",
    vaccination: "Vaccin",
    deworming: "Vermifuge",
    medication: "Médicament",
};

export const appointmentWhen = (appointment: HealthAppointment): string => {
    const day = formatShortDate(appointment.start_date);
    const label = day.charAt(0).toUpperCase() + day.slice(1);
    return appointment.is_full_day ? label : `${label} ${formatTime(appointment.start_date)}`;
};

const AppointmentsList: React.FC<{ appointments: HealthAppointment[]; emptyText: string }> = ({ appointments, emptyText }) => {
    if (appointments.length === 0) return <EmptyCard testId="appointments-empty">{emptyText}</EmptyCard>;
    return (
        <ul className="space-y-1.5" data-testid="appointments">
            {appointments.map((appointment) => (
                <li
                    key={`${appointment.id ?? appointment.master_id}-${appointment.start_date}`}
                    data-testid="appointment"
                    data-overdue={appointment.is_overdue}
                    className={`rounded-2xl bg-feuille-surface px-3 py-2 leading-tight ${
                        appointment.is_overdue ? "border-2 border-feuille-danger" : "border border-feuille-line"
                    }`}
                >
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[1.1em] font-bold">
                        {appointment.is_overdue ? appointment.title : appointmentWhen(appointment)}
                        {appointment.is_overdue ? (
                            <span className="rounded-md bg-feuille-danger-soft px-1.5 text-base font-semibold text-feuille-danger">en retard</span>
                        ) : (
                            appointment.pet_names.length > 0 && (
                                <span className="rounded-md bg-feuille-mou-soft px-1.5 text-base font-semibold text-feuille-mou">
                                    {namesText(appointment.pet_names)}
                                </span>
                            )
                        )}
                    </p>
                    <p className="mt-0.5 text-base text-feuille-muted">
                        {appointment.is_overdue
                            ? [`prévu ${appointmentWhen(appointment).toLowerCase()}`, namesText(appointment.pet_names)].filter(Boolean).join(" · ")
                            : `${TYPE_LABELS[appointment.type] ?? "Santé"} : ${appointment.title}`}
                    </p>
                </li>
            ))}
        </ul>
    );
};

export default AppointmentsList;
