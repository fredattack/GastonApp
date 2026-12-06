import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ArrowClockwise,
    ArrowsDownUp,
    CalendarBlank,
    BellRinging,
    Eye,
    EyeSlash,
    FirstAidKit,
    Checks,
    CloudSlash,
    GearSix,
    HourglassMedium,
    Microphone,
    Plus,
    WarningCircle,
} from "@phosphor-icons/react";
import { useAuthContext } from "../../contexts/AuthContext";
import { useFoods } from "../../hooks/useFoods";
import { useSheet } from "../../hooks/useSheet";
import { sheetService } from "../../services/SheetService";
import type { MealSlot, SheetLine, SheetMeal, SheetPet } from "../../types/sheet";
import {
    DEFAULT_SETTINGS,
    defaultSlotOf,
    dueReminder,
    formatDay,
    formatGrams,
    formatLongDate,
    formatShortDate,
    formatRation,
    formatTime,
    groupLines,
    rowKeys,
    SLOT_LABELS,
    slotProgressOf,
    slotsOf,
    sortLines,
    yesterdayOf,
} from "../../utils/sheet";
import BoxCalculator from "../../components/Sheet/BoxCalculator";
import DeleteMenuSheet from "../../components/Sheet/DeleteMenuSheet";
import LeftoverReminders from "../../components/Sheet/LeftoverReminders";
import LineEditor from "../../components/Sheet/LineEditor";
import LineMenu, { type LineAction } from "../../components/Sheet/LineMenu";
import MealEndForm, { type MealEndPet } from "../../components/Sheet/MealEndForm";
import PetOrderSheet from "../../components/Sheet/PetOrderSheet";
import NoticeBar from "../../components/Sheet/NoticeBar";
import QuantityPad from "../../components/Sheet/QuantityPad";
import SettingsSheet from "../../components/Sheet/SettingsSheet";
import SheetRow from "../../components/Sheet/SheetRow";
import type { LineLeftoverState } from "../../components/Sheet/LineLeftover";
import TotalsBar from "../../components/Sheet/TotalsBar";
import VoiceSheet from "../../components/Sheet/VoiceSheet";
import SheetCare from "../../components/Care/SheetCare";
import TreatmentEditor from "../../components/Care/TreatmentEditor";

const TEXT_SIZES = { normal: 16, large: 18.5, xlarge: 21 } as const;

const headerButton =
    "flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border-2 border-feuille-line bg-feuille-surface px-2.5 text-base font-semibold text-feuille-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge";

type Dialog =
    | { kind: "quantity"; lineId: string }
    | { kind: "edit"; lineId: string }
    | { kind: "create" }
    | { kind: "duplicate"; lineId: string }
    | { kind: "delete"; lineId: string }
    | { kind: "order" }
    | { kind: "settings" }
    | { kind: "voice" }
    | { kind: "meal-end" }
    | { kind: "boxes" }
    | { kind: "treatment"; treatmentId?: number }
    | null;

/**
 * La feuille de nourrissage : qui mange quoi, combien, et est-ce déjà fait.
 * C'est une vue des menus du foyer, créés à la voix ou ici même.
 */
