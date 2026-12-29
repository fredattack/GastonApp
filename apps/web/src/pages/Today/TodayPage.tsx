import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowClockwise, Monitor, WarningCircle } from "@phosphor-icons/react";
import type { Container, MealSlot, Sheet } from "@gastonapp/shared/types/sheet";
import { describeContainers, formatSize, type OpeningRow } from "@gastonapp/shared/utils/boxes";
import {
    foodTone,
    formatGrams,
    formatShortDate,
    formatTime,
    slotProgressOf,
    yesterdayOf,
} from "@gastonapp/shared/utils/sheet";
import {
    careProgress,
    currentSlotOf,
    dayProgress,
    nextSlotOf,
    takeOutFor,
    uncheckedLines,
    weekAhead,
} from "@gastonapp/shared/utils/today";
import { missedCare, unfinishedMeals } from "@gastonapp/shared/utils/health";
import { useHealthToday } from "../../hooks/useHealthToday";
import {
    comfortService,
    type StockEstimate,
} from "../../services/ComfortService";
import { sheetService } from "../../services/SheetService";
import { TONE_STYLES } from "../../components/Sheet/TotalsBar";
import { MissedCareAlert } from "../../components/Care/TodayCare";
import UnfinishedMeals from "../../components/Care/UnfinishedMeals";

const OF_SLOT: Record<MealSlot, string> = {
    morning: "du matin",
    noon: "de midi",
    evening: "du soir",
};
const FOR_SLOT: Record<MealSlot, string> = {
    morning: "le matin",
    noon: "midi",
    evening: "le soir",
};

const card =
    "block rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2.5 text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge";
const heading =
    "mb-1.5 mt-4 px-1 text-sm font-bold uppercase tracking-wide text-feuille-muted";

const plural = (count: number, word: string): string =>
    `${count} ${word}${count > 1 ? "s" : ""}`;

const namesPreview = (labels: string[], shown = 3): string =>
    labels.length <= shown
        ? labels.join(", ")
        : `${labels.slice(0, shown).join(", ")}…`;

const settled = <T,>(result: PromiseSettledResult<T>, fallback: T): T =>
    result.status === "fulfilled" ? result.value : fallback;

interface Extras {
    date: string;
    yesterday: Sheet | null;
    stock: StockEstimate[];
    opening: OpeningRow[];
}

const Counter: React.FC<{
    value: string;
    label: string;
    to: string;
    testId: string;
    done?: boolean;
}> = ({ value, label, to, testId, done }) => (
    <Link
        to={to}
        data-testid={testId}
        className={`flex min-h-[88px] flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
            done
                ? "border-feuille-sauge bg-feuille-sauge-soft"
                : "border-feuille-line bg-feuille-surface"
        }`}
    >
        <span
            className="text-2xl font-bold tabular-nums"
            data-testid={`${testId}-value`}
        >
            {value}
        </span>
        <span className="text-base leading-tight text-feuille-ink">
            {label}
        </span>
    </Link>
);

