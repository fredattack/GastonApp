import type { HistoryDay, StockEstimate } from "../api/comfort";
import { formatDay, formatLongDate } from "./sheet";

export const kilosText = (grams: number): string => `${new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 1 }).format(grams / 1000)}\u00a0kg`;

/** « 12,5 » kilos en grammes, ou null si ce n'est pas un nombre. */
export const gramsFromKilos = (typed: string): number | null => {
    const value = Number(typed.trim().replace(",", "."));
    return typed.trim() !== "" && Number.isFinite(value) && value >= 0 ? Math.round(value * 1000) : null;
};

export const KILOS_ERROR = "Indiquez ce qu'il reste, en kilos. Exemple : 12,5";

/** Combien de temps la réserve tient, et ce qu'il en reste ; null si on ne peut pas l'estimer. */
export const stockLeft = (item: StockEstimate): { days: string; details: string } | null =>
    item.days_left !== null && item.remaining !== null && item.measured_on
        ? {
              days: `Il reste environ ${item.days_left} jour${item.days_left > 1 ? "s" : ""}`,
              details: `soit environ ${kilosText(item.remaining)}, noté ${formatDay(item.measured_on)}.`,
          }
        : null;

export const stockUnknown = (item: StockEstimate): string => (item.measured === null ? "Réserve pas encore notée." : "Aucun menu en service pour cet aliment.");

const HISTORY_LABELS: Record<HistoryDay["status"], string> = { all: "Tout a été donné", partial: "Donné en partie", none: "Rien de coché" };

export const historyLabel = (day: HistoryDay): string => (day.expected === 0 && day.done === 0 ? "Aucun menu ce jour-là" : HISTORY_LABELS[day.status]);

export const historyTitle = (date: string): string => {
    const title = formatDay(date);
    return title === "aujourd'hui" || title === "hier" ? `${title}, ${formatLongDate(date)}` : title;
};

/** « : 5 repas sur 6, par Jean et Lou » */
export const historyDetails = (day: HistoryDay): string =>
    `${day.status !== "none" ? ` : ${day.done} repas sur ${day.expected}` : ""}${day.by.length > 0 ? `, par ${day.by.join(" et ")}` : ""}`;
