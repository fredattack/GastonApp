import React from "react";
import type { Icon } from "@phosphor-icons/react";
import { bigButton } from "../../pages/Comfort/PageFrame";

export const primary = `${bigButton} w-full bg-feuille-sauge text-white`;
export const outline = `${bigButton} w-full border-2 border-feuille-sauge bg-transparent text-feuille-sauge`;
export const danger = `${bigButton} w-full border-2 border-feuille-danger bg-transparent text-feuille-danger`;
export const link =
    "min-h-[44px] rounded-lg px-2 text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge disabled:opacity-60";
export const chip =
    "min-h-[44px] rounded-full border-2 bg-white px-4 text-base font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge";
export const muted = "text-base text-feuille-muted";

/** Ce que la personne vient de dire. */
export const Said: React.FC<{ children: string }> = ({ children }) => (
    <p data-testid="onboarding-said" className="ml-auto w-fit max-w-[88%] rounded-3xl rounded-br-md bg-feuille-sauge px-4 py-2.5 text-lg font-semibold text-white">
        <span className="sr-only">Vous : </span>
        {children}
    </p>
);

/** La question de Gaston. */
export const Asks: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <p data-testid="onboarding-question" aria-live="polite" className="w-fit max-w-[88%] rounded-3xl rounded-bl-md border border-feuille-line bg-feuille-surface px-4 py-2.5 text-lg font-semibold">
        {children}
    </p>
);

const TONES = {
    ask: "border-2 border-feuille-dur bg-feuille-dur-soft",
    done: "border-2 border-feuille-sauge bg-feuille-sauge-soft",
    danger: "border-2 border-feuille-danger bg-feuille-danger-soft",
    plain: "border border-feuille-line bg-feuille-surface",
};

/** Ce que Gaston a compris, à confirmer, ou ce qui n'a pas marché. */
export const Panel: React.FC<{ tone: keyof typeof TONES; children: React.ReactNode; testId?: string }> = ({ tone, children, testId }) => (
    <section data-testid={testId} className={`flex flex-col gap-3 rounded-3xl p-4 text-feuille-ink ${TONES[tone]}`}>
        {children}
    </section>
);

export const Lead: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-lg font-semibold">{children}</p>;

export const Rows: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <ul className="divide-y divide-feuille-line overflow-hidden rounded-2xl border border-feuille-line bg-feuille-surface">{children}</ul>
);

/** Une ligne ; elle s'ouvre si elle mène quelque part. */
export const Row: React.FC<{ children: React.ReactNode; onClick?: () => void; label?: string }> = ({ children, onClick, label }) => (
    <li>
        {onClick ? (
            <button
                type="button"
                aria-label={label}
                onClick={onClick}
                className="flex min-h-[48px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-feuille-sauge-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-feuille-sauge"
            >
                {children}
            </button>
        ) : (
            <div className="flex min-h-[48px] items-center gap-3 px-3 py-2">{children}</div>
        )}
    </li>
);

/** Un titre et son détail, à la place qui reste sur la ligne. */
export const Words: React.FC<{ title: string; lines?: string[] }> = ({ title, lines = [] }) => (
    <span className="min-w-0 flex-1">
        <span className="block break-words text-lg font-bold leading-snug">{title}</span>
        {lines.map((line) => (
            <span key={line} className="block text-base leading-snug text-feuille-muted">
                {line}
            </span>
        ))}
    </span>
);

export const WithIcon: React.FC<{ icon: Icon; children: React.ReactNode; tone?: string }> = ({ icon: Glyph, children, tone = "text-feuille-sauge" }) => (
    <p className="flex items-start gap-2 text-lg font-semibold">
        <Glyph size={26} className={`mt-0.5 flex-shrink-0 ${tone}`} aria-hidden="true" />
        <span>{children}</span>
    </p>
);

export const Progress: React.FC<{ value: number }> = ({ value }) => (
    <div role="progressbar" aria-label={`Étape ${value} sur 4`} aria-valuemin={1} aria-valuemax={4} aria-valuenow={value} className="flex gap-1.5 px-4 pb-2">
        {[1, 2, 3, 4].map((step) => (
            <span key={step} className={`h-1.5 flex-1 rounded-full ${step <= value ? "bg-feuille-sauge" : "bg-feuille-line"}`} />
        ))}
    </div>
);
