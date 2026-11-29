import React, { PropsWithChildren } from "react";
import App from "../../App";
import NavLinks from "../Navigation/NavLinks";

/**
 * Cadre épuré des écrans du quotidien : le contenu, et les entrées de navigation
 * (en bas sur téléphone et tablette, à gauche sur ordinateur).
 */
const AppShell = ({ children }: PropsWithChildren) => (
    <App>
        <div className="flex h-[100dvh] flex-col bg-feuille-bg text-feuille-ink lg:flex-row">
            <nav
                aria-label="Navigation principale"
                data-testid="app-nav"
                className="relative z-10 order-last flex flex-shrink-0 border-t border-feuille-line bg-feuille-surface pb-[env(safe-area-inset-bottom)] lg:order-first lg:w-56 lg:flex-col lg:gap-1 lg:border-r lg:border-t-0 lg:p-3"
            >
                <span className="hidden px-3 pb-4 pt-2 text-2xl font-bold text-feuille-sauge lg:block">
                    Gaston
                </span>
                <NavLinks testIdPrefix="nav" />
            </nav>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        </div>
    </App>
);

export default AppShell;
