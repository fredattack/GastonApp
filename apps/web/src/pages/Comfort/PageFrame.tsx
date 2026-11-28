import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "@phosphor-icons/react";

interface PageFrameProps {
    title: string;
    testId: string;
    children: React.ReactNode;
}

/** Cadre commun des pages rangées derrière « Plus ». */
const PageFrame: React.FC<PageFrameProps> = ({ title, testId, children }) => (
    <div className="mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto p-3" data-testid={testId}>
        <Link
            to="/plus"
            className="inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
        >
            <ArrowLeft size={20} aria-hidden="true" /> Plus
        </Link>
        <h1 className="mb-3 text-2xl font-bold">{title}</h1>
        {children}
    </div>
);

export const card = "rounded-2xl border border-feuille-line bg-feuille-surface p-4";
export const bigButton =
    "flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 text-lg font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-60";
export const field =
    "mt-1 block min-h-[52px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 py-2 text-lg text-feuille-ink placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none";

export const LoadError: React.FC<{ onRetry: () => void; what: string }> = ({ onRetry, what }) => (
    <div role="alert" data-testid="page-error" className="rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-4 text-lg">
        {what} n&apos;a pas pu être chargé. Vérifiez le réseau.
        <button type="button" onClick={onRetry} className={`${bigButton} mt-3 bg-feuille-sauge text-white`}>
            Réessayer
        </button>
    </div>
);

export default PageFrame;
