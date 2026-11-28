import React, { PropsWithChildren } from "react";
import { NavLink } from "react-router-dom";
import App from "../../App";
import { NAV_ITEMS } from "../Navigation/navigationItems";

/**
 * Cadre épuré des écrans du quotidien : le contenu, et deux entrées de navigation
 * (en bas sur téléphone et tablette, à gauche sur ordinateur).
 */
const AppShell = ({ children }: PropsWithChildren) => (
    <App>
        <div className="flex h-[100dvh] flex-col bg-feuille-bg text-feuille-ink lg:flex-row">
            <nav
                aria-label="Navigation principale"
                data-testid="app-nav"
                className="order-last flex flex-shrink-0 border-t border-feuille-line bg-feuille-surface pb-[env(safe-area-inset-bottom)] lg:order-first lg:w-56 lg:flex-col lg:gap-1 lg:border-r lg:border-t-0 lg:p-3"
            >
                <span className="hidden px-3 pb-4 pt-2 text-2xl font-bold text-feuille-sauge lg:block">
                    Gaston
                </span>
                {NAV_ITEMS.map((item) => {
                    const ItemIcon = item.icon;
                    return (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.path === "/"}
                            data-testid={`nav-${item.testId}`}
                            className={({ isActive }) =>
                                `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-feuille-sauge lg:min-h-[48px] lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 ${
                                    isActive
                                        ? "text-feuille-sauge lg:bg-feuille-sauge lg:text-white"
                                        : "text-feuille-muted hover:text-feuille-ink lg:hover:bg-feuille-sauge-soft"
                                }`
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <ItemIcon
                                        size={26}
                                        weight={isActive ? "fill" : "regular"}
                                        aria-hidden="true"
                                    />
                                    <span>{item.label}</span>
                                </>
                            )}
                        </NavLink>
                    );
                })}
            </nav>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        </div>
    </App>
);

export default AppShell;
