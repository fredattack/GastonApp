import type { SitterLinkDraft } from "../api/sitter";
import { dayKey } from "./sheet";

export const SITTER_INTRO =
    "Envoyez la feuille du jour à la personne qui s'occupe des animaux. Elle l'ouvre par un lien, sans compte, et coche ce qui est fait. Le lien s'arrête le soir de votre retour.";

export const SITTER_TEXT = "La feuille de nos animaux pendant notre absence : les repas et les soins du jour, à cocher quand c'est fait.";

export const SITTER_MAX_DAYS = 90;

/** Ce que le formulaire contient ; `until` est null tant que la date n'est pas complète. */
export interface SitterForm {
    label: string;
    until: string | null;
    instructions: string;
}

export const EMPTY_SITTER_FORM: SitterForm = { label: "", until: "", instructions: "" };

export const lastSitterDay = (now: Date = new Date()): string => dayKey(new Date(now.getTime() + SITTER_MAX_DAYS * 24 * 3600 * 1000));

/** La première chose à corriger, ou null si le lien peut partir. */
export const sitterProblem = (form: SitterForm, now: Date = new Date()): string | null => {
    if (form.label.trim() === "") return "Indiquez pour qui est ce lien. Exemple : la voisine";
    if (form.until === null) return "Cette date n'est pas complète.";
    if (form.until === "") return "Indiquez le jour de votre retour.";
    if (form.until < dayKey(now)) return "Le jour du retour est déjà passé.";
    if (form.until > lastSitterDay(now)) return `Un lien dure ${SITTER_MAX_DAYS} jours au plus.`;
    return null;
};

export const sitterDraft = (form: SitterForm): SitterLinkDraft => ({
    label: form.label.trim(),
    until: form.until ?? "",
    instructions: form.instructions.trim() || null,
});
