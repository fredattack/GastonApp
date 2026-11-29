import {
    CalendarBlank,
    DotsThreeCircle,
    ForkKnife,
    Heartbeat,
    Microphone,
    PawPrint,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

export interface NavItem {
    path: string;
    icon: Icon;
    label: string;
    testId: string;
    featured?: boolean;
    longLabel?: string;
}

/**
 * Les entrées directes, dans l'ordre d'affichage. L'entrée « featured » (l'assistant vocal)
 * est le bouton rond au centre de la barre du bas.
 */
export const NAV_ITEMS: NavItem[] = [
    { path: "/", icon: ForkKnife, label: "Repas", testId: "repas" },
    {
        path: "/content/pets",
        icon: PawPrint,
        label: "Animaux",
        testId: "animaux",
    },
    {
        path: "/ai-assistant",
        icon: Microphone,
        label: "Assistant",
        longLabel: "Assistant vocal",
        testId: "assistant",
        featured: true,
    },
    {
        path: "/calendar",
        icon: CalendarBlank,
        label: "Agenda",
        testId: "agenda",
    },
    {
        path: "/tableau-de-bord",
        icon: Heartbeat,
        label: "Santé",
        testId: "sante",
    },
    { path: "/plus", icon: DotsThreeCircle, label: "Plus", testId: "plus" },
];

