import { ForkKnife, DotsThreeCircle } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

export interface NavItem {
    path: string;
    icon: Icon;
    labelKey: string;
    label: string;
    testId: string;
}

/**
 * Navigation réduite à l'essentiel : les repas, et tout le reste derrière « Plus ».
 */
export const NAV_ITEMS: NavItem[] = [
    {
        path: "/",
        icon: ForkKnife,
        labelKey: "nav.feeding",
        label: "Repas",
        testId: "repas",
    },
    {
        path: "/plus",
        icon: DotsThreeCircle,
        labelKey: "nav.more",
        label: "Plus",
        testId: "plus",
    },
];
