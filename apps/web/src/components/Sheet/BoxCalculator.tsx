import React, { useEffect, useMemo, useRef, useState } from "react";
import { PencilSimple } from "@phosphor-icons/react";
import type { MealSlot } from "@gastonapp/shared/types/sheet";
import {
    describeContainers,
    firstSelection,
    type FoodNeed,
    type OpeningRequest,
    type OpeningRow,
    toggleSlot,
} from "@gastonapp/shared/utils/boxes";
import { foodTone, formatGrams, gramsToText, parseGrams } from "@gastonapp/shared/utils/sheet";
import { useFoods } from "../../hooks/useFoods";
import { comfortService } from "../../services/ComfortService";
import { apiErrorMessage } from "../../services/SheetService";
import BottomSheet from "./BottomSheet";
import PackagesField, { draftOf, packagesOf, type PackagesDraft } from "./PackagesField";
import SlotPicker from "./SlotPicker";
import { TONE_STYLES } from "./TotalsBar";

interface BoxCalculatorProps {
    slots: MealSlot[];
    initialSlot: MealSlot;
    onClose: () => void;
}

const DEBOUNCE_MS = 150;

const amount = (need: FoodNeed): string =>
    need.unit === "g" ? formatGrams(need.quantity) : `${need.quantity}\u00a0${need.unit}`;