const TodayPage: React.FC = () => {
    const today = useHealthToday();
    const { reload } = today;
    const [extras, setExtras] = useState<Extras | null>(null);

    useEffect(() => {
        if (!today.sheet) return undefined;
        const { date } = today.sheet;
        const next = nextSlotOf(today.sheet);
        let alive = true;
        Promise.allSettled([
            sheetService.getSheet(yesterdayOf(date)),
            comfortService.stock(),
            next ? comfortService.openingPlan({ slots: [next.slot] }) : Promise.resolve([]),
        ]).then(([yesterday, stock, opening]) => {
            if (!alive) return;
            setExtras({
                date,
                yesterday: settled<Sheet | null>(yesterday, null),
                stock: settled(stock, []),
                opening: settled<OpeningRow[]>(opening, []),
            });
        });
        return () => {
            alive = false;
        };
    }, [today.sheet]);

    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === "visible") reload();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () =>
            document.removeEventListener("visibilitychange", onVisible);
    }, [reload]);

    const data = useMemo(
        () =>
            today.sheet && extras
                ? {
                      sheet: today.sheet,
                      yesterday: extras.yesterday,
                      stock: extras.stock,
                      opening: extras.opening,
                      treatments: today.treatments,
                      appointments: today.health.appointments,
                  }
                : null,
        [today.sheet, today.treatments, today.health, extras],
    );
    let status: "loading" | "ready" | "error" = "loading";
    if (today.status === "error" && !today.sheet) status = "error";
    else if (data) status = "ready";

    const view = useMemo(() => {
        if (!data) return null;
        const { sheet } = data;
        const slot = currentSlotOf(sheet);
        const next = nextSlotOf(sheet);
        return {
            slot,
            next,
            meals: slotProgressOf(sheet.lines, slot),
            care: careProgress(sheet.care?.[slot] ?? []),
            nextMeals:
                next && !next.tomorrow
                    ? slotProgressOf(sheet.lines, next.slot)
                    : null,
            unchecked: uncheckedLines(sheet.lines, slot),
            notTaken: missedCare(sheet),
            unfinished: unfinishedMeals(sheet),
            takeOut: next
                ? takeOutFor(data.opening, data.stock)
                : [],
            week: weekAhead(
                sheet.date,
                data.appointments
                    .filter((appointment) => !appointment.is_overdue)
                    .map((appointment) => ({
                        id: appointment.id ?? appointment.title,
                        title: appointment.title,
                        type: appointment.type,
                        start_date: appointment.start_date,
                        is_done: false,
                    })),
                data.treatments,
            ),
            overdue: data.appointments.filter(
                (appointment) => appointment.is_overdue,
            ),
            yesterday: data.yesterday ? dayProgress(data.yesterday) : null,
            hasMeals: sheet.lines.some((line) => line.is_active),
        };
    }, [data]);

    let body: React.ReactNode;
    if (status === "loading") {
        body = (
            <div
                data-testid="today-loading"
                aria-busy="true"
                className="space-y-2 px-3 pt-2"
            >
                <p className="sr-only">Chargement de la journée…</p>
                {[0, 1, 2].map((index) => (
                    <div
                        key={index}
                        className="h-[88px] animate-pulse rounded-2xl border border-feuille-line bg-feuille-surface"
                    />
                ))}
            </div>
        );
    } else if (status === "error" || !data || !view) {
        body = (
            <div
                role="alert"
                data-testid="today-error"
                className="m-3 rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-5 text-center"
            >
                <WarningCircle
                    size={44}
                    className="mx-auto text-feuille-danger"
                    aria-hidden="true"
                />
                <h2 className="mt-2 text-xl font-bold">
                    La journée n'a pas pu être chargée
                </h2>
                <button
                    type="button"
                    onClick={() => reload()}
                    data-testid="today-retry"
                    className="mt-4 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-feuille-sauge px-6 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    <ArrowClockwise
                        size={22}
                        weight="bold"
                        aria-hidden="true"
                    />
                    Réessayer
                </button>
            </div>
        );
    } else if (!view.hasMeals) {
        body = (
            <div
                data-testid="today-empty"
                className="m-3 rounded-2xl border-2 border-dashed border-feuille-line bg-feuille-surface p-6 text-center"
            >
                <h2 className="text-xl font-bold">
                    Rien de prévu pour l'instant
                </h2>
                <p className="mt-1 text-lg text-feuille-muted">
                    Ajoutez les menus de vos animaux sur la feuille des repas :
                    la journée s'affichera ici.
                </p>
                <Link
                    to="/repas"
                    data-testid="today-to-sheet"
                    className="mt-4 inline-flex min-h-[52px] items-center rounded-full bg-feuille-sauge px-6 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    Ouvrir les repas
                </Link>
            </div>
        );
    } else {
        const { slot, next } = view;
        const todo =
            view.unchecked.length > 0 ||
            view.notTaken.length > 0 ||
            view.unfinished.length > 0 ||
            view.overdue.length > 0;
        body = (
            <div className="px-3 pb-6 pt-2" data-testid="today-body">
                <div
                    className="grid grid-cols-3 gap-2"
                    data-testid="today-counters"
                >
                    <Counter
                        testId="today-meals-current"
                        to="/repas"
                        value={`${view.meals.done}/${view.meals.total}`}
                        label={`repas ${OF_SLOT[slot]}`}
                        done={
                            view.meals.total > 0 &&
                            view.meals.done === view.meals.total
                        }
                    />
                    {view.care.total > 0 ? (
                        <Counter
                            testId="today-care-current"
                            to="/sante"
                            value={`${view.care.done}/${view.care.total}`}
                            label={`soins ${OF_SLOT[slot]}`}
                            done={view.care.done === view.care.total}
                        />
                    ) : (
                        <Counter
                            testId="today-care-current"
                            to="/sante"
                            value="0"
                            label={`soin ${OF_SLOT[slot]}`}
                        />
                    )}
                    {next && view.nextMeals ? (
                        <Counter
                            testId="today-meals-next"
                            to="/repas"
                            value={`${view.nextMeals.done}/${view.nextMeals.total}`}
                            label={`repas ${OF_SLOT[next.slot]}`}
                        />
                    ) : (
                        <Counter
                            testId="today-meals-next"
                            to="/historique"
                            value="✓"
                            label="dernier repas du jour"
                        />
                    )}
                </div>

                <div className="flex flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-4">
                    <div className="contents lg:block">
                        <section
                            data-testid="today-todo"
                            className="order-1 lg:order-none"
                        >
                            <h2 className={heading}>À faire maintenant</h2>
                            {!todo && (
                                <p
                                    className={`${card} text-feuille-sauge`}
                                    data-testid="today-nothing"
                                >
                                    Tout est à jour pour {FOR_SLOT[slot]}.
                                </p>
                            )}
                            <div className="space-y-2">
                                {view.unchecked.length > 0 && (
                                    <Link
                                        to="/repas"
                                        data-testid="today-unchecked"
                                        className="block rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft px-3 py-2.5 font-bold text-feuille-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger"
                                    >
                                        {view.unchecked.length === 1
                                            ? `1 repas ${OF_SLOT[slot]} pas encore coché`
                                            : `${view.unchecked.length} repas ${OF_SLOT[slot]} pas encore cochés`}
                                        {" · "}
                                        {namesPreview(
                                            view.unchecked.map(
                                                (line) => line.label,
                                            ),
                                        )}
                                    </Link>
                                )}
                                {view.overdue.map((appointment) => (
                                    <Link
                                        key={`${appointment.id ?? appointment.title}-${appointment.start_date}`}
                                        to="/sante"
                                        data-testid="today-overdue"
                                        className="block rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft px-3 py-2.5 font-bold text-feuille-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger"
                                    >
                                        En retard depuis le{" "}
                                        {formatShortDate(
                                            appointment.start_date,
                                        )}{" "}
                                        · {appointment.title}
                                    </Link>
                                ))}
                                {view.notTaken.length > 0 && (
                                    <Link
                                        to="/sante"
                                        data-testid="today-not-taken"
                                        className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger"
                                    >
                                        <MissedCareAlert sheet={data.sheet} />
                                    </Link>
                                )}
                                {view.unfinished.length > 0 && (
                                    <Link
                                        to="/sante"
                                        data-testid="today-unfinished"
                                        className="block rounded-2xl text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                    >
                                        <UnfinishedMeals sheet={data.sheet} />
                                    </Link>
                                )}
                            </div>
                        </section>

                        {view.yesterday && view.yesterday.meals.total > 0 && (
                            <section
                                data-testid="today-yesterday"
                                className="order-4 lg:order-none"
                            >
                                <h2 className={heading}>Hier</h2>
                                <Link to="/historique" className={card}>
                                    {view.yesterday.meals.done ===
                                    view.yesterday.meals.total
                                        ? "Tous les repas donnés"
                                        : "Repas donnés"}{" "}
                                    <span
                                        className="rounded-lg bg-feuille-sauge-soft px-1.5 py-0.5 font-bold tabular-nums text-feuille-sauge"
                                        data-testid="today-yesterday-meals"
                                    >
                                        {view.yesterday.meals.done}/
                                        {view.yesterday.meals.total}
                                    </span>
                                    {view.yesterday.care.total > 0 && (
                                        <>
                                            {" · soins "}
                                            <span
                                                className="rounded-lg bg-feuille-sauge-soft px-1.5 py-0.5 font-bold tabular-nums text-feuille-sauge"
                                                data-testid="today-yesterday-care"
                                            >
                                                {view.yesterday.care.done}/
                                                {view.yesterday.care.total}
                                            </span>
                                        </>
                                    )}
                                </Link>
                            </section>
                        )}
                    </div>
                    <div className="contents lg:block">
                        {next && view.takeOut.length > 0 && (
                            <section
                                data-testid="today-takeout"
                                className="order-2 lg:order-none"
                            >
                                <h2 className={heading}>
                                    Quoi sortir pour{" "}
                                    {next.tomorrow
                                        ? `demain ${FOR_SLOT[next.slot].replace(/^le /, "")}`
                                        : FOR_SLOT[next.slot]}
                                </h2>
                                <div className="space-y-2">
                                    {view.takeOut.map(
                                        ({
                                            need,
                                            plan,
                                            container,
                                            daysLeft,
                                        }) => (
                                            <Link
                                                key={need.key}
                                                to={`/feuille?calculer=${next.slot}`}
                                                data-testid={`today-takeout-${need.key}`}
                                                className={card}
                                            >
                                                <span
                                                    className={`mr-1.5 rounded-lg px-1.5 py-0.5 text-base font-bold ${TONE_STYLES[foodTone(need.food_key)]}`}
                                                >
                                                    {need.food_type.toLowerCase()}
                                                </span>
                                                <span
                                                    className="font-bold"
                                                    data-testid="today-takeout-what"
                                                >
                                                    {plan && container
                                                        ? plan.count > 0
                                                            ? `Sortir ${describeContainers(plan, container as Container)}`
                                                            : `Ce qui est ouvert suffit (${formatSize(need.quantity)})`
                                                        : `${need.unit === "g" ? formatGrams(need.quantity) : `${need.quantity}\u00a0${need.unit}`} à prendre`}
                                                </span>
                                                {(plan && container) ||
                                                daysLeft !== null ? (
                                                    <span className="block text-feuille-muted">
                                                        {plan &&
                                                            container &&
                                                            `restera ${formatGrams(plan.leftover)}`}
                                                        {plan &&
                                                            container &&
                                                            daysLeft !== null &&
                                                            " · "}
                                                        {daysLeft !== null &&
                                                            `réserve : ${plural(daysLeft, "jour")}`}
                                                    </span>
                                                ) : null}
                                            </Link>
                                        ),
                                    )}
                                </div>
                            </section>
                        )}

                        {view.week.length > 0 && (
                            <section
                                data-testid="today-week"
                                className="order-3 lg:order-none"
                            >
                                <h2 className={heading}>Cette semaine</h2>
                                <div className="space-y-2">
                                    {view.week.map((item) => (
                                        <Link
                                            key={item.key}
                                            to={item.to}
                                            data-testid={`today-week-${item.kind}`}
                                            className={card}
                                        >
                                            <span className="font-bold">
                                                {formatShortDate(item.date)}
                                            </span>{" "}
                                            {item.title}
                                        </Link>
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div
            className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col"
            data-testid="today-page"
            data-status={status}
        >
            <header className="flex flex-shrink-0 items-center gap-2 px-3 pb-1 pt-3">
                <div className="min-w-0 flex-1">
                    <h1 className="truncate text-2xl font-bold leading-tight">
                        Aujourd'hui
                    </h1>
                    <p
                        className="truncate text-base leading-tight text-feuille-muted"
                        data-testid="today-date"
                    >
                        {data && view
                            ? `${formatShortDate(data.sheet.date)} · ${FOR_SLOT[view.slot].replace(/^le /, "")}`
                            : " "}
                    </p>
                </div>
                <Link
                    to="/mur"
                    data-testid="today-wall"
                    className="flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border-2 border-feuille-line bg-feuille-surface px-3 text-base font-semibold text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                >
                    <Monitor size={22} aria-hidden="true" />
                    Mode mur
                </Link>
            </header>
            <main className="min-h-0 flex-1 overflow-y-auto">{body}</main>
        </div>
    );
};

export default TodayPage;
