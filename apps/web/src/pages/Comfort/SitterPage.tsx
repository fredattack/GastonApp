import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, Info } from "@phosphor-icons/react";
import { comfortService, SitterSheet } from "../../services/ComfortService";
import { isNetworkError } from "../../services/SheetService";
import type { MealSlot, SheetMeal } from "../../types/sheet";
import { foodTone, formatGrams, formatLongDate, formatTime, SLOT_LABELS } from "../../utils/sheet";
import TotalsBar, { TONE_STYLES } from "../../components/Sheet/TotalsBar";
import CheckedWith from "../../components/Sheet/CheckedWith";
import CareBlock from "../../components/Care/CareBlock";
import type { CareItem } from "../../types/care";

const CARE_SLOTS: MealSlot[] = ["morning", "noon", "evening"];

type State = "loading" | "ready" | "invalid" | "offline";

/**
 * La feuille vue par le gardien : sans compte, tout est écrit en clair,
 * chaque repas de la journée avec sa quantité.
 */
const SitterPage: React.FC = () => {
    const { token = "" } = useParams();
    const [sheet, setSheet] = useState<SitterSheet | null>(null);
    const [state, setState] = useState<State>("loading");
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setSheet(await comfortService.sitterSheet(token));
            setState("ready");
        } catch (err) {
            if (!isNetworkError(err)) setState("invalid");
            else setState((current) => (current === "ready" ? "ready" : "offline"));
        }
    }, [token]);

    useEffect(() => {
        load();
        const timer = window.setInterval(() => {
            if (document.visibilityState === "visible") load();
        }, 30_000);
        return () => window.clearInterval(timer);
    }, [load]);

    const toggle = async (meal: SheetMeal) => {
        setError(null);
        try {
            setSheet(await comfortService.sitterCheck(token, meal.schedule_ids, !meal.check));
        } catch {
            setError("La coche n'a pas pu être enregistrée. Vérifiez le réseau et réessayez.");
        }
    };

    const toggleCare = async (item: CareItem) => {
        setError(null);
        try {
            setSheet(
                await comfortService.sitterCareCheck(
                    token,
                    [{ treatment_id: item.treatment_id, meal_slot: item.meal_slot }],
                    !item.done,
                ),
            );
        } catch {
            setError("Le soin n'a pas pu être enregistré. Vérifiez le réseau et réessayez.");
        }
    };

    return (
        <div className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-feuille-bg text-feuille-ink" data-testid="sitter-page" data-state={state}>
            <header className="px-3 pt-3">
                <p className="text-lg font-bold text-feuille-sauge">Gaston</p>
                {state === "loading" && <p className="mt-3 text-lg" aria-busy="true">Ouverture de la feuille…</p>}
                {state === "invalid" && (
                    <div role="alert" data-testid="sitter-invalid" className="mt-3 rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-4">
                        <h1 className="text-2xl font-bold">Ce lien n&apos;est plus valable</h1>
                        <p className="mt-1 text-lg">Demandez un nouveau lien à la personne qui vous l&apos;a envoyé.</p>
                    </div>
                )}
                {state === "offline" && (
                    <div role="alert" data-testid="sitter-offline" className="mt-3 rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-4">
                        <h1 className="text-2xl font-bold">Pas de réseau</h1>
                        <p className="mt-1 text-lg">Impossible d&apos;ouvrir la feuille pour l&apos;instant. Réessayez dans un moment.</p>
                    </div>
                )}
                {sheet && state === "ready" && (
                    <>
                        <h1 className="text-2xl font-bold leading-tight" data-testid="sitter-title">
                            La feuille de « {sheet.family_name ?? "la maison"} »
                        </h1>
                        <p className="text-lg text-feuille-muted first-letter:uppercase">
                            {formatLongDate(sheet.date)}. Pour {sheet.sitter}.
                        </p>
                    </>
                )}
            </header>

            {sheet && state === "ready" && (
                <>
                    <main className="flex-1 space-y-3 p-3">
                        {sheet.instructions && (
                            <section className="rounded-2xl border-2 border-feuille-sauge bg-feuille-sauge-soft p-4" data-testid="sitter-notes">
                                <h2 className="flex items-center gap-2 text-xl font-bold text-feuille-sauge">
                                    <Info size={24} weight="bold" aria-hidden="true" /> Consignes
                                </h2>
                                <p className="mt-1 whitespace-pre-line text-lg">{sheet.instructions}</p>
                            </section>
                        )}

                        {error && (
                            <p role="alert" className="rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                                {error}
                            </p>
                        )}

                        <ul className="space-y-2" data-testid="sitter-lines">
                            {sheet.lines.map((line) => (
                                <li key={line.id} data-testid={`sitter-line-${line.id}`} data-label={line.label} className="rounded-2xl border border-feuille-line bg-feuille-surface p-3">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <h2 className="min-w-0 text-xl font-bold leading-tight">{line.label}</h2>
                                        <span className={`flex-shrink-0 rounded-md px-2 py-0.5 text-lg font-bold ${TONE_STYLES[foodTone(line.food_key)]}`}>
                                            {line.food_type.toLowerCase()}
                                        </span>
                                    </div>
                                    {line.note && <p className="mt-0.5 text-lg text-feuille-muted">{line.note}</p>}
                                    <ul className="mt-2 space-y-1.5">
                                        {line.meals.map((meal) => (
                                            <li key={meal.slot} className="flex min-h-[52px] items-center gap-3" data-testid="sitter-meal">
                                                <span className="min-w-0 flex-1 text-lg leading-tight">
                                                    <strong>{meal.label}</strong> : {formatGrams(meal.quantity)}
                                                    {line.quantity_per_pet !== null && ` (${formatGrams(line.quantity_per_pet, 2)} chacun)`}
                                                    {meal.check && (
                                                        <span className="block font-semibold text-feuille-sauge" data-testid="sitter-done">
                                                            Donné par {meal.check.by} à {formatTime(meal.check.at)}
                                                        </span>
                                                    )}
                                                </span>
                                                {meal.check_with ? (
                                                    <CheckedWith meal={meal} label={line.label} testId="sitter-check-with" />
                                                ) : sheet.can_check ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggle(meal)}
                                                        aria-pressed={!!meal.check}
                                                        data-testid="sitter-check"
                                                        aria-label={`${line.label}, ${meal.label.toLowerCase()} : ${meal.check ? "donné, annuler" : "marquer comme donné"}`}
                                                        className={`flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-full border-[3px] border-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 ${
                                                            meal.check ? "bg-feuille-sauge text-white" : "bg-white text-transparent"
                                                        }`}
                                                    >
                                                        <Check size={28} weight="bold" aria-hidden="true" />
                                                    </button>
                                                ) : (
                                                    !meal.check && <span className="flex-shrink-0 text-lg text-feuille-muted">pas encore coché</span>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </li>
                            ))}
                        </ul>
                        {CARE_SLOTS.map((slot) => (
                            <CareBlock
                                key={slot}
                                slotLabel={SLOT_LABELS[slot]}
                                items={sheet.care?.[slot] ?? []}
                                canCheck={sheet.can_check}
                                onToggle={toggleCare}
                            />
                        ))}
                        {!sheet.can_check && (
                            <p className="text-lg text-feuille-muted" data-testid="sitter-readonly">
                                Ce lien permet de lire la feuille. Les coches sont faites par le foyer.
                            </p>
                        )}
                    </main>
                    <div className="sticky bottom-0">
                        <TotalsBar totals={sheet.totals} />
                    </div>
                </>
            )}
        </div>
    );
};

export default SitterPage;
