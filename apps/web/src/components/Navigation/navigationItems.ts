import {
    CalendarBlank,
    DotsThreeCircle,
    ForkKnife,
    Heartbeat,
    Microphone,
    PawPrint,
    SunHorizon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

export interface NavItem {
    path: string;
    icon: Icon;
    label: string;
    testId: string;
    featured?: boolean;
    longLabel?: string;
    alsoActiveOn?: string[];
    sidebarOnly?: boolean;
}

/**
 * Les entrées directes, dans l'ordre d'affichage. L'entrée « featured » (l'assistant vocal)
 * est le bouton rond au centre de la barre du bas.
 */
export const NAV_ITEMS: NavItem[] = [
    {
        path: "/aujourdhui",
        icon: SunHorizon,
        label: "Aujourd'hui",
        testId: "aujourdhui",
    },
    {
        path: "/",
        icon: ForkKnife,
        label: "Repas",
        testId: "repas",
        alsoActiveOn: ["/feuille"],
    },
    {
        path: "/content/pets",
        icon: PawPrint,
        label: "Animaux",
        testId: "animaux",
        sidebarOnly: true,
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
        path: "/sante",
        icon: Heartbeat,
        label: "Santé",
        testId: "sante",
    },
    { path: "/plus", icon: DotsThreeCircle, label: "Plus", testId: "plus" },
];


export const BAR_ITEMS: NavItem[] = NAV_ITEMS.filter((item) => !item.sidebarOnly);

export const isItemActive = (item: NavItem, pathname: string): boolean => {
    const paths = [item.path, ...(item.alsoActiveOn ?? [])];
    return paths.some((path) =>
        path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`),
    );
};