const SheetPage: React.FC = () => {
    const { user } = useAuthContext();
    const [viewDate, setViewDate] = useState<string | undefined>(undefined);
    const controller = useSheet({ userName: user?.name ?? "Moi", date: viewDate });
    const {
        sheet,
        status,
        offline,
        shownSince,
        pending,
        pendingCount,
        notice,
        dismissNotice,
        reload,
    } = controller;

    const [dialog, setDialog] = useState<Dialog>(null);
    const [chosenSlot, setChosenSlot] = useState<MealSlot | null>(null);
    const closeDialog = useCallback(() => setDialog(null), []);

    const settings = sheet?.settings ?? DEFAULT_SETTINGS;
    useFoods();
    const lines = useMemo(() => sheet?.lines ?? [], [sheet]);
    const petsById = useMemo(
        () => new Map((sheet?.pets ?? []).map((pet) => [pet.id, pet])),
        [sheet],
    );
    const slots = useMemo(() => slotsOf(lines), [lines]);
    const groups = useMemo(() => groupLines(lines, settings), [lines, settings]);
    const suspended = useMemo(
        () => sortLines(lines.filter((line) => !line.is_active), "manual"),
        [lines],
    );
    const suspendedKeys = useMemo(() => rowKeys(suspended), [suspended]);
    const ordered = useMemo(() => sortLines(lines, "manual"), [lines]);

    const readOnly = !!sheet && !sheet.is_today;
    const defaultSlot: MealSlot = useMemo(
        () => defaultSlotOf(sheet?.current_slot, slots),
        [sheet, slots],
    );
    const activeSlot = chosenSlot && slots.includes(chosenSlot) ? chosenSlot : defaultSlot;
    const byMeal = settings.group_by === "meal";

    const askedBoxes = useRef(new URLSearchParams(window.location.search).get("calculer"));
    useEffect(() => {
        const asked = askedBoxes.current as MealSlot | null;
        if (!asked || status !== "ready" || !sheet) return;
        askedBoxes.current = null;
        window.history.replaceState(window.history.state, "", window.location.pathname);
        if (!slots.includes(asked)) return;
        setChosenSlot(asked);
        setDialog({ kind: "boxes" });
    }, [status, sheet, slots]);

    const slotProgress = useMemo(() => slotProgressOf(lines, activeSlot), [lines, activeSlot]);

    const slotPets: MealEndPet[] = useMemo(
        () =>
            sortLines(lines.filter((line) => line.is_active), "manual").flatMap((line) =>
                (line.meals.find((meal) => meal.slot === activeSlot)?.pets ?? []).map((pet) => ({
                    pet_id: pet.pet_id,
                    schedule_id: pet.schedule_id,
                    name: pet.name,
                    unfinished: pet.unfinished,
                })),
            ).filter((pet, index, all) => all.findIndex((other) => other.pet_id === pet.pet_id) === index),
        [lines, activeSlot],
    );

    const dialogLine =
        dialog && "lineId" in dialog
            ? lines.find((line) => line.id === dialog.lineId)
            : undefined;

    const onToggle = useCallback(
        (line: SheetLine, meal: SheetMeal) => controller.toggleCheck(line.id, meal.slot),
        [controller],
    );
    const onQuantity = useCallback(
        (line: SheetLine) => setDialog({ kind: "quantity", lineId: line.id }),
        [],
    );
    const onEdit = useCallback(
        (line: SheetLine) => setDialog({ kind: "edit", lineId: line.id }),
        [],
    );

    const setActive = useCallback(
        (line: SheetLine, active: boolean) =>
            controller.updateLine(line.id, { is_active: active }, (after) =>
                after.is_active
                    ? `${after.label} est de retour sur la feuille.`
                    : `${after.label} est suspendu, hors des totaux.`,
            ),
        [controller],
    );

    const onAction = useCallback(
        (action: LineAction, line: SheetLine) => {
            if (action === "resume" || action === "suspend") setActive(line, action === "resume");
            else if (action === "edit") setDialog({ kind: "edit", lineId: line.id });
            else if (action === "duplicate") setDialog({ kind: "duplicate", lineId: line.id });
            else if (action === "delete") setDialog({ kind: "delete", lineId: line.id });
            else setDialog({ kind: "order" });
        },
        [setActive],
    );

    const showSuspended = settings.show_suspended;

    const pendingShown = offline ? pending : new Set<string>();

    // Rappel d'un repas non coché : seulement si la personne l'a demandé.
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setClock(Date.now()), 30_000);
        return () => window.clearInterval(timer);
    }, []);
    const reminder = useMemo(
        () =>
            sheet && sheet.is_today && settings.remind_unchecked && settings.show_checks
                ? dueReminder(lines, new Date(clock))
                : null,
        [sheet, settings.remind_unchecked, settings.show_checks, lines, clock],
    );
    useEffect(() => {
        if (!reminder || !sheet) return;
        const key = `gaston.rappel.${sheet.date}.${reminder.slot}`;
        try {
            if (localStorage.getItem(key)) return;
            localStorage.setItem(key, "1");
            if (typeof Notification !== "undefined" && Notification.permission === "granted") {
                // eslint-disable-next-line no-new
                new Notification("Gaston", { body: reminder.message, tag: key });
            }
        } catch {
            // notifications indisponibles : le bandeau suffit
        }
    }, [reminder, sheet]);

    const leftoverOf = (line: SheetLine, slot: MealSlot): LineLeftoverState | null => {
        const left = (line.meals.find((meal) => meal.slot === slot)?.pets ?? []).filter((pet) => pet.unfinished);
        if (left.length === 0 || !sheet) return null;
        const reminderIds = new Set(left.map((pet) => pet.reminder_id).filter((id): id is number => !!id));
        const logIds = new Set(left.map((pet) => pet.log_id).filter((id): id is number => !!id));
        return {
            reminder: (sheet.leftover_reminders ?? []).find((item) => reminderIds.has(item.id)) ?? null,
            proposal:
                (sheet.leftover_proposals ?? []).find((item) =>
                    (item.feeding_log_ids ?? []).some((id) => logIds.has(id)),
                ) ?? null,
        };
    };

    const renderRows = (items: SheetLine[], slot: MealSlot, perMeal: boolean) => {
        const keys = rowKeys(items);
        return (
        <ul className="space-y-1.5">
            {items.map((line) => (
                <SheetRow
                    key={keys.get(line.id)}
                    line={line}
                    photos={line.pet_ids
                        .map((petId) => petsById.get(petId))
                        .filter((pet): pet is SheetPet => !!pet?.photo_url)}
                    slot={slot}
                    perMeal={perMeal}
                    showChecks={settings.show_checks}
                    readOnly={readOnly}
                    pending={pendingShown}
                    onQuantity={onQuantity}
                    onEdit={onEdit}
                    onToggle={onToggle}
                    menu={readOnly ? undefined : <LineMenu line={line} onAction={onAction} />}
                    leftover={leftoverOf(line, slot)}
                    onLeftoverSaved={reload}
                />
            ))}
        </ul>
        );
    };

    const renderCare = (slot: MealSlot) => (
        <div className="mt-2">
            <SheetCare
                slot={slot}
                items={sheet?.care?.[slot] ?? []}
                readOnly={readOnly}
                onChanged={reload}
                onOpen={(treatmentId) => setDialog({ kind: "treatment", treatmentId })}
            />
        </div>
    );

    let body: React.ReactNode;

    if (status === "loading") {
        body = (
            <div data-testid="sheet-loading" aria-busy="true" className="space-y-1.5 p-3">
                <p className="sr-only">Chargement de la feuille…</p>
                {[0, 1, 2, 3, 4].map((index) => (
                    <div
                        key={index}
                        className="h-[68px] animate-pulse rounded-2xl border border-feuille-line bg-feuille-surface"
                    />
                ))}
            </div>
        );
    } else if (status === "error" || !sheet) {
        body = (
            <div
                data-testid="sheet-error"
                role="alert"
                className="m-3 rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-5 text-center"
            >
                <WarningCircle
                    size={44}
                    className="mx-auto text-feuille-danger"
                    aria-hidden="true"
                />
                <h2 className="mt-2 text-xl font-bold">
                    {offline
                        ? "Pas de réseau"
                        : "La feuille n'a pas pu être chargée"}
                </h2>
                <p className="mt-1 text-lg">
                    {offline
                        ? "Impossible de joindre Gaston pour l'instant. Votre feuille n'a pas disparu : elle reviendra avec le réseau."
                        : "Un problème est survenu de notre côté. Votre feuille n'a pas disparu."}
                </p>
                <button
                    type="button"
                    onClick={reload}
                    data-testid="sheet-retry"
                    className="mt-4 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-feuille-sauge px-6 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    <ArrowClockwise size={22} weight="bold" aria-hidden="true" />
                    Réessayer
                </button>
            </div>
        );
    } else if (lines.length === 0) {
        body = (
            <div
                data-testid="sheet-empty"
                className="m-3 rounded-2xl border-2 border-dashed border-feuille-line bg-feuille-surface p-6 text-center"
            >
                <h2 className="text-xl font-bold">Votre feuille est vide</h2>
                <p className="mt-1 text-lg text-feuille-muted">
                    Dites à l'assistant vocal ce que mange chaque animal, ou
                    ajoutez un premier menu ici : qui mange, à quels repas,
                    combien de grammes.
                </p>
                <button
                    type="button"
                    onClick={() => setDialog({ kind: "create" })}
                    data-testid="sheet-add-first"
                    className="mt-4 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-feuille-sauge px-6 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    <Plus size={22} weight="bold" aria-hidden="true" />
                    Ajouter un menu
                </button>
            </div>
        );
    } else {
        body = (
            <div className="space-y-2 px-3 pb-3 pt-2" data-testid="sheet-lines">
                {groups.map((group) => (
                    <section key={group.key} data-testid={`group-${group.key}`}>
                        {group.title && (
                            <h2 className="mb-1 mt-1 flex items-baseline justify-between gap-2 px-1 text-[1.1em] font-bold">
                                <span>{group.title}</span>
                                <span
                                    className="text-[0.9em] font-semibold tabular-nums text-feuille-muted"
                                    data-testid={`group-total-${group.key}`}
                                >
                                    {settings.group_by === "type"
                                        ? `${formatGrams(group.totals.all)} par jour`
                                        : group.totals.by_food
                                              .map((total) => `${total.food_type.toLowerCase()} ${formatGrams(total.quantity)}`)
                                              .join(" · ")}
                                </span>
                            </h2>
                        )}
                        {renderRows(group.lines, group.slot ?? activeSlot, byMeal)}
                        {byMeal && group.slot && renderCare(group.slot)}
                    </section>
                ))}

                {!byMeal && renderCare(activeSlot)}

                {suspended.length > 0 && showSuspended && (
                    <section data-testid="group-suspended">
                        <h2 className="mb-1 mt-2 px-1 text-[1.05em] font-bold text-feuille-muted">
                            Suspendues (hors totaux)
                        </h2>
                        <ul className="space-y-1.5">
                            {suspended.map((line) => (
                                <li
                                    key={suspendedKeys.get(line.id)}
                                    data-testid={`line-${line.id}`}
                                    data-label={line.label}
                                    className="flex items-center gap-2 rounded-2xl border border-dashed border-feuille-line bg-feuille-bg py-1.5 pl-3 pr-2"
                                >
                                    <button
                                        type="button"
                                        onClick={() => onEdit(line)}
                                        disabled={readOnly}
                                        data-testid="line-open"
                                        className="min-h-[48px] min-w-0 flex-1 truncate rounded-lg text-left text-[1.1em] font-semibold text-feuille-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                    >
                                        {line.label}, {formatRation(line)} de{" "}
                                        {line.food_type.toLowerCase()}
                                    </button>
                                    {!readOnly && <LineMenu line={line} onAction={onAction} />}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {!readOnly && (
                    <button
                        type="button"
                        onClick={() => setDialog({ kind: "create" })}
                        data-testid="sheet-add"
                        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-feuille-sauge text-lg font-bold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                    >
                        <Plus size={22} weight="bold" aria-hidden="true" />
                        Ajouter un menu
                    </button>
                )}

                {!readOnly && (
                    <button
                        type="button"
                        onClick={() => setDialog({ kind: "treatment" })}
                        data-testid="sheet-add-treatment"
                        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-feuille-dur text-lg font-bold text-feuille-dur focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-dur"
                    >
                        <FirstAidKit size={22} weight="bold" aria-hidden="true" />
                        Ajouter un traitement
                    </button>
                )}

                {!readOnly && (suspended.length > 0 || sheet.pets.length > 1) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                        {suspended.length > 0 && (
                            <button
                                type="button"
                                data-testid="sheet-toggle-suspended"
                                aria-pressed={showSuspended}
                                onClick={() => controller.updateSettings({ show_suspended: !showSuspended })}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-base font-semibold text-feuille-muted underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                            >
                                {showSuspended ? (
                                    <EyeSlash size={20} aria-hidden="true" />
                                ) : (
                                    <Eye size={20} aria-hidden="true" />
                                )}
                                {showSuspended
                                    ? "Masquer les menus suspendus"
                                    : `Afficher ${suspended.length === 1 ? "le menu suspendu" : `les ${suspended.length} menus suspendus`}`}
                            </button>
                        )}
                        {sheet.pets.length > 1 && (
                            <button
                                type="button"
                                data-testid="sheet-order-pets"
                                onClick={() => setDialog({ kind: "order" })}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-base font-semibold text-feuille-muted underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                            >
                                <ArrowsDownUp size={20} aria-hidden="true" />
                                Changer l'ordre des animaux
                            </button>
                        )}
                    </div>
                )}

                {sheet.last_change && (
                    <p className="px-1 text-base text-feuille-muted" data-testid="sheet-last-change">
                        Dernière modification
                        {sheet.last_change.by ? ` par ${sheet.last_change.by}` : ""},{" "}
                        {formatDay(sheet.last_change.at)} à {formatTime(sheet.last_change.at)}.
                    </p>
                )}
            </div>
        );
    }

    const showSlotBar =
        status === "ready" && !!sheet && lines.some((line) => line.is_active) && settings.show_checks && !byMeal;

    return (
        <div
            className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col"
            data-testid="sheet-page"
            data-status={status}
            style={{ fontSize: `${TEXT_SIZES[settings.text_size]}px` }}
        >
            <header className="flex flex-shrink-0 items-center gap-2 px-3 pb-1 pt-3">
                <div className="min-w-0 flex-1">
                    <h1 className="truncate text-2xl font-bold leading-tight">Les repas</h1>
                    <p className="truncate text-base leading-tight text-feuille-muted" data-testid="sheet-date">
                        {sheet ? (
                            <>
                                {readOnly && "Hier, "}
                                <span className="min-[480px]:hidden">
                                    {formatShortDate(sheet.date)}
                                </span>
                                <span className="hidden min-[480px]:inline">
                                    {readOnly
                                        ? formatLongDate(sheet.date).split(" ").slice(1).join(" ")
                                        : formatLongDate(sheet.date)}
                                </span>
                            </>
                        ) : (
                            " "
                        )}
                    </p>
                </div>
                {sheet && status === "ready" && (
                    <button
                        type="button"
                        className={headerButton}
                        data-testid="sheet-day-toggle"
                        onClick={() => setViewDate(readOnly ? undefined : yesterdayOf(sheet.date))}
                    >
                        <CalendarBlank size={22} aria-hidden="true" />
                        {readOnly ? "Aujourd'hui" : "Hier"}
                    </button>
                )}
                {!readOnly && (
                    <button
                        type="button"
                        className="flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full bg-feuille-sauge px-3 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                        aria-label="Assistant vocal : dire ce qui a été donné ou ce qui change"
                        data-testid="sheet-voice"
                        onClick={() => setDialog({ kind: "voice" })}
                    >
                        <Microphone size={24} weight="fill" aria-hidden="true" />
                        <span className="hidden min-[480px]:inline">Dicter</span>
                    </button>
                )}
                <button
                    type="button"
                    className={headerButton}
                    aria-label="Régler l'affichage"
                    data-testid="sheet-settings"
                    disabled={!sheet}
                    onClick={() => setDialog({ kind: "settings" })}
                >
                    <GearSix size={24} aria-hidden="true" />
                </button>
            </header>

            {sheet && offline && status === "ready" && (
                <div
                    role="status"
                    data-testid="sheet-offline"
                    className="mx-3 mt-1 flex flex-shrink-0 items-center gap-2 rounded-xl border-2 border-feuille-dur bg-feuille-dur-soft px-3 py-1.5 text-base font-semibold leading-tight text-feuille-dur"
                >
                    <CloudSlash size={24} className="flex-shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                        Pas de réseau. Feuille enregistrée {formatDay(shownSince ?? sheet.generated_at)} à{" "}
                        {formatTime(shownSince ?? sheet.generated_at)}.
                        {pendingCount > 0 &&
                            ` ${pendingCount} changement${pendingCount > 1 ? "s" : ""} en attente d'envoi.`}
                    </span>
                </div>
            )}

            {reminder && status === "ready" && (
                <div
                    role="alert"
                    data-testid="sheet-reminder"
                    className="mx-3 mt-1 flex flex-shrink-0 items-center gap-2 rounded-xl border-2 border-feuille-mou bg-feuille-mou-soft px-3 py-1.5 text-base font-semibold leading-tight text-feuille-mou"
                >
                    <BellRinging size={24} className="flex-shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1">{reminder.message}</span>
                </div>
            )}

            {sheet && sheet.is_today && status === "ready" && (
                <LeftoverReminders reminders={sheet.leftover_reminders ?? []} onChange={reload} />
            )}

            {showSlotBar && sheet && (
                <div className="flex flex-shrink-0 flex-wrap items-center gap-2 px-3 pt-1.5" data-testid="slot-bar">
                    {slots.length > 1 && (
                        <div role="tablist" aria-label="Repas" className="flex gap-1 rounded-2xl bg-feuille-line/60 p-1">
                            {slots.map((slot) => (
                                <button
                                    key={slot}
                                    type="button"
                                    role="tab"
                                    aria-selected={slot === activeSlot}
                                    data-testid={`slot-${slot}`}
                                    onClick={() => setChosenSlot(slot)}
                                    className={`min-h-[44px] rounded-xl px-3 text-base font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                                        slot === activeSlot
                                            ? "bg-feuille-surface text-feuille-ink shadow-sm"
                                            : "text-feuille-muted"
                                    }`}
                                >
                                    {SLOT_LABELS[slot] ?? slot}
                                </button>
                            ))}
                        </div>
                    )}
                    <span className="ml-auto whitespace-nowrap text-base font-semibold tabular-nums text-feuille-muted" data-testid="slot-progress">
                        {slotProgress.done}
                        <span className="hidden min-[480px]:inline"> sur </span>
                        <span className="min-[480px]:hidden">/</span>
                        {slotProgress.total}
                        <span className="sr-only"> repas donnés</span>
                    </span>
                    {!readOnly && slotProgress.total > 0 && slotProgress.done < slotProgress.total && (
                        <button
                            type="button"
                            data-testid="slot-all-done"
                            onClick={() => controller.checkSlot(activeSlot)}
                            className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full bg-feuille-sauge px-3 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                        >
                            <Checks size={22} weight="bold" aria-hidden="true" />
                            Tout est donné
                        </button>
                    )}
                </div>
            )}

            {showSlotBar && !readOnly && slotPets.length > 0 && (
                <div className="flex flex-shrink-0 justify-end px-3 pt-1">
                    <button
                        type="button"
                        data-testid="slot-unfinished"
                        onClick={() => setDialog({ kind: "meal-end" })}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-full border-2 border-feuille-mou bg-feuille-surface px-3 text-base font-bold text-feuille-mou focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-mou"
                    >
                        <HourglassMedium size={20} weight="bold" aria-hidden="true" />
                        Quelqu'un n'a pas tout fini ?
                    </button>
                </div>
            )}

            <main className="min-h-0 flex-1 overflow-y-auto">{body}</main>

            <div className="flex-shrink-0">
                <NoticeBar notice={notice} onDismiss={dismissNotice} />
                {sheet && status === "ready" && settings.show_totals && lines.length > 0 && (
                    <TotalsBar
                        totals={sheet.totals}
                        onCalculate={() => setDialog({ kind: "boxes" })}
                    />
                )}
            </div>

            {dialog?.kind === "quantity" && dialogLine && (
                <QuantityPad
                    line={dialogLine}
                    onClose={closeDialog}
                    onSave={(patch) => controller.updateLine(dialogLine.id, patch)}
                />
            )}
            {dialog?.kind === "edit" && dialogLine && sheet && (
                <LineEditor
                    line={dialogLine}
                    existing={lines}
                    pets={sheet.pets}
                    quantityMode={settings.quantity_mode}
                    onQuantityMode={(mode) => controller.updateSettings({ quantity_mode: mode })}
                    canMoveUp={ordered[0]?.id !== dialogLine.id}
                    canMoveDown={ordered[ordered.length - 1]?.id !== dialogLine.id}
                    onClose={closeDialog}
                    onSave={(draft) => controller.updateLine(dialogLine.id, draft)}
                    onMove={(direction) => controller.moveLine(dialogLine.id, direction)}
                    onToggleActive={() => setActive(dialogLine, !dialogLine.is_active)}
                    loadChanges={sheetService.changes}
                />
            )}
            {dialog?.kind === "create" && sheet && (
                <LineEditor
                    pets={sheet.pets}
                    existing={lines}
                    quantityMode={settings.quantity_mode}
                    onQuantityMode={(mode) => controller.updateSettings({ quantity_mode: mode })}
                    onClose={closeDialog}
                    onSave={(draft, newPet) => controller.createLine(draft, newPet)}
                />
            )}
            {dialog?.kind === "duplicate" && dialogLine && sheet && (
                <LineEditor
                    template={dialogLine}
                    existing={lines}
                    pets={sheet.pets}
                    quantityMode={settings.quantity_mode}
                    onQuantityMode={(mode) => controller.updateSettings({ quantity_mode: mode })}
                    onClose={closeDialog}
                    onSave={(draft, newPet) => controller.createLine(draft, newPet)}
                />
            )}
            {dialog?.kind === "delete" && dialogLine && (
                <DeleteMenuSheet
                    line={dialogLine}
                    onClose={closeDialog}
                    onDelete={() => controller.deleteLine(dialogLine.id)}
                    onSuspend={dialogLine.is_active ? () => setActive(dialogLine, false) : undefined}
                />
            )}
            {dialog?.kind === "order" && sheet && (
                <PetOrderSheet
                    pets={sheet.pets}
                    onClose={closeDialog}
                    onSave={controller.orderPets}
                />
            )}
            {dialog?.kind === "meal-end" && (
                <MealEndForm
                    mealLabel={SLOT_LABELS[activeSlot] ?? activeSlot}
                    pets={slotPets}
                    onClose={closeDialog}
                    onSaved={reload}
                />
            )}
            {dialog?.kind === "boxes" && (
                <BoxCalculator
                    lines={lines}
                    slots={slots}
                    initialSlot={activeSlot}
                    onClose={closeDialog}
                />
            )}
            {dialog?.kind === "treatment" && sheet && (
                <TreatmentEditor
                    pets={sheet.pets}
                    treatmentId={dialog.treatmentId}
                    defaultSlot={activeSlot}
                    onClose={closeDialog}
                    onSaved={() => reload()}
                />
            )}
            {dialog?.kind === "voice" && (
                <VoiceSheet onClose={closeDialog} onDone={reload} />
            )}
            {dialog?.kind === "settings" && sheet && (
                <SettingsSheet
                    settings={settings}
                    onChange={controller.updateSettings}
                    onClose={closeDialog}
                    onOrderPets={sheet.pets.length > 1 ? () => setDialog({ kind: "order" }) : undefined}
                />
            )}
        </div>
    );
};

export default SheetPage;