const BoxCalculator: React.FC<BoxCalculatorProps> = ({ slots, initialSlot, onClose }) => {
    const { setPackages } = useFoods();
    const [selected, setSelected] = useState<MealSlot[]>(() => firstSelection(initialSlot));
    const [opened, setOpened] = useState<Record<string, string>>({});
    const [typed, setTyped] = useState<Set<string>>(new Set());
    const [drafts, setDrafts] = useState<Record<string, PackagesDraft>>({});
    const [served, setServed] = useState<OpeningRow[] | null>(null);
    const [planError, setPlanError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const asked = useRef(0);

    const request = useMemo<OpeningRequest>(() => {
        const packages = Object.entries(drafts)
            .map(([key, draft]) => ({ key, packages: packagesOf(draft) }))
            .filter((item) => item.packages !== null)
            .map(({ key, packages }) => ({ key, ...packages! }));
        return {
            slots: selected,
            opened: Object.entries(opened).map(([key, text]) => ({ key, quantity: parseGrams(text) ?? 0 })),
            packages,
        };
    }, [selected, opened, drafts]);

    useEffect(() => {
        const ticket = asked.current + 1;
        asked.current = ticket;
        const timer = window.setTimeout(() => {
            comfortService
                .openingPlan(request)
                .then((rows) => {
                    if (asked.current !== ticket) return;
                    setServed(rows);
                    setPlanError(null);
                    setOpened((current) => {
                        const known: Record<string, string> = {};
                        rows.forEach((row) => {
                            if (row.opened && !(row.key in current)) known[row.key] = gramsToText(row.opened);
                        });
                        return Object.keys(known).length > 0 ? { ...known, ...current } : current;
                    });
                })
                .catch((problem) => {
                    if (asked.current !== ticket) return;
                    setPlanError(apiErrorMessage(problem, "Impossible de calculer pour l'instant. Réessayez quand le réseau revient."));
                });
        }, DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [request]);

    const several = selected.length > 1;
    const meal = several ? "ces repas" : "ce repas";

    const rows = (served ?? []).map((need) => {
        const draft = drafts[need.key];
        return { need, draft, packages: need.packages, plan: need.plan };
    });

    const typeOpened = (key: string, text: string) => {
        setOpened((current) => ({ ...current, [key]: text }));
        setTyped((current) => new Set(current).add(key));
    };

    const save = async () => {
        if (saving) return;
        setSaving(true);
        setError(null);
        try {
            await Promise.all(
                rows
                    .filter((row) => row.draft && row.need.food_id && packagesOf(row.draft))
                    .map((row) => setPackages(row.need.food_id as number, packagesOf(row.draft!))),
            );
            const leftovers = rows
                .filter((row) => row.plan && (row.packages || typed.has(row.need.key)))
                .map((row) => ({ food_type: row.need.food_type, quantity: row.plan!.leftover }));
            if (leftovers.length > 0) await comfortService.setOpened(leftovers);
            onClose();
        } catch (problem) {
            setError(apiErrorMessage(problem, "Impossible d'enregistrer pour l'instant. Réessayez quand le réseau revient."));
            setSaving(false);
        }
    };

    return (
        <BottomSheet title={`Quoi sortir pour ${meal} ?`} onClose={onClose} testId="box-calculator">
            <div className="space-y-3 pb-1 pt-2">
                <SlotPicker
                    slots={slots}
                    selected={selected}
                    onToggle={(slot) => setSelected((current) => toggleSlot(current, slot, slots))}
                    onAll={() => setSelected((current) => (slots.length > 0 ? slots : current))}
                />

                {served === null && !planError && (
                    <p className="text-base text-feuille-muted" data-testid="box-loading" aria-busy="true">
                        Calcul en cours…
                    </p>
                )}

                {planError && (
                    <p role="alert" className="text-base font-semibold text-feuille-danger" data-testid="box-plan-error">
                        {planError}
                    </p>
                )}

                {served !== null && rows.length === 0 && (
                    <p className="text-base text-feuille-muted" data-testid="box-empty">
                        Rien à servir pour {meal}.
                    </p>
                )}

                {rows.map(({ need, draft, packages, plan }) => {
                    const tone = foodTone(need.food_key);
                    const canPack = !!need.food_id;
                    return (
                        <section
                            key={need.key}
                            data-testid={`box-food-${need.key}`}
                            className="rounded-2xl border-2 border-feuille-line bg-white p-3"
                        >
                            <div className="flex items-baseline justify-between gap-2">
                                <h3 className={`rounded-lg px-2 py-0.5 text-lg font-bold ${TONE_STYLES[tone]}`}>
                                    {need.food_type}
                                    {tone !== "autre" && <span className="font-semibold"> ({tone})</span>}
                                </h3>
                                <span className="whitespace-nowrap text-base font-semibold tabular-nums text-feuille-muted">
                                    besoin <span data-testid={`box-need-${need.key}`} className="text-lg font-bold text-feuille-ink">{amount(need)}</span>
                                </span>
                            </div>

                            {!plan && (
                                <p className="mt-2 text-base text-feuille-muted" data-testid={`box-no-calc-${need.key}`}>
                                    Compté en {need.unit} : pas de calcul de boîtes, à servir tel quel.
                                </p>
                            )}

                            {plan && (
                                <>
                                    <label className="mt-2 flex items-center justify-between gap-2 text-base font-semibold">
                                        Il reste ouvert
                                        <span className="flex items-center gap-2">
                                            <input
                                                className="block min-h-[48px] w-28 rounded-xl border-2 border-feuille-line bg-white px-3 text-right text-lg tabular-nums text-feuille-ink focus:border-feuille-sauge focus:outline-none"
                                                inputMode="decimal"
                                                autoComplete="off"
                                                placeholder="0"
                                                value={opened[need.key] ?? ""}
                                                onChange={(event) => typeOpened(need.key, event.target.value)}
                                                data-testid={`box-opened-${need.key}`}
                                            />
                                            g
                                        </span>
                                    </label>

                                    <div className="mt-2 border-t-2 border-feuille-line pt-2" data-testid={`box-result-${need.key}`} aria-live="polite">
                                        {plan.missing === 0 ? (
                                            <p className="text-lg font-bold text-feuille-sauge">Rien à ouvrir</p>
                                        ) : packages ? (
                                            <p className="text-lg font-bold">
                                                Sortir {describeContainers(plan, packages.label)}
                                            </p>
                                        ) : (
                                            <p className="text-lg font-bold">{formatGrams(plan.missing)} à prendre</p>
                                        )}
                                        {(packages || plan.missing === 0) && (
                                            <p className="text-base font-semibold text-feuille-muted" data-testid={`box-leftover-${need.key}`}>
                                                Restera {formatGrams(plan.leftover)} après {several ? "ces repas" : "le repas"}
                                            </p>
                                        )}
                                    </div>

                                    {canPack && !draft && (
                                        <button
                                            type="button"
                                            data-testid={`box-pack-${need.key}`}
                                            onClick={() => setDrafts((current) => ({ ...current, [need.key]: draftOf(need.packages) }))}
                                            className="mt-1 flex min-h-[44px] items-center gap-1.5 rounded-full px-1 text-base font-semibold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                        >
                                            <PencilSimple size={18} aria-hidden="true" />
                                            {packages ? "Changer le conditionnement" : "Indiquer la taille d'une boîte ou d'un boudin"}
                                        </button>
                                    )}
                                    {canPack && draft && (
                                        <div className="mt-2 rounded-xl bg-feuille-bg p-2">
                                            <PackagesField
                                                value={draft}
                                                onChange={(next) => setDrafts((current) => ({ ...current, [need.key]: next }))}
                                                testId={`box-packages-${need.key}`}
                                            />
                                        </div>
                                    )}
                                </>
                            )}
                        </section>
                    );
                })}

                {error && (
                    <p role="alert" className="text-base font-semibold text-feuille-danger" data-testid="box-error">
                        {error}
                    </p>
                )}

                {rows.length > 0 && (
                    <button
                        type="button"
                        onClick={save}
                        disabled={saving}
                        data-testid="box-save"
                        className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-feuille-sauge px-4 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-60"
                    >
                        Garder les restes et fermer
                    </button>
                )}
            </div>
        </BottomSheet>
    );
};

export default BoxCalculator;
