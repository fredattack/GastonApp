import React, { useEffect, useState } from "react";
import {
    ArrowDown,
    ArrowUp,
    Pause,
    Play,
    Trash,
} from "@phosphor-icons/react";
import BottomSheet from "./BottomSheet";
import Segmented from "./Segmented";
import type {
    FoodType,
    LineChange,
    LineDraft,
    SheetLine,
} from "../../types/sheet";
import {
    FOOD_LABELS,
    formatDay,
    formatGrams,
    formatTime,
    gramsToText,
    parseGrams,
} from "../../utils/sheet";

interface LineEditorProps {
    /** Ligne à modifier ; absente pour une nouvelle ligne. */
    line?: SheetLine;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onClose: () => void;
    onSave: (draft: LineDraft) => void;
    onMove?: (direction: -1 | 1) => void;
    onToggleActive?: () => void;
    onRemove?: () => void;
    loadChanges?: (lineId: number) => Promise<LineChange[]>;
}

const FIELD_LABELS: Record<string, string> = {
    label: "Nom",
    meals_per_day: "Repas par jour",
    quantity_per_meal: "Quantité par repas",
    food_type: "Type",
    note: "Note",
};

const describeChange = (change: LineChange): string => {
    if (change.field === "created") return "Ligne ajoutée";
    if (change.field === "removed") return "Ligne retirée";
    if (change.field === "restored") return "Ligne remise";
    if (change.field === "is_active") {
        return change.new_value === "1" ? "Ligne reprise" : "Ligne suspendue";
    }
    const show = (value: string | null): string => {
        if (value === null || value === "") return "rien";
        if (change.field === "quantity_per_meal") return formatGrams(Number(value));
        if (change.field === "food_type") {
            return FOOD_LABELS[value as FoodType]?.short ?? value;
        }
        return value;
    };
    return `${FIELD_LABELS[change.field] ?? change.field} : ${show(change.old_value)} → ${show(change.new_value)}`;
};

const inputClass =
    "mt-1 block min-h-[48px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none";

const actionClass =
    "flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-feuille-line px-3 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge disabled:opacity-40";

