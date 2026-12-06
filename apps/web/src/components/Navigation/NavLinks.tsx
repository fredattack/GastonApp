import React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { isItemActive, NAV_ITEMS, NavItem } from "./navigationItems";

interface NavLinksProps {
    testIdPrefix: string;
    darkAware?: boolean;
}

const FOCUS =
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-feuille-sauge";

const featuredIndex = NAV_ITEMS.findIndex((item) => item.featured);
const BEFORE = NAV_ITEMS.slice(0, featuredIndex);
const FEATURED = NAV_ITEMS[featuredIndex];
const AFTER = NAV_ITEMS.slice(featuredIndex + 1);

const PlainLink = ({
    item,
    testIdPrefix,
    darkAware,
    pathname,
}: NavLinksProps & { item: NavItem; pathname: string }) => {
    const ItemIcon = item.icon;
    const idle = darkAware
        ? "text-feuille-muted hover:text-feuille-ink dark:text-gray-300 dark:hover:text-white lg:hover:bg-feuille-sauge-soft"
        : "text-feuille-muted hover:text-feuille-ink lg:hover:bg-feuille-sauge-soft";
    const current = darkAware
        ? "text-feuille-sauge dark:text-white lg:bg-feuille-sauge lg:text-white"
        : "text-feuille-sauge lg:bg-feuille-sauge lg:text-white";
    const isActive = isItemActive(item, pathname);
    const hiddenInBar = item.sidebarOnly ? "hidden lg:flex" : "flex";
    return (
        <Link
            to={item.path}
            aria-current={isActive ? "page" : undefined}
            data-testid={`${testIdPrefix}-${item.testId}`}
            className={`${hiddenInBar} min-h-[60px] min-w-[44px] flex-col items-center justify-center gap-0.5 min-[480px]:justify-end whitespace-nowrap px-0.5 pb-1.5 pt-2 text-base font-semibold max-[379px]:text-sm lg:min-h-[48px] lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 lg:py-0 ${FOCUS} ${
                isActive ? current : idle
            }`}
        >
            <ItemIcon
                size={26}
                weight={isActive ? "fill" : "regular"}
                aria-hidden="true"
            />
            <span
                className={
                    item.testId === "plus"
                        ? "max-[479px]:sr-only"
                        : undefined
                }
            >
                {item.label}
            </span>
        </Link>
    );
};

const FeaturedLink = ({ testIdPrefix, darkAware }: NavLinksProps) => {
    const ItemIcon = FEATURED.icon;
    const ring = darkAware
        ? "ring-feuille-surface dark:ring-gray-900"
        : "ring-feuille-surface";
    const text = darkAware
        ? "text-feuille-sauge dark:text-white lg:dark:text-feuille-sauge"
        : "text-feuille-sauge";
    return (
        <NavLink
            to={FEATURED.path}
            data-testid={`${testIdPrefix}-${FEATURED.testId}`}
            data-featured="true"
            aria-label={FEATURED.longLabel}
            className={({ isActive }) =>
                `flex min-h-[60px] min-w-[64px] flex-col items-center justify-end gap-0.5 whitespace-nowrap px-1 pb-1.5 max-[339px]:min-w-[56px] max-[339px]:px-0 text-base font-semibold lg:min-h-[52px] lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:border lg:px-2 lg:py-0 ${
                    isActive
                        ? "lg:border-feuille-sauge lg:bg-feuille-sauge-soft"
                        : "lg:border-transparent"
                } ${text} ${FOCUS}`
            }
        >
            <span
                data-testid={`${testIdPrefix}-${FEATURED.testId}-bouton`}
                className={`flex h-14 w-14 flex-shrink-0 -translate-y-3 items-center justify-center rounded-full bg-feuille-sauge text-white shadow-lg ring-4 min-[480px]:-mt-5 min-[480px]:translate-y-0 lg:mt-0 lg:h-9 lg:w-9 lg:translate-y-0 lg:shadow-none lg:ring-0 ${ring}`}
            >
                <ItemIcon size={28} weight="fill" aria-hidden="true" />
            </span>
            <span className="hidden min-[480px]:block lg:hidden">
                {FEATURED.label}
            </span>
            <span className="hidden lg:block">{FEATURED.longLabel}</span>
        </NavLink>
    );
};

/**
 * Les entrées, partagées par les deux cadres. Sous 1024 px : deux groupes de largeur
 * égale autour du bouton rond, qui reste donc exactement au centre (sous 340 px la place
 * manque, les groupes sont proportionnels à leur nombre d'entrées). À partir de 1024 px
 * les groupes s'effacent (`lg:contents`) et les entrées s'empilent dans l'ordre.
 */
const NavLinks: React.FC<NavLinksProps> = ({ testIdPrefix, darkAware }) => {
    const { pathname } = useLocation();
    return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[339px]:grid-cols-[2fr_auto_3fr] lg:flex lg:flex-col lg:gap-1">
        <div className="flex justify-around lg:contents">
            {BEFORE.map((item) => (
                <PlainLink
                    key={item.path}
                    item={item}
                    testIdPrefix={testIdPrefix}
                    darkAware={darkAware}
                    pathname={pathname}
                />
            ))}
        </div>
        <FeaturedLink testIdPrefix={testIdPrefix} darkAware={darkAware} />
        <div className="flex justify-around lg:contents">
            {AFTER.map((item) => (
                <PlainLink
                    key={item.path}
                    item={item}
                    testIdPrefix={testIdPrefix}
                    darkAware={darkAware}
                    pathname={pathname}
                />
            ))}
        </div>
    </div>
    );
};

export default NavLinks;
