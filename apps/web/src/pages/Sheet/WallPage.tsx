import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowsOut, Check, X } from "@phosphor-icons/react";
import { useAuthContext } from "../../contexts/AuthContext";
import { useSheet } from "../../hooks/useSheet";
import type { MealSlot } from "../../types/sheet";
import {
    FOOD_LABELS,
    formatGrams,
    formatLongDate,
    formatRation,
    formatTime,
    mealForSlot,
    SLOT_LABELS,
    slotsOf,
    sortLines,
} from "../../utils/sheet";

const TYPE_STYLES = {
    dur: "bg-feuille-dur-soft text-feuille-dur",
    mou: "bg-feuille-mou-soft text-feuille-mou",
} as const;

/**
 * Mode mur : la feuille en plein écran sur une tablette, lisible à trois mètres,
 * qui se met à jour seule. Aucune navigation, les coches se font au doigt.
 */
const WallPage: React.FC = () => {
    const { user } = useAuthContext();
    const { sheet, status, offline, toggleCheck } = useSheet({ userName: user?.name ?? "Moi" });
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 20_000);
        return () => window.clearInterval(timer);
    }, []);

    // L'écran reste allumé tant que le mode mur est affiché (si l'appareil le permet).
    useEffect(() => {
        let lock: { release: () => Promise<void> } | null = null;
        const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
        const acquire = () => {
            if (document.visibilityState !== "visible") return;
            wakeLock?.request("screen").then((value) => {
                lock = value;
            }).catch(() => undefined);
        };
        acquire();
        document.addEventListener("visibilitychange", acquire);
        return () => {
            document.removeEventListener("visibilitychange", acquire);
            lock?.release().catch(() => undefined);
        };
    }, []);

    const lines = useMemo(() => sortLines((sheet?.lines ?? []).filter((line) => line.is_active), "manual"), [sheet]);
    const slots = useMemo(() => slotsOf(lines).filter((slot) => slot !== "jour"), [lines]);
    const slot: MealSlot = useMemo(() => {
        if (!sheet) return "matin";
        if (slots.includes(sheet.current_slot)) return sheet.current_slot;
        if (sheet.current_slot === "midi" && slots.includes("matin")) return "matin";
        return slots[slots.length - 1] ?? "jour";
    }, [sheet, slots]);

    // La taille du texte suit la hauteur de l'écran et le nombre de lignes : tout tient sans défiler.
    const rows = Math.max(lines.length, 4);
    const fontSize = `min(5.2vw, calc((100dvh - 10.5rem) / ${rows} * 0.42))`;

    return (
        <div className="fixed inset-0 flex flex-col bg-feuille-bg text-feuille-ink" data-testid="wall-page" data-status={status}>
            <header className="flex flex-shrink-0 items-center gap-3 px-[2vw] pt-[1.2vh]">
                <h1 className="min-w-0 flex-1 truncate text-[clamp(1.5rem,3.4vw,3rem)] font-bold leading-tight first-letter:uppercase" data-testid="wall-title">
                    {sheet ? (
                        <>
                            {SLOT_LABELS[slot] ?? "Aujourd'hui"}
                            <span className="hidden sm:inline">, {formatLongDate(sheet.date)}</span>
                        </>
                    ) : (
                        "La feuille"
                    )}
                </h1>
                <span className="flex-shrink-0 text-[clamp(1.5rem,3.4vw,3rem)] font-bold tabular-nums text-feuille-muted" data-testid="wall-clock">
                    {formatTime(now.toISOString())}
                </span>
                <button
                    type="button"
                    aria-label="Plein écran"
                    data-testid="wall-fullscreen"
                    onClick={() => document.documentElement.requestFullscreen?.().catch(() => undefined)}
                    className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border-2 border-feuille-line bg-feuille-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                >
                    <ArrowsOut size={26} aria-hidden="true" />
                </button>
                <Link
                    to="/"
                    aria-label="Quitter le mode mur"
                    data-testid="wall-exit"
                    onClick={() => document.fullscreenElement && document.exitFullscreen?.().catch(() => undefined)}
                    className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border-2 border-feuille-line bg-feuille-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                >
                    <X size={26} aria-hidden="true" />
                </Link>
            </header>

            {offline && sheet && (
                <p role="status" data-testid="wall-offline" className="mx-[2vw] mt-1 flex-shrink-0 rounded-xl border-2 border-feuille-dur bg-feuille-dur-soft px-3 py-1 text-xl font-semibold text-feuille-dur">
                    Pas de réseau : cette feuille date de {formatTime(sheet.generated_at)}.
                </p>
            )}

            {status === "loading" && <p className="p-[2vw] text-3xl" aria-busy="true">Chargement de la feuille…</p>}
            {status === "error" && (
                <p role="alert" data-testid="wall-error" className="m-[2vw] rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-6 text-3xl font-bold">
                    La feuille n&apos;a pas pu être chargée. Nouvel essai dans quelques secondes.
                </p>
            )}
            {status === "ready" && lines.length === 0 && (
                <p className="p-[2vw] text-3xl" data-testid="wall-empty">La feuille est vide. Ajoutez des lignes depuis « La feuille ».</p>
            )}

            {status === "ready" && sheet && lines.length > 0 && (
                <>
                    <ul className="flex min-h-0 flex-1 flex-col justify-evenly gap-[0.6vh] px-[2vw] py-[1vh]" style={{ fontSize }} data-testid="wall-lines">
                        {lines.map((line) => {
                            const meal = mealForSlot(line, slot);
                            return (
                                <li key={line.id} data-testid={`wall-line-${line.id}`} data-label={line.label} className="flex min-h-0 flex-1 items-center gap-[1.5vw] rounded-[0.5em] border-2 border-feuille-line bg-feuille-surface px-[0.6em]">
                                    <span className="min-w-0 flex-1 truncate font-bold leading-none">{line.label}</span>
                                    {meal?.check && (
                                        <span className="hidden flex-shrink-0 text-[0.5em] font-semibold text-feuille-sauge md:inline" data-testid="wall-done">
                                            {meal.check.by}, {formatTime(meal.check.at)}
                                        </span>
                                    )}
                                    <span className={`flex-shrink-0 rounded-[0.25em] px-[0.35em] text-[0.7em] font-bold ${TYPE_STYLES[line.food_type]}`}>
                                        {FOOD_LABELS[line.food_type].short}
                                    </span>
                                    <span className="flex-shrink-0 whitespace-nowrap font-bold tabular-nums leading-none" data-testid="wall-ration">
                                        {formatRation(line)}
                                    </span>
                                    {meal ? (
                                        <button
                                            type="button"
                                            onClick={() => toggleCheck(line.id, meal.meal)}
                                            aria-pressed={!!meal.check}
                                            data-testid="wall-check"
                                            aria-label={`${line.label} : ${meal.check ? `donné par ${meal.check.by}, annuler` : "marquer comme donné"}`}
                                            className={`flex aspect-square h-[1.5em] min-h-[48px] flex-shrink-0 items-center justify-center rounded-full border-[0.1em] border-feuille-sauge focus:outline-none focus-visible:ring-4 focus-visible:ring-feuille-sauge ${
                                                meal.check ? "bg-feuille-sauge text-white" : "bg-white text-transparent"
                                            }`}
                                        >
                                            <Check weight="bold" className="h-[60%] w-[60%]" aria-hidden="true" />
                                        </button>
                                    ) : (
                                        <span className="aspect-square h-[1.5em] min-h-[48px] flex-shrink-0" aria-hidden="true" />
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                    <footer className="flex flex-shrink-0 items-center justify-end gap-[2vw] px-[2vw] pb-[2.2vh] pt-[0.4vh] text-[clamp(1.25rem,3vw,2.75rem)] font-bold leading-snug" data-testid="wall-totals">
                        <span className="mr-auto text-feuille-muted">Total<span className="hidden sm:inline"> par jour</span></span>
                        <span className="rounded-xl bg-feuille-dur-soft px-[0.5em] text-feuille-dur">dur {formatGrams(sheet.totals.dur)}</span>
                        <span className="rounded-xl bg-feuille-mou-soft px-[0.5em] text-feuille-mou">mou {formatGrams(sheet.totals.mou)}</span>
                    </footer>
                </>
            )}
        </div>
    );
};

export default WallPage;
