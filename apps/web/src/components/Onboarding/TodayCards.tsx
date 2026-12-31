import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle, Circle } from "@phosphor-icons/react";
import type { OnboardingRecord } from "@gastonapp/shared/types/onboarding";
import { incompleteTitle, missingText, resumeLines } from "@gastonapp/shared/utils/onboarding";
import { Lead, muted, outline, Panel, primary, Row, Rows, Words } from "./bits";

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Le parcours a été arrêté en route : il reprend au même endroit. */
export const ResumeCard: React.FC<{ record: OnboardingRecord; onLater: () => void }> = ({ record, onLater }) => {
    const lines = record.draft ? resumeLines(record.draft) : [];
    const started = lines.length > 0;
    return (
        <div className="space-y-2 px-3 pt-2">
            <Panel tone="ask" testId="onboarding-resume">
                <Lead>{started ? "On reprend où vous en étiez ?" : "Je prépare les fiches de vos animaux avec vous ?"}</Lead>
                {started && (
                    <Rows>
                        {lines.map((line) => (
                            <Row key={line.label}>
                                {line.detail.endsWith("à dire") ? (
                                    <Circle size={24} className="text-feuille-dur" aria-hidden="true" />
                                ) : (
                                    <CheckCircle size={24} weight="fill" className="text-feuille-sauge" aria-hidden="true" />
                                )}
                                <Words title={line.label} lines={[line.detail]} />
                            </Row>
                        ))}
                    </Rows>
                )}
                <Link to="/onboarding" className={primary}>
                    {started ? "Continuer avec Gaston" : "Commencer avec Gaston"}
                </Link>
                <button type="button" onClick={onLater} className={outline}>
                    Plus tard
                </button>
            </Panel>
            {started && !lines.some((line) => line.detail.startsWith("fiche")) && (
                <p className={`px-1 ${muted}`}>Vos réponses sont gardées. Aucune fiche n&apos;est créée tant que vous n&apos;avez pas confirmé.</p>
            )}
        </div>
    );
};

/** Les âges et les sexes qui manquent encore, sans presser personne. */
export const CompleteCard: React.FC<{ record: OnboardingRecord }> = ({ record }) => {
    const missing = missingText(record.incomplete ?? []);
    if (!missing) return null;
    return (
        <div className="px-3 pb-6">
            <h2 className="mb-1.5 mt-2 px-1 text-sm font-bold uppercase tracking-wide text-feuille-muted">Pour finir les fiches</h2>
            <Link
                to="/onboarding?completer=1"
                data-testid="onboarding-complete"
                className="block rounded-2xl border border-feuille-sauge bg-feuille-sauge-soft px-3 py-2.5 text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
            >
                <Words title={incompleteTitle(record.incomplete.length)} lines={[`${capital(missing)}. Quand vous voulez.`]} />
            </Link>
        </div>
    );
};
