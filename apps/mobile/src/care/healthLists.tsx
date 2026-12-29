import type { HealthAppointment, HealthWeight } from "@gastonapp/shared/types/health";
import { namesText, weightChangeText, weightText } from "@gastonapp/shared/utils/health";
import { formatShortDate, formatTime } from "@gastonapp/shared/utils/sheet";
import { InfoCard, Line, Strong } from "@/ui/cards";

const TYPE_LABELS: Record<string, string> = {
    medical: "Soin",
    appointment: "Rendez-vous",
    vaccination: "Vaccin",
    deworming: "Vermifuge",
    medication: "Médicament",
};

const whenOf = (appointment: HealthAppointment): string =>
    appointment.is_full_day ? formatShortDate(appointment.start_date) : `${formatShortDate(appointment.start_date)} ${formatTime(appointment.start_date)}`;

export const Appointments = ({ items, onOpen }: { items: HealthAppointment[]; onOpen?: (date: string) => void }) =>
    items.map((item) => (
        <InfoCard key={`${item.id ?? item.master_id}-${item.start_date}`} tone={item.is_overdue ? "danger" : "plain"} onPress={onOpen && (() => onOpen(item.start_date))}>
            <Strong danger={item.is_overdue}>{item.is_overdue ? `En retard, prévu ${whenOf(item)}` : whenOf(item)}</Strong>
            <Line>{[`${TYPE_LABELS[item.type] ?? "Santé"} : ${item.title}`, namesText(item.pet_names)].filter((part) => part !== "").join(" · ")}</Line>
        </InfoCard>
    ));

export const Weights = ({ items }: { items: HealthWeight[] }) =>
    items.map((item) => {
        const change = weightChangeText(item);
        return (
            <InfoCard key={item.pet_id}>
                <Strong>
                    {item.pet_name} · {weightText(item)}
                </Strong>
                <Line>
                    pesé le {formatShortDate(item.measured_at)}
                    {change && item.previous_measured_at ? `, ${change} depuis le ${formatShortDate(item.previous_measured_at)}` : ""}
                </Line>
            </InfoCard>
        );
    });
