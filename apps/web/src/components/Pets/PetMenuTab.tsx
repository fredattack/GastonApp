import React, { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowClockwise,
    BowlFood,
    Microphone,
    Pause,
    PencilSimple,
    Play,
    Plus,
    WarningCircle,
} from "@phosphor-icons/react";
import type { SheetLine, SheetPet } from "@gastonapp/shared/types/sheet";
import { foodTone, formatGrams, SLOT_LABELS, sortLines } from "@gastonapp/shared/utils/sheet";
import { useAuthContext } from "../../contexts/AuthContext";
import { useFoods } from "../../hooks/useFoods";
import { useSheet } from "../../hooks/useSheet";
import SheetCare from "../Care/SheetCare";
import { sheetService } from "../../services/SheetService";
import LineEditor from "../Sheet/LineEditor";
import NoticeBar from "../Sheet/NoticeBar";
import VoiceSheet from "../Sheet/VoiceSheet";

interface PetMenuTabProps {
    petId: number;
    petName: string;
    species?: string | null;
}

type Dialog = { kind: "edit"; lineId: string } | { kind: "create" } | { kind: "voice" } | null;

const TONES = {
    dur: "bg-feuille-dur",
    mou: "bg-feuille-mou",
    autre: "bg-feuille-sauge",
} as const;

const primaryButton =
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-feuille-sauge px-5 text-base font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2";

const quietButton =
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 border-feuille-sauge bg-white px-5 text-base font-bold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2";

