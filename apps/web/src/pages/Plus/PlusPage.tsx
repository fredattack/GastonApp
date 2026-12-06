import React from "react";
import { Link } from "react-router-dom";
import {
    Monitor,
    Suitcase,
    ClockCounterClockwise,
    Package,
    UsersThree,
    ForkKnife,
    Microphone,
    SquaresFour,
    User,
    IdentificationCard,
    CaretRight,
    PawPrint,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

export interface PlusEntry {
    to: string;
    label: string;
    hint: string;
    icon: Icon;
    testId: string;
}

/**
 * Ce qui n'est pas dans la barre de navigation. Aucune entrée ne double la barre.
 */
export const PLUS_ENTRIES: PlusEntry[] = [
    {
        to: "/content/pets",
        label: "Animaux",
        hint: "Les fiches : santé, soins, alimentation, photos",
        icon: PawPrint,
        testId: "plus-animaux",
    },
    {
        to: "/foyer",
        label: "Mon foyer",
        hint: "Inviter quelqu'un à voir la feuille",
        icon: UsersThree,
        testId: "plus-foyer",
    },
    {
        to: "/mur",
        label: "Mode mur",
        hint: "La feuille en plein écran, pour une tablette",
        icon: Monitor,
        testId: "plus-mur",
    },
    {
        to: "/vacances",
        label: "Gardien et vacances",
        hint: "Un lien et des consignes pour la personne qui garde",
        icon: Suitcase,
        testId: "plus-vacances",
    },
    {
        to: "/historique",
        label: "Historique",
        hint: "Les 30 derniers jours : nourri ou non, par qui",
        icon: ClockCounterClockwise,
        testId: "plus-historique",
    },
    {
        to: "/reserves",
        label: "Réserves",
        hint: "Combien de jours de croquettes et de pâtée il reste",
        icon: Package,
        testId: "plus-reserves",
    },
    {
        to: "/feeding",
        label: "Repas par animal",
        hint: "L'autre écran des repas, par animal et par créneau",
        icon: ForkKnife,
        testId: "plus-repas-par-animal",
    },
    {
        to: "/compte",
        label: "Mon compte",
        hint: "Se déconnecter, supprimer son compte",
        icon: User,
        testId: "plus-compte",
    },
    {
        to: "/profile",
        label: "Mon profil",
        hint: "Nom, adresse e-mail, conditions et confidentialité",
        icon: IdentificationCard,
        testId: "plus-profil",
    },
    {
        to: "/components-showcase",
        label: "Page de démonstration",
        hint: "Catalogue des composants, pour le développement",
        icon: SquaresFour,
        testId: "plus-demonstration",
    },
];

const PlusPage: React.FC = () => (
    <div
        className="mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto p-3"
        data-testid="plus-page"
    >
        <h1 className="mb-4 text-2xl font-bold text-feuille-ink">Plus</h1>
        <ul className="overflow-hidden rounded-2xl border border-feuille-line bg-feuille-surface">
            {PLUS_ENTRIES.map((entry) => {
                const EntryIcon = entry.icon;
                return (
                    <li
                        key={entry.to}
                        className="border-b border-feuille-line last:border-b-0"
                    >
                        <Link
                            to={entry.to}
                            data-testid={entry.testId}
                            className="flex min-h-[64px] items-center gap-4 px-4 py-3 text-feuille-ink hover:bg-feuille-sauge-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-feuille-sauge"
                        >
                            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-feuille-sauge-soft text-feuille-sauge">
                                <EntryIcon size={24} aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-lg font-semibold leading-tight">
                                    {entry.label}
                                </span>
                                <span className="block text-base text-feuille-muted">
                                    {entry.hint}
                                </span>
                            </span>
                            <CaretRight
                                size={20}
                                className="flex-shrink-0 text-feuille-muted"
                                aria-hidden="true"
                            />
                        </Link>
                    </li>
                );
            })}
        </ul>
    </div>
);

export default PlusPage;
