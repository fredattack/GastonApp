import type { Household } from "../api/household";
import { namesPreview } from "./today";

/** Ce qu'une personne laisse derrière elle en changeant de foyer. */
export interface Leaving {
    household: Household;
    petNames: string[];
}

export const LEAVING_UNKNOWN = "Vous quitterez votre foyer actuel. Ses animaux, repas, soins et rendez-vous y restent : vous ne les verrez plus.";

export const INVITATION_TEXT = "Rejoins notre foyer sur Gaston pour suivre nos animaux : repas, soins et rendez-vous.";

/**
 * L'avertissement avant de changer de foyer ; null si la personne ne perd rien (seule, sans animal).
 * `null` en entrée : son foyer n'a pas pu être lu, on prévient quand même.
 */
export const leavingWarning = (leaving: Leaving | null): string | null => {
    if (!leaving) return LEAVING_UNKNOWN;
    const { household, petNames } = leaving;
    const others = household.members.filter((member) => !member.is_me).map((member) => member.name);
    if (petNames.length === 0 && others.length === 0) return null;
    const stay = petNames.length > 0 ? `Vos animaux y restent (${namesPreview(petNames)}), avec leurs repas, soins et rendez-vous : vous ne les verrez plus.` : null;
    const people = others.length > 0 ? `${namesPreview(others)} y ${others.length > 1 ? "restent" : "reste"} aussi.` : "Vous y êtes la seule personne : plus personne ne les verra.";
    return ["Vous quitterez votre foyer actuel.", stay, people].filter(Boolean).join(" ");
};
