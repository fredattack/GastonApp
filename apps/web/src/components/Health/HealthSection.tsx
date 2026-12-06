import React, { PropsWithChildren } from "react";

interface HealthSectionProps {
    title: string;
    testId: string;
}

const HealthSection: React.FC<PropsWithChildren<HealthSectionProps>> = ({ title, testId, children }) => (
    <section aria-label={title} data-testid={testId} className="space-y-1.5">
        <h2 className="px-1 text-base font-bold uppercase tracking-wide text-feuille-muted">{title}</h2>
        {children}
    </section>
);

export const EmptyCard: React.FC<{ testId: string; children: React.ReactNode }> = ({ testId, children }) => (
    <p data-testid={testId} className="rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2.5 text-base">
        {children}
    </p>
);

export default HealthSection;
