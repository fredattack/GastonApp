import type { Subscription } from "../types/subscription";

/** Avec l'année : un abonnement peut courir jusqu'à l'an prochain. */
const formatDay = (date: string): string =>
    new Intl.DateTimeFormat("fr-BE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

export const INCLUDED = [
    "Tous vos animaux, sans limite.",
    "Toutes les personnes du foyer, avec un seul abonnement.",
    "Changer les menus, les animaux et les réserves.",
    "Parler à l'assistant.",
];

export const ALWAYS_OPEN = "Sans abonnement, vous pouvez toujours lire la feuille, cocher les repas et suivre les soins.";

export const DELETION_KEEPS_PAYING =
    "Supprimer votre compte n'arrête pas votre abonnement. Arrêtez-le d'abord dans l'App Store ou Google Play, sinon il continuera d'être prélevé.";

/** L'état en quelques mots, pour une liste. */
export const subscriptionLabel = ({ state }: Subscription): string =>
    ({ free: "", trial: "Essai en cours", active: "Actif", offered: "Offert", ended: "Essai terminé" })[state];

export const subscriptionText = ({ state, ends_on, will_renew, payer, mine }: Subscription): string => {
    const day = ends_on ? formatDay(ends_on) : null;
    if (state === "trial") return `Vous essayez Gaston gratuitement jusqu'au ${day}. Rien ne sera prélevé à la fin de l'essai.`;
    if (state === "offered") return `Gaston est offert à votre foyer jusqu'au ${day}.`;
    if (state === "ended") return "L'essai de votre foyer est terminé.";
    if (state === "free") return "Gaston est ouvert à tout le monde pour l'instant.";
    const who = mine ? "Votre abonnement couvre tout le foyer." : `L'abonnement de ${payer} couvre tout le foyer.`;
    if (!day) return who;
    return will_renew ? `${who} Il se renouvelle le ${day}.` : `${who} Il s'arrête le ${day}.`;
};

const PERIODS: Record<string, { price: string; renewal: string }> = {
    P1W: { price: "par semaine", renewal: "chaque semaine" },
    P1M: { price: "par mois", renewal: "chaque mois" },
    P3M: { price: "pour 3 mois", renewal: "tous les 3 mois" },
    P6M: { price: "pour 6 mois", renewal: "tous les 6 mois" },
    P1Y: { price: "par an", renewal: "chaque année" },
};

/** La durée telle que le magasin l'écrit (« P1Y »). Null si on ne sait pas la dire : on ne vend pas ce qu'on n'explique pas. */
export const periodText = (period: string | null) => (period ? (PERIODS[period] ?? null) : null);
