import React from "react";
import type {
    FeedingScreen,
    GroupBy,
    SheetSettings,
    SortBy,
    TextSize,
} from "@gastonapp/shared/types/sheet";
import BottomSheet from "./BottomSheet";
import Segmented from "./Segmented";

interface SettingsSheetProps {
    settings: SheetSettings;
    onChange: (patch: Partial<SheetSettings>) => void;
    onClose: () => void;
    onOrderPets?: () => void;
}

const Toggle: React.FC<{
    label: string;
    checked: boolean;
    onChange: (value: boolean) => void;
    testId: string;
}> = ({ label, checked, onChange, testId }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        data-testid={testId}
        onClick={() => onChange(!checked)}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl px-1 text-left text-lg font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
    >
        <span>{label}</span>
        <span
            aria-hidden="true"
            className={`relative h-8 w-14 flex-shrink-0 rounded-full transition-colors ${
                checked ? "bg-feuille-sauge" : "bg-feuille-muted"
            }`}
        >
            <span
                className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${
                    checked ? "left-7" : "left-1"
                }`}
            />
        </span>
    </button>
);

/** Réglages d'affichage de la feuille, propres à chaque personne, enregistrés sur son compte. */
const SettingsSheet: React.FC<SettingsSheetProps> = ({
    settings,
    onChange,
    onClose,
    onOrderPets,
}) => (
    <BottomSheet title="Affichage" onClose={onClose} testId="settings-sheet">
        <p className="text-base text-feuille-muted">
            Ces réglages sont les vôtres. Ils ne changent rien pour les autres
            personnes du foyer.
        </p>

        <h3 className="mb-1 mt-4 text-base font-bold">Mon écran des repas</h3>
        <Segmented<FeedingScreen>
            label="Écran des repas"
            value={settings.screen}
            onChange={(screen) => onChange({ screen })}
            options={[
                { value: "sheet", label: "La feuille", testId: "screen-sheet" },
                { value: "dashboard", label: "Par animal", testId: "screen-dashboard" },
            ]}
        />

        <h3 className="mb-1 mt-4 text-base font-bold">Ranger la feuille</h3>
        <Segmented<GroupBy>
            label="Regroupement"
            value={settings.group_by}
            onChange={(group_by) => onChange({ group_by })}
            options={[
                { value: "animal", label: "Par animal", testId: "group-animal" },
                { value: "type", label: "Par aliment", testId: "group-type" },
                { value: "meal", label: "Par repas", testId: "group-meal" },
            ]}
        />

        <h3 className="mb-1 mt-4 text-base font-bold">Ordre des lignes</h3>
        <Segmented<SortBy>
            label="Ordre des lignes"
            value={settings.sort}
            onChange={(sort) => onChange({ sort })}
            options={[
                { value: "manual", label: "Mon ordre", testId: "sort-manual" },
                { value: "alpha", label: "A à Z", testId: "sort-alpha" },
                { value: "quantity", label: "Quantité", testId: "sort-quantity" },
            ]}
        />
        {onOrderPets && (
            <button
                type="button"
                data-testid="settings-order-pets"
                onClick={onOrderPets}
                className="mt-2 min-h-[48px] w-full rounded-xl border-2 border-feuille-line px-3 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
            >
                Changer l'ordre des animaux (pour tout le foyer)
            </button>
        )}

        <h3 className="mb-1 mt-4 text-base font-bold">Taille du texte</h3>
        <Segmented<TextSize>
            label="Taille du texte"
            value={settings.text_size}
            onChange={(text_size) => onChange({ text_size })}
            options={[
                { value: "normal", label: "Normal", testId: "size-normal" },
                { value: "large", label: "Grand", testId: "size-large" },
                { value: "xlarge", label: "Très grand", testId: "size-xlarge" },
            ]}
        />

        <div className="mt-4 divide-y divide-feuille-line border-y border-feuille-line">
            <Toggle
                label="Réunir les animaux qui ont le même menu"
                checked={settings.merge_same_menu}
                onChange={(merge_same_menu) => onChange({ merge_same_menu })}
                testId="toggle-merge"
            />
            <Toggle
                label="Afficher les totaux du jour"
                checked={settings.show_totals}
                onChange={(show_totals) => onChange({ show_totals })}
                testId="toggle-totals"
            />
            <Toggle
                label="Afficher les coches « c'est fait »"
                checked={settings.show_checks}
                onChange={(show_checks) => onChange({ show_checks })}
                testId="toggle-checks"
            />
            <Toggle
                label="Afficher les menus suspendus"
                checked={settings.show_suspended}
                onChange={(show_suspended) => onChange({ show_suspended })}
                testId="toggle-suspended"
            />
            <Toggle
                label="Me prévenir si un repas n'est pas coché"
                checked={settings.remind_unchecked}
                onChange={(remind_unchecked) => {
                    if (
                        remind_unchecked &&
                        typeof Notification !== "undefined" &&
                        Notification.permission === "default"
                    ) {
                        Notification.requestPermission().catch(() => undefined);
                    }
                    onChange({ remind_unchecked });
                }}
                testId="toggle-reminder"
            />
        </div>

        <button
            type="button"
            onClick={onClose}
            data-testid="settings-close"
            className="mt-4 min-h-[52px] w-full rounded-full bg-feuille-sauge text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
        >
            Terminé
        </button>
    </BottomSheet>
);

export default SettingsSheet;
