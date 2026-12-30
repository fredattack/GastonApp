import React from "react";
import { Check } from "@phosphor-icons/react";

/** Une coche faite par quelqu'un d'autre : elle se voit, elle ne s'enlève pas d'ici. */
const LockedCheck: React.FC = () => (
    <span
        data-testid="locked-check"
        aria-hidden="true"
        className="flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-full border-[3px] border-feuille-line bg-feuille-sauge-soft text-feuille-sauge"
    >
        <Check size={28} weight="bold" />
    </span>
);

export default LockedCheck;
