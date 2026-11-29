import React from "react";
import NavLinks from "./NavLinks";

const TabBar: React.FC = () => (
    <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-feuille-line bg-feuille-surface pb-[env(safe-area-inset-bottom)] dark:border-gray-800 dark:bg-gray-900 lg:hidden"
        aria-label="Navigation principale mobile"
        data-testid="mobile-tab-bar"
    >
        <NavLinks testIdPrefix="tab" darkAware />
    </nav>
);

export default TabBar;