/** Ajouter une ligne, ou modifier, déplacer, suspendre, retirer une ligne existante. */
const LineEditor: React.FC<LineEditorProps> = ({
    line,
    canMoveUp,
    canMoveDown,
    onClose,
    onSave,
    onMove,
    onToggleActive,
    onRemove,
    loadChanges,
}) => {
    const [label, setLabel] = useState(line?.label ?? "");
    const [meals, setMeals] = useState(line?.meals_per_day ?? 2);
    const [grams, setGrams] = useState(
        line ? gramsToText(line.quantity_per_meal) : "",
    );
    const [type, setType] = useState<FoodType>(line?.food_type ?? "dur");
    const [note, setNote] = useState(line?.note ?? "");
    const [tried, setTried] = useState(false);
    const [changes, setChanges] = useState<LineChange[] | null>(null);

    useEffect(() => {
        let alive = true;
        if (line && loadChanges) {
            loadChanges(line.id)
                .then((items) => alive && setChanges(items))
                .catch(() => alive && setChanges([]));
        }
        return () => {
            alive = false;
        };
    }, [line, loadChanges]);

    const quantity = parseGrams(grams);
    const labelError = label.trim() === "" ? "Indiquez qui mange." : null;
    const gramsError =
        quantity === null ? "Indiquez les grammes par repas." : null;

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        setTried(true);
        if (labelError || quantity === null) return;
        onSave({
            label: label.trim(),
            meals_per_day: meals,
            quantity_per_meal: quantity,
            food_type: type,
            note: note.trim() === "" ? null : note.trim(),
        });
        onClose();
    };

    return (
        <BottomSheet
            title={line ? "Modifier la ligne" : "Ajouter une ligne"}
            onClose={onClose}
            testId="line-editor"
        >
            <form onSubmit={submit} noValidate className="space-y-3 pt-1">
                <label className="block text-base font-semibold">
                    Qui mange ?
                    <input
                        className={inputClass}
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        placeholder="Marley, 8 chats…"
                        maxLength={120}
                        autoComplete="off"
                        data-testid="editor-label"
                        aria-invalid={tried && !!labelError}
                    />
                    {tried && labelError && (
                        <span className="mt-1 block text-base font-semibold text-feuille-danger">
                            {labelError}
                        </span>
                    )}
                </label>

                <div>
                    <span className="mb-1 block text-base font-semibold">
                        Combien de repas par jour ?
                    </span>
                    <Segmented
                        label="Repas par jour"
                        value={meals}
                        onChange={setMeals}
                        options={[1, 2, 3].map((count) => ({
                            value: count,
                            label: `${count} repas`,
                            testId: `editor-meals-${count}`,
                        }))}
                    />
                </div>

                <label className="block text-base font-semibold">
                    Grammes par repas
                    <input
                        className={inputClass}
                        value={grams}
                        onChange={(event) =>
                            setGrams(event.target.value.replace(/[^0-9.,]/g, ""))
                        }
                        inputMode="decimal"
                        placeholder="Exemple : 220"
                        autoComplete="off"
                        data-testid="editor-grams"
                        aria-invalid={tried && !!gramsError}
                    />
                    {tried && gramsError && (
                        <span className="mt-1 block text-base font-semibold text-feuille-danger">
                            {gramsError}
                        </span>
                    )}
                </label>

                <div>
                    <span className="mb-1 block text-base font-semibold">
                        Quel aliment ?
                    </span>
                    <Segmented<FoodType>
                        label="Type d'aliment"
                        value={type}
                        onChange={setType}
                        options={[
                            {
                                value: "dur",
                                label: "Dur (croquettes)",
                                testId: "editor-type-dur",
                            },
                            {
                                value: "mou",
                                label: "Mou (pâtée)",
                                testId: "editor-type-mou",
                            },
                        ]}
                    />
                </div>

                <label className="block text-base font-semibold">
                    Note (facultatif)
                    <input
                        className={inputClass}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Dans le garage, séparer des autres…"
                        maxLength={255}
                        autoComplete="off"
                        data-testid="editor-note"
                    />
                </label>

                <button
                    type="submit"
                    data-testid="editor-save"
                    className="min-h-[52px] w-full rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    {line ? "Enregistrer" : "Ajouter à la feuille"}
                </button>
            </form>

            {line && (
                <div className="mt-4 border-t border-feuille-line pt-4">
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            className={actionClass}
                            disabled={!canMoveUp}
                            data-testid="editor-up"
                            onClick={() => onMove?.(-1)}
                        >
                            <ArrowUp size={20} aria-hidden="true" /> Monter
                        </button>
                        <button
                            type="button"
                            className={actionClass}
                            disabled={!canMoveDown}
                            data-testid="editor-down"
                            onClick={() => onMove?.(1)}
                        >
                            <ArrowDown size={20} aria-hidden="true" /> Descendre
                        </button>
                        <button
                            type="button"
                            className={actionClass}
                            data-testid="editor-suspend"
                            onClick={() => {
                                onToggleActive?.();
                                onClose();
                            }}
                        >
                            {line.is_active ? (
                                <>
                                    <Pause size={20} aria-hidden="true" /> Suspendre
                                </>
                            ) : (
                                <>
                                    <Play size={20} aria-hidden="true" /> Reprendre
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            className={`${actionClass} border-feuille-danger text-feuille-danger`}
                            data-testid="editor-remove"
                            onClick={() => {
                                onRemove?.();
                                onClose();
                            }}
                        >
                            <Trash size={20} aria-hidden="true" /> Retirer
                        </button>
                    </div>

                    {changes && changes.length > 0 && (
                        <div className="mt-4" data-testid="editor-history">
                            <h3 className="text-base font-bold">
                                Ce qui a changé
                            </h3>
                            <ul className="mt-1 space-y-1">
                                {changes.slice(0, 8).map((change) => (
                                    <li
                                        key={change.id}
                                        className="text-base text-feuille-muted"
                                    >
                                        <span className="font-semibold text-feuille-ink">
                                            {describeChange(change)}
                                        </span>
                                        , par {change.by}, {formatDay(change.at)} à{" "}
                                        {formatTime(change.at)}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </BottomSheet>
    );
};

export default LineEditor;
