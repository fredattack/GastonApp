import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, Info } from "@phosphor-icons/react";
import type { CareItem } from "@gastonapp/shared/types/care";
import type { SheetLine, SheetMeal } from "@gastonapp/shared/types/sheet";
import { foodTone, formatLongDate, formatTime, mealForSlot, MEAL_SLOTS, SLOT_LABELS } from "@gastonapp/shared/utils/sheet";
import CareBlock, { careKey } from "../../components/Care/CareBlock";
import CheckedWith from "../../components/Sheet/CheckedWith";
import LockedCheck from "../../components/Sheet/LockedCheck";
import TotalsBar, { amount, TONE_STYLES } from "../../components/Sheet/TotalsBar";
import { isNetworkError } from "../../services/SheetService";
import { sitterService, SitterSheet } from "../../services/SitterService";

type State = "loading" | "ready" | "invalid" | "offline";

const REFRESH_MS = 30_000;

const isGone = (error: unknown): boolean => (error as { response?: { status?: number } } | null)?.response?.status === 404;

const Alert: React.FC<{ title: string; testId: string; children: React.ReactNode }> = ({ title, testId, children }) => (
    <div role="alert" data-testid={testId} className="mt-3 rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-4">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-lg">{children}</p>
    </div>
);

/**
 * La feuille du jour pour la personne qui remplace le foyer : sans compte,
 * repas par repas, avec les consignes et une coche pour dire que c'est fait.
 */
