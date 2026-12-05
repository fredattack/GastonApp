import React, { useEffect, useMemo, useState } from "react";
import { PencilSimple } from "@phosphor-icons/react";
import { useFoods } from "../../hooks/useFoods";
import { comfortService } from "../../services/ComfortService";
import { apiErrorMessage } from "../../services/SheetService";
import type { Food, MealSlot, SheetLine } from "../../types/sheet";
import {
    describeContainers,
    type FoodNeed,
    type NeedScope,
    needsFor,
    planOpening,
} from "../../utils/boxes";
import { foodTone, formatGrams, gramsToText, parseGrams, SLOT_LABELS } from "../../utils/sheet";
import BottomSheet from "./BottomSheet";
import PackagesField, { draftOf, packagesOf, type PackagesDraft } from "./PackagesField";
import Segmented from "./Segmented";
import { TONE_STYLES } from "./TotalsBar";

interface BoxCalculatorProps {
    lines: SheetLine[];
    slots: MealSlot[];
    initialSlot: MealSlot;
    onClose: () => void;
}

const SCOPE_LABELS: Record<NeedScope, string> = { ...SLOT_LABELS, day: "Journée" } as Record<NeedScope, string>;

const amount = (need: FoodNeed): string =>
    need.unit === "g" ? formatGrams(need.quantity) : `${need.quantity}\u00a0${need.unit}`;

const BoxCalculator: React.FC<BoxCalculatorProps> = ({ lines, slots, initialSlot, onClose }) => {
    const { foods, setPackages } = useFoods();
    const [scope, setScope] = useState<NeedScope>(initialSlot);
    const [opened, setOpened] = useState<Record<string, string>>({});
    const [typed, setTyped] = useState<Set<string>>(new Set());
    const [drafts, setDrafts] = useState<Record<string, PackagesDraft>>({});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        comfortService
            .stock()
            .then((stock) => {
                if (!alive) return;
                const known: Record<string, string> = {};
                stock.forEach((item) => {
                    if (item.opened) known[item.key] = gramsToText(item.opened.quantity);
                });
                setOpened((current) => ({ ...known, ...current }));
            })
            .catch(() => undefined);
        return () => {
            alive = false;
        };
    }, []);

    const needs = useMemo(() => needsFor(lines, scope), [lines, scope]);
    const foodOf = (need: FoodNeed): Food | undefined =>
        foods.find((food) => food.key === need.food_key);

    const rows = needs.map((need) => {
        const food = foodOf(need);
        const draft = drafts[need.key];
        const packages = draft ? packagesOf(draft) : (food?.packages ?? null);
        const openedGrams = parseGrams(opened[need.key] ?? "") ?? 0;
        const plan = need.unit === "g" ? planOpening(need.quantity, openedGrams, packages?.sizes ?? []) : null;
        return { need, food, draft, packages, plan };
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
                    .filter((row) => row.draft && row.food?.id && row.packages)
                    .map((row) => setPackages(row.food!.id as number, row.packages)),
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

    const scopes: NeedScope[] = [...slots, "day"];

    return (
        <BottomSheet title="Quoi sortir pour ce repas ?" onClose={onClose} testId="box-calculator">
            <div className="space-y-3 pb-1 pt-2">
                <Segmented<NeedScope>
                    label="Pour quel repas"
                    testId="box-scope"
                    value={scope}
                    onChange={setScope}
                    options={scopes.map((value) => ({
                        value,
                        label: SCOPE_LABELS[value] ?? value,
                        testId: `box-scope-${value}`,
                    }))}
                />

                {rows.length === 0 && (
                    <p className="text-base text-feuille-muted" data-testid="box-empty">
                        Rien à servir pour ce repas.
                    </p>
                )}

                {rows.map(({ need, food, draft, packages, plan }) => {
                    const tone = foodTone(need.food_key);
                    const canPack = !!food?.id;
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
                                                Restera {formatGrams(plan.leftover)} après le repas
                                            </p>
                                        )}
                                    </div>

                                    {canPack && !draft && (
                                        <button
                                            type="button"
                                            data-testid={`box-pack-${need.key}`}
                                            onClick={() => setDrafts((current) => ({ ...current, [need.key]: draftOf(food?.packages) }))}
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
