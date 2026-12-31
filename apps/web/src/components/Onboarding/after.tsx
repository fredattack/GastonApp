import React, { useState } from "react";
import { BowlFood, CaretRight, CheckCircle, FirstAidKit, Package, SuitcaseRolling, UsersThree } from "@phosphor-icons/react";
import type { AfterStep } from "@gastonapp/shared/types/onboarding";
import { VET_NOTICE } from "@gastonapp/shared/utils/assistant";
import { KILOS_ERROR } from "@gastonapp/shared/utils/comfort";
import { INVITATION_TEXT } from "@gastonapp/shared/utils/household";
import { AFTER_ROWS } from "@gastonapp/shared/utils/onboarding";
import { type OnboardingEngine, type OnboardingState, stockDays, stockProblem } from "@gastonapp/shared/utils/onboardingEngine";
import { formatGrams } from "@gastonapp/shared/utils/sheet";
import { field } from "../../pages/Comfort/PageFrame";
import { householdService, joinUrl } from "../../services/HouseholdService";
import { Lead, muted, outline, Panel, primary, Row, Rows, WithIcon, Words } from "./bits";

const ICONS = { meals: BowlFood, care: FirstAidKit, stock: Package, people: UsersThree };
type Opening = keyof typeof AFTER_ROWS;

/** Ce qui peut se préparer une fois les fiches créées, dans l'ordre qu'on veut. */
export const AfterRows: React.FC<{ done: AfterStep[]; onOpen: (step: Opening) => void }> = ({ done, onOpen }) => (
    <Rows>
        {(Object.keys(AFTER_ROWS) as Opening[]).map((step) => {
            const Glyph = ICONS[step];
            return (
                <Row key={step} onClick={() => onOpen(step)}>
                    <Glyph size={28} className="flex-shrink-0 text-feuille-sauge" aria-hidden="true" />
                    <Words title={AFTER_ROWS[step].title} lines={[AFTER_ROWS[step].detail]} />
                    {done.includes(step) ? (
                        <CheckCircle size={24} weight="fill" className="text-feuille-sauge" aria-hidden="true" />
                    ) : (
                        <CaretRight size={22} className="text-feuille-sauge" aria-hidden="true" />
                    )}
                </Row>
            );
        })}
    </Rows>
);

interface StepProps {
    state: OnboardingState;
    engine: OnboardingEngine;
}

/** Les menus ou les soins compris, avant de les écrire. */
export const ReviewRows: React.FC<StepProps> = ({ state, engine }) =>
    state.review && (
        <>
            <Panel tone="ask" testId="onboarding-review">
                <Lead>{state.draft.step === "meals" ? "Je note ces menus, par animal ?" : "Je note ces soins ?"}</Lead>
                <Rows>
                    {state.review.rows.map((row) => (
                        <Row key={`${row.who}-${row.lines.join()}`}>
                            <Words title={row.who ?? row.lines[0]} lines={row.who ? row.lines : row.lines.slice(1)} />
                        </Row>
                    ))}
                </Rows>
                <button type="button" className={primary} disabled={state.busy !== null} onClick={engine.confirm}>
                    Confirmer
                </button>
            </Panel>
            <p className={muted}>{VET_NOTICE}</p>
        </>
    );

export const Stock: React.FC<StepProps> = ({ state, engine }) => {
    const { stock, draft, busy } = state;
    const [tried, setTried] = useState(false);
    const typed = stock.some((row) => row.kilos.trim() !== "");
    if (stock.length === 0 || (draft.mode === "assistant" && !typed)) {
        return draft.mode === "manual" ? <p className={muted}>Les réserves se comptent à partir des menus. Notez d&apos;abord les repas, puis revenez dans Plus, puis Réserves.</p> : null;
    }
    return (
        <>
            <Panel tone="ask" testId="onboarding-stock">
                <Lead>{typed ? "Je note ces réserves ?" : "Ce qui reste, en kilos"}</Lead>
                {stock.map((row) => {
                    const days = stockDays(row);
                    return (
                        <label key={row.food} className="block text-base font-semibold">
                            {row.food}, en kilos
                            <input inputMode="decimal" value={row.kilos} autoComplete="off" onChange={(event) => engine.typeStock(row.food, event.target.value)} className={field} />
                            {row.daily > 0 && (
                                <span className="mt-1 block font-normal text-feuille-muted">
                                    {formatGrams(row.daily)} par jour{days !== null && `, environ ${days} jour${days > 1 ? "s" : ""}`}
                                </span>
                            )}
                        </label>
                    );
                })}
                {tried && stockProblem(stock) && (
                    <p role="alert" className="text-base font-semibold text-feuille-danger">
                        {KILOS_ERROR}
                    </p>
                )}
                <button
                    type="button"
                    className={primary}
                    disabled={busy !== null || !typed}
                    onClick={() => {
                        setTried(true);
                        if (!stockProblem(stock)) engine.saveStock();
                    }}
                >
                    Confirmer
                </button>
            </Panel>
            {stock.some((row) => row.daily > 0) && <p className={muted}>Calculé à partir des menus que vous avez confirmés.</p>}
        </>
    );
};

export const People: React.FC<{ onDone: () => void }> = ({ onDone }) => {
    const [url, setUrl] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);

    /** Le partage du téléphone s'il existe, sinon le presse-papiers ; le lien reste écrit dans tous les cas. */
    const send = async () => {
        setBusy(true);
        setMessage(null);
        try {
            const link = joinUrl((await householdService.joinLink()).token);
            setUrl(link);
            if (navigator.share) {
                await navigator.share({ title: "Gaston", text: INVITATION_TEXT, url: link }).catch(() => undefined);
            } else {
                await navigator.clipboard.writeText(link).then(
                    () => setMessage("Le lien est copié. Collez-le dans un message."),
                    () => setMessage("Copiez le lien ci-dessus, puis collez-le dans un message."),
                );
            }
        } catch {
            setMessage("Le lien n'est pas disponible pour l'instant. Réessayez.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Panel tone="ask">
                <Lead>Envoyez-leur ce lien. Le même sert pour tout le monde.</Lead>
                <p className="text-lg">Ces personnes verront les mêmes animaux, repas, soins et rendez-vous que vous, et ce qui est déjà fait.</p>
                {url && (
                    <p data-testid="onboarding-link" className="select-all break-all rounded-xl border-2 border-feuille-line bg-white p-3 text-base font-semibold">
                        {url}
                    </p>
                )}
                {message && (
                    <p role="status" className="text-base font-semibold">
                        {message}
                    </p>
                )}
                <button type="button" className={primary} disabled={busy} onClick={send}>
                    Envoyer le lien
                </button>
            </Panel>
            <Panel tone="plain">
                <WithIcon icon={SuitcaseRolling}>Vous partez quelques jours ? Un remplaçant peut suivre la journée sans compte, avec un lien qui s&apos;arrête à votre retour.</WithIcon>
            </Panel>
            <button type="button" className={outline} onClick={onDone}>
                Continuer
            </button>
        </>
    );
};