const PetMenuTab: React.FC<PetMenuTabProps> = ({ petId, petName, species = null }) => {
    const { user } = useAuthContext();
    const controller = useSheet({ userName: user?.name ?? "Moi", petId });
    const { sheet, status, offline, notice, dismissNotice, reload } = controller;
    useFoods();

    const [dialog, setDialog] = useState<Dialog>(null);
    const closeDialog = useCallback(() => setDialog(null), []);

    const name = petName.trim() || "cet animal";
    const pet: SheetPet = useMemo(() => ({ id: petId, name, species }), [petId, name, species]);
    const lines = useMemo(
        () =>
            sortLines(sheet?.lines ?? [], "manual").sort(
                (a, b) => Number(b.is_active) - Number(a.is_active),
            ),
        [sheet],
    );
    const active = lines.filter((line) => line.is_active);
    const dialogLine =
        dialog?.kind === "edit" ? lines.find((line) => line.id === dialog.lineId) : undefined;

    const toggleActive = (line: SheetLine) =>
        controller.updateLine(line.id, { is_active: !line.is_active }, (after) =>
            after.is_active
                ? `Le menu de ${name} (${after.food_type.toLowerCase()}) est de retour sur la feuille.`
                : `Le menu de ${name} (${after.food_type.toLowerCase()}) est suspendu, hors des totaux.`,
        );

    const examples = [
        `${name} mange 120 grammes de croquettes le matin`,
        `${name} mange 80 grammes de pâtée le soir`,
        `J'ai nourri ${name} ce matin`,
    ];

    let body: React.ReactNode;

    if (status === "loading") {
        body = (
            <div data-testid="pet-menu-loading" aria-busy="true" className="space-y-2">
                <p className="sr-only">Chargement du menu…</p>
                {[0, 1].map((index) => (
                    <div
                        key={index}
                        className="h-24 animate-pulse rounded-2xl border border-feuille-line bg-feuille-bg"
                    />
                ))}
            </div>
        );
    } else if (status === "error" || !sheet) {
        body = (
            <div
                data-testid="pet-menu-error"
                role="alert"
                className="rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-5 text-center"
            >
                <WarningCircle size={40} className="mx-auto text-feuille-danger" aria-hidden="true" />
                <h3 className="mt-2 text-lg font-bold">
                    {offline ? "Pas de réseau" : "Le menu n'a pas pu être chargé"}
                </h3>
                <p className="mt-1 text-base">Le menu de {name} n'a pas disparu.</p>
                <button
                    type="button"
                    onClick={reload}
                    data-testid="pet-menu-retry"
                    className={`${primaryButton} mt-4`}
                >
                    <ArrowClockwise size={20} weight="bold" aria-hidden="true" />
                    Réessayer
                </button>
            </div>
        );
    } else if (lines.length === 0) {
        body = (
            <div
                data-testid="pet-menu-empty"
                className="rounded-2xl border-2 border-dashed border-feuille-line bg-feuille-surface p-6 text-center"
            >
                <BowlFood size={40} className="mx-auto text-feuille-muted" aria-hidden="true" />
                <h3 className="mt-2 text-xl font-bold">{name} n'a pas encore de menu</h3>
                <p className="mx-auto mt-1 max-w-md text-base text-feuille-muted">
                    Tant qu'il n'a pas de menu, {name} n'apparaît pas sur la feuille des repas.
                    Créez son menu ici, ou dictez-le.
                </p>
                <div className="mt-4 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center">
                    <button
                        type="button"
                        onClick={() => setDialog({ kind: "create" })}
                        data-testid="pet-menu-create"
                        className={primaryButton}
                    >
                        <Plus size={20} weight="bold" aria-hidden="true" />
                        Créer son menu
                    </button>
                    <button
                        type="button"
                        onClick={() => setDialog({ kind: "voice" })}
                        data-testid="pet-menu-dictate"
                        className={quietButton}
                    >
                        <Microphone size={20} weight="fill" aria-hidden="true" />
                        Dicter son menu
                    </button>
                </div>
            </div>
        );
    } else {
        body = (
            <>
                <ul className="grid items-start gap-3 lg:grid-cols-2" data-testid="pet-menu-lines">
                    {lines.map((line) => (
                        <li
                            key={line.id}
                            data-testid="pet-menu-line"
                            data-food={line.food_key}
                            data-active={line.is_active ? "true" : "false"}
                            className={`rounded-2xl border-2 p-4 ${
                                line.is_active
                                    ? "border-feuille-line bg-feuille-surface"
                                    : "border-dashed border-feuille-line bg-feuille-bg"
                            }`}
                        >
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                                <span
                                    className={`h-3.5 w-3.5 flex-shrink-0 rounded-full ${TONES[foodTone(line.food_key)]}`}
                                    aria-hidden="true"
                                />
                                <h3
                                    className={`min-w-0 flex-1 break-words text-xl font-bold first-letter:uppercase ${
                                        line.is_active ? "text-feuille-ink" : "text-feuille-muted"
                                    }`}
                                    data-testid="pet-menu-food"
                                >
                                    {line.food_type}
                                </h3>
                                {!line.is_active && (
                                    <span
                                        data-testid="pet-menu-suspended"
                                        className="inline-flex items-center gap-1.5 rounded-full bg-feuille-dur-soft px-3 py-1 text-base font-bold text-feuille-dur"
                                    >
                                        <Pause size={16} weight="fill" aria-hidden="true" />
                                        Suspendu
                                    </span>
                                )}
                            </div>

                            <dl className="mt-3 divide-y divide-feuille-line">
                                {line.meals.map((meal) => (
                                    <div
                                        key={meal.slot}
                                        data-testid={`pet-menu-meal-${meal.slot}`}
                                        className="flex items-baseline justify-between gap-3 py-2"
                                    >
                                        <dt className="text-lg font-semibold text-feuille-muted">
                                            {SLOT_LABELS[meal.slot] ?? meal.label}
                                        </dt>
                                        <dd
                                            data-testid="pet-menu-quantity"
                                            className={`whitespace-nowrap text-xl font-bold tabular-nums ${
                                                line.is_active ? "text-feuille-ink" : "text-feuille-muted"
                                            }`}
                                        >
                                            {formatGrams(meal.quantity)}
                                        </dd>
                                    </div>
                                ))}
                                {line.meals.length > 1 && (
                                    <div className="flex items-baseline justify-between gap-3 py-2">
                                        <dt className="text-base font-semibold text-feuille-muted">
                                            Par jour
                                        </dt>
                                        <dd
                                            data-testid="pet-menu-daily"
                                            className="whitespace-nowrap text-base font-bold tabular-nums text-feuille-muted"
                                        >
                                            {formatGrams(line.daily_quantity)}
                                        </dd>
                                    </div>
                                )}
                            </dl>

                            {line.note && (
                                <p
                                    className="mt-1 break-words text-base text-feuille-ink"
                                    data-testid="pet-menu-note"
                                >
                                    <span className="font-semibold">Note : </span>
                                    {line.note}
                                </p>
                            )}

                            {!line.is_active && (
                                <p className="mt-2 text-base text-feuille-muted">
                                    Ce menu n'est plus sur la feuille ni dans les totaux.
                                </p>
                            )}

                            <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDialog({ kind: "edit", lineId: line.id })}
                                    data-testid="pet-menu-edit"
                                    aria-label={`Modifier le menu ${line.food_type.toLowerCase()} de ${name}`}
                                    className={`${quietButton} flex-1 sm:flex-none`}
                                >
                                    <PencilSimple size={20} weight="bold" aria-hidden="true" />
                                    Modifier
                                </button>
                                {!line.is_active && (
                                    <button
                                        type="button"
                                        onClick={() => toggleActive(line)}
                                        data-testid="pet-menu-resume"
                                        className={`${primaryButton} flex-1 sm:flex-none`}
                                    >
                                        <Play size={20} weight="fill" aria-hidden="true" />
                                        Reprendre
                                    </button>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>

                {active.length > 1 && (
                    <p
                        className="mt-3 text-base font-semibold text-feuille-muted"
                        data-testid="pet-menu-total"
                    >
                        En tout : {formatGrams(sheet.totals.all)} par jour.
                    </p>
                )}

                {(["morning", "noon", "evening"] as const).map((slot) => (
                    <div key={slot} className="mt-3 empty:hidden" data-testid={`pet-care-${slot}`}>
                        <SheetCare slot={slot} items={sheet.care?.[slot] ?? []} readOnly={false} onChanged={reload} />
                    </div>
                ))}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <p className="min-w-0 flex-1 basis-56 text-base text-feuille-muted">
                        Ce menu est celui de la feuille des repas : le modifier ici le modifie
                        là-bas.
                    </p>
                    <Link
                        to="/feuille"
                        data-testid="pet-menu-sheet-link"
                        className="inline-flex min-h-[44px] items-center text-base font-bold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                    >
                        Voir la feuille
                    </Link>
                </div>
            </>
        );
    }

    return (
        <section
            data-testid="pet-menu"
            data-status={status}
            aria-label={`Menu de ${name}`}
            className="overflow-hidden rounded-xl bg-white text-feuille-ink shadow-ds-sm"
        >
            <div className="p-4 md:p-8">
                <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <h2 className="min-w-0 flex-1 break-words text-xl font-bold">
                        Le menu de {name}
                    </h2>
                    {status === "ready" && lines.length > 0 && (
                        <div className="flex w-full gap-2 sm:w-auto">
                            <button
                                type="button"
                                onClick={() => setDialog({ kind: "voice" })}
                                data-testid="pet-menu-dictate"
                                className={`${primaryButton} flex-1 sm:flex-none`}
                            >
                                <Microphone size={20} weight="fill" aria-hidden="true" />
                                Dicter
                            </button>
                            <button
                                type="button"
                                onClick={() => setDialog({ kind: "create" })}
                                data-testid="pet-menu-add"
                                className={`${quietButton} flex-1 sm:flex-none`}
                            >
                                <Plus size={20} weight="bold" aria-hidden="true" />
                                Ajouter
                            </button>
                        </div>
                    )}
                </div>
                {body}
            </div>

            <NoticeBar notice={notice} onDismiss={dismissNotice} />

            {dialog?.kind === "edit" && dialogLine && sheet && (
                <LineEditor
                    line={dialogLine}
                    existing={sheet.lines}
                    pets={sheet.pets}
                    forPet={pet}
                    onClose={closeDialog}
                    onSave={(draft) => controller.updateLine(dialogLine.id, draft)}
                    onToggleActive={() => toggleActive(dialogLine)}
                    loadChanges={sheetService.changes}
                />
            )}
            {dialog?.kind === "create" && sheet && (
                <LineEditor
                    pets={sheet.pets}
                    existing={sheet.lines}
                    forPet={pet}
                    onClose={closeDialog}
                    onSave={(draft) => controller.createLine(draft)}
                />
            )}
            {dialog?.kind === "voice" && (
                <VoiceSheet
                    onClose={closeDialog}
                    onDone={reload}
                    examples={examples}
                    closeLabel={`Voir le menu de ${name}`}
                />
            )}
        </section>
    );
};

export default PetMenuTab;