const SitterPage: React.FC = () => {
    const { token = "" } = useParams();
    const [sheet, setSheet] = useState<SitterSheet | null>(null);
    const [state, setState] = useState<State>("loading");
    const [stale, setStale] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const request = useRef(0);

    const show = useCallback((next: SitterSheet) => {
        setSheet(next);
        setState("ready");
        setStale(false);
    }, []);

    const load = useCallback(async () => {
        const current = ++request.current;
        try {
            const next = await sitterService.sheet(token);
            if (current === request.current) show(next);
        } catch (err) {
            if (current !== request.current) return;
            if (isGone(err)) setState("invalid");
            else {
                setStale(true);
                setState((before) => (before === "ready" ? "ready" : "offline"));
            }
        }
    }, [token, show]);

    useEffect(() => {
        load();
        const refresh = () => document.visibilityState === "visible" && load();
        const timer = window.setInterval(refresh, REFRESH_MS);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
        };
    }, [load]);

    /** La réponse du serveur remplace la feuille : une lecture partie avant ne doit pas l'écraser. */
    const save = async (key: string, work: () => Promise<SitterSheet>) => {
        request.current += 1;
        setBusy(key);
        setError(null);
        try {
            const next = await work();
            request.current += 1;
            show(next);
        } catch (err) {
            if (isGone(err)) setState("invalid");
            else {
                setError(isNetworkError(err) ? "Pas de réseau : la coche n'est pas enregistrée. Réessayez." : "La coche n'a pas pu être enregistrée. Réessayez.");
                if (!isNetworkError(err)) load();
            }
        } finally {
            setBusy(null);
        }
    };

    const mealKey = (line: SheetLine, meal: SheetMeal) => `${line.id}-${meal.slot}`;
    const toggleMeal = (line: SheetLine, meal: SheetMeal) => save(mealKey(line, meal), () => sitterService.check(token, meal.schedule_ids, !meal.check));
    const toggleCare = (item: CareItem) =>
        save(careKey(item), () => sitterService.checkCare(token, [{ treatment_id: item.treatment_id, meal_slot: item.meal_slot }], !item.done));

    const mealCheck = (line: SheetLine, meal: SheetMeal) => {
        if (meal.check_with) return <CheckedWith meal={meal} label={line.label} testId="sitter-check-with" />;
        if (meal.check && meal.check.by !== sheet?.sitter) return <LockedCheck />;
        return (
            <button
                type="button"
                onClick={() => toggleMeal(line, meal)}
                disabled={busy !== null}
                aria-pressed={!!meal.check}
                data-testid="sitter-check"
                aria-label={`${line.label}, ${line.food_type.toLowerCase()}, ${meal.label.toLowerCase()} : ${meal.check ? "donné, annuler" : "marquer comme donné"}`}
                className={`flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-full border-[3px] border-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 ${
                    meal.check ? "bg-feuille-sauge text-white" : "bg-white text-transparent"
                } ${busy === mealKey(line, meal) ? "opacity-50" : ""}`}
            >
                <Check size={28} weight="bold" aria-hidden="true" />
            </button>
        );
    };

    // Le repas du moment vient en premier : personne ne doit cocher le matin en croyant cocher le soir.
    const sections =
        sheet && state === "ready"
            ? [...MEAL_SLOTS].sort((a, b) => Number(b === sheet.current_slot) - Number(a === sheet.current_slot)).map((slot) => ({
                  slot,
                  care: sheet.care[slot],
                  meals: sheet.lines.flatMap((line) => {
                      const meal = mealForSlot(line, slot);
                      return meal ? [{ line, meal }] : [];
                  }),
              })).filter(({ care, meals }) => care.length > 0 || meals.length > 0)
            : [];

    return (
        <div className="min-h-[100dvh] bg-feuille-bg text-feuille-ink" data-testid="sitter-page" data-state={state}>
            <div className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col">
                <header className="px-3 pt-3">
                    <p className="text-lg font-bold text-feuille-sauge">Gaston</p>
                    {state === "loading" && (
                        <p className="mt-3 text-lg" aria-busy="true">
                            Ouverture de la feuille…
                        </p>
                    )}
                    {state === "invalid" && (
                        <Alert title="Ce lien n'est plus valable" testId="sitter-invalid">
                            Demandez un nouveau lien à la personne qui vous l&apos;a envoyé.
                        </Alert>
                    )}
                    {state === "offline" && (
                        <Alert title="La feuille ne s'ouvre pas" testId="sitter-offline">
                            Vérifiez le réseau. La page réessaie toute seule.
                        </Alert>
                    )}
                    {sheet && state === "ready" && (
                        <>
                            <h1 className="text-2xl font-bold leading-tight" data-testid="sitter-title">
                                {sheet.family_name ? `Les animaux de « ${sheet.family_name} »` : "Les animaux à nourrir"}
                            </h1>
                            <p className="text-lg text-feuille-muted first-letter:uppercase">
                                {formatLongDate(sheet.date)}. Lien pour {sheet.sitter}, valable jusqu&apos;au {formatLongDate(sheet.until)}.
                            </p>
                        </>
                    )}
                </header>

                {sheet && state === "ready" && (
                    <>
                        <main className="flex-1 space-y-3 p-3">
                            {stale && (
                                <p role="status" data-testid="sitter-stale" className="rounded-xl border-2 border-feuille-dur bg-feuille-dur-soft p-3 text-lg font-semibold text-feuille-dur">
                                    Pas de réseau. Voici la feuille de {formatTime(sheet.generated_at)}.
                                </p>
                            )}
                            {error && (
                                <p role="alert" className="rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                                    {error}
                                </p>
                            )}
                            {sheet.instructions && (
                                <section className="rounded-2xl border-2 border-feuille-sauge bg-feuille-sauge-soft p-4" data-testid="sitter-notes">
                                    <h2 className="flex items-center gap-2 text-xl font-bold text-feuille-sauge">
                                        <Info size={24} weight="bold" aria-hidden="true" /> Consignes
                                    </h2>
                                    <p className="mt-1 whitespace-pre-line break-words text-lg">{sheet.instructions}</p>
                                </section>
                            )}
                            {sections.length === 0 && <p className="text-lg">Rien à donner aujourd&apos;hui.</p>}

                            {sections.map(({ slot, care, meals }) => (
                                <section key={slot} aria-label={SLOT_LABELS[slot]} data-testid={`sitter-${slot}`} className="space-y-2">
                                    <h2 className="flex items-center gap-2 px-1 pt-1 text-xl font-bold">
                                        {SLOT_LABELS[slot]}
                                        {slot === sheet.current_slot && (
                                            <span className="rounded-full bg-feuille-sauge px-3 py-0.5 text-base font-bold text-white" data-testid="sitter-now">
                                                maintenant
                                            </span>
                                        )}
                                    </h2>
                                    {meals.length > 0 && (
                                        <ul className="space-y-2">
                                            {meals.map(({ line, meal }) => (
                                                <li
                                                    key={line.id}
                                                    data-testid="sitter-meal"
                                                    data-label={line.label}
                                                    className="flex items-center gap-3 rounded-2xl border border-feuille-line bg-feuille-surface p-3"
                                                >
                                                    <div className="min-w-0 flex-1 text-lg leading-snug">
                                                        <h3 className="text-xl font-bold leading-tight">{line.label}</h3>
                                                        <p className="mt-1">
                                                            <span className={`mr-1 inline-block rounded-md px-2 font-bold ${TONE_STYLES[foodTone(line.food_key)]}`}>{line.food_type.toLowerCase()}</span>{" "}
                                                            <strong className="tabular-nums">{amount(meal.quantity, line.unit)}</strong>
                                                            {line.quantity_per_pet !== null && line.quantity_per_pet !== meal.quantity && ` (${amount(line.quantity_per_pet, line.unit)} chacun)`}
                                                        </p>
                                                        {line.note && <p className="text-feuille-muted">{line.note}</p>}
                                                        {meal.check && (
                                                            <p className="font-semibold text-feuille-sauge" data-testid="sitter-done">
                                                                Donné par {meal.check.by} à {formatTime(meal.check.at)}
                                                            </p>
                                                        )}
                                                    </div>
                                                    {mealCheck(line, meal)}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                    <CareBlock
                                        slotLabel={SLOT_LABELS[slot]}
                                        items={care}
                                        canCheck
                                        isLocked={(item) => item.done && item.given_by !== sheet.sitter}
                                        busy={busy}
                                        onToggle={toggleCare}
                                    />
                                </section>
                            ))}
                        </main>
                        {sheet.totals.by_food.length > 0 && (
                            <div className="sticky bottom-0">
                                <TotalsBar totals={sheet.totals} />
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default SitterPage;
