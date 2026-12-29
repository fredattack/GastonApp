import type { SheetLine, SheetPet } from "@gastonapp/shared/types/sheet";
import type { SheetEngine, SheetState } from "@gastonapp/shared/utils/sheetEngine";
import { formatRation } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { BottomSheet } from "@/ui/BottomSheet";
import { Body, Button } from "@/ui/kit";
import { MenuEditor } from "./MenuEditor";
import { PetOrder } from "./PetOrder";

export type MenuDialog = { kind: "create" } | { kind: "actions" | "edit" | "duplicate" | "delete"; lineId: string } | { kind: "order" };

interface MenuDialogsProps {
    dialog: MenuDialog;
    state: SheetState;
    engine: SheetEngine;
    forPet?: SheetPet;
    onDialog: (dialog: MenuDialog | null) => void;
}

const TITLES: Record<MenuDialog["kind"], string> = {
    create: "Ajouter un menu",
    actions: "",
    edit: "Modifier le menu",
    duplicate: "Dupliquer le menu",
    delete: "Supprimer ce menu ?",
    order: "L'ordre des animaux",
};

export const setLineActive = (engine: SheetEngine, line: SheetLine, isActive: boolean) =>
    engine.updateLine(line.id, { is_active: isActive }, (after) => (isActive ? `${after.label} est de retour sur la feuille.` : `${after.label} est suspendu, hors des totaux.`));

/** Tout ce qu'on peut faire d'un menu. Une seule fenêtre, dont le contenu change : iOS n'en ouvre pas deux à la suite. */
export const MenuDialogs = ({ dialog, state, engine, forPet, onDialog }: MenuDialogsProps) => {
    const [deleting, setDeleting] = useState(false);
    const { sheet } = state;
    const line = "lineId" in dialog ? sheet?.lines.find((item) => item.id === dialog.lineId) : undefined;
    // La ligne a pu changer d'identité ou disparaître pendant une relecture.
    if (!sheet || ("lineId" in dialog && !line)) return null;

    const close = () => onDialog(null);
    const editor = {
        existing: sheet.lines,
        pets: sheet.pets,
        forPet,
        quantityMode: sheet.settings.quantity_mode,
        onQuantityMode: (mode: typeof sheet.settings.quantity_mode) => void engine.updateSettings({ quantity_mode: mode }),
        onClose: close,
    };

    const remove = async (target: SheetLine) => {
        setDeleting(true);
        const done = await engine.deleteLine(target.id);
        setDeleting(false);
        if (done) close();
    };

    return (
        <BottomSheet title={dialog.kind === "actions" && line ? line.label : TITLES[dialog.kind]} onClose={close} testID={`menu-${dialog.kind}`}>
            {dialog.kind === "create" && <MenuEditor {...editor} onSave={engine.createLine} />}
            {dialog.kind === "edit" && line && <MenuEditor {...editor} line={line} onSave={(draft) => engine.updateLine(line.id, draft)} />}
            {dialog.kind === "duplicate" && line && <MenuEditor {...editor} template={line} onSave={engine.createLine} />}
            {dialog.kind === "order" && <PetOrder pets={sheet.pets} onClose={close} onSave={engine.orderPets} />}
            {dialog.kind === "actions" && line && (
                <>
                    <Body muted>
                        {line.food_type}, {formatRation(line)}
                        {line.note ? `. ${line.note}` : ""}
                    </Body>
                    <Button label="Modifier" onPress={() => onDialog({ kind: "edit", lineId: line.id })} />
                    {!forPet && <Button kind="outline" label="Dupliquer" onPress={() => onDialog({ kind: "duplicate", lineId: line.id })} />}
                    <Button
                        kind="outline"
                        label={line.is_active ? "Suspendre" : "Reprendre"}
                        onPress={() => {
                            setLineActive(engine, line, !line.is_active);
                            close();
                        }}
                    />
                    {!forPet && sheet.pets.length > 1 && <Button kind="outline" label="Changer l'ordre des animaux" onPress={() => onDialog({ kind: "order" })} />}
                    <Button kind="dangerOutline" label="Supprimer" onPress={() => onDialog({ kind: "delete", lineId: line.id })} />
                </>
            )}
            {dialog.kind === "delete" && line && (
                <>
                    <Body>
                        {line.label} : {line.food_type.toLowerCase()}, {formatRation(line)}
                    </Body>
                    <Body>Ce menu sera effacé pour de bon, avec les repas déjà cochés pour lui dans l&apos;historique. On ne pourra pas revenir en arrière.</Body>
                    {line.is_active && <Body muted>Pour l&apos;arrêter un temps sans rien perdre, suspendez-le plutôt.</Body>}
                    {state.notice?.tone === "error" && <Body>{state.notice.message}</Body>}
                    <Button kind="danger" label={deleting ? "Suppression…" : "Supprimer pour de bon"} disabled={deleting} onPress={() => remove(line)} />
                    {line.is_active && (
                        <Button
                            kind="outline"
                            label="Suspendre plutôt"
                            disabled={deleting}
                            onPress={() => {
                                setLineActive(engine, line, false);
                                close();
                            }}
                        />
                    )}
                    <Button kind="link" label="Annuler" disabled={deleting} onPress={close} />
                </>
            )}
        </BottomSheet>
    );
};
