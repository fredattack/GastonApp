import type { SheetSettings } from "@gastonapp/shared/types/sheet";
import { useState } from "react";
import { PetOrder } from "@/sheet/PetOrder";
import { useSheet } from "@/sheet/SheetProvider";
import { BottomSheet } from "@/ui/BottomSheet";
import { Chip, Question } from "@/ui/form";
import { Body, Button, Card } from "@/ui/kit";
import { Loaded } from "@/ui/Loaded";
import { NoticeBar } from "@/ui/NoticeBar";
import { Page } from "@/ui/Page";
import { SwitchRow } from "@/ui/SwitchRow";
import { useGoHome } from "@/ui/useGoHome";

type ChoiceKey = "group_by" | "sort" | "text_size";
type SwitchKey = "merge_same_menu" | "show_totals" | "show_checks" | "show_suspended";

const CHOICES: { [Key in ChoiceKey]: { label: string; options: [SheetSettings[Key], string][] } } = {
    group_by: { label: "Ranger la feuille", options: [["animal", "Par animal"], ["type", "Par aliment"], ["meal", "Par repas"]] },
    sort: { label: "Ordre des lignes", options: [["manual", "Mon ordre"], ["alpha", "A à Z"], ["quantity", "Quantité"]] },
    text_size: { label: "Taille du texte", options: [["normal", "Normal"], ["large", "Grand"], ["xlarge", "Très grand"]] },
};

const SWITCHES: [SwitchKey, string][] = [
    ["merge_same_menu", "Réunir les animaux qui ont le même menu"],
    ["show_totals", "Afficher les totaux du jour"],
    ["show_checks", "Afficher les coches « c'est fait »"],
    ["show_suspended", "Afficher les menus suspendus"],
];

/** Comment la feuille s'affiche, pour cette personne seulement. */
const DisplayScreen = () => {
    const goBack = useGoHome();
    const { state, engine } = useSheet();
    const { sheet } = state;
    const [ordering, setOrdering] = useState(false);
    const failed = state.status === "error" ? "Les réglages n'ont pas pu être chargés. Vérifiez le réseau." : null;

    return (
        <Page title="Affichage" onBack={goBack} footer={<NoticeBar notice={state.notice} onDismiss={engine.dismissNotice} />} testID="display-screen">
            <Body muted>Ces réglages sont les vôtres, sur ce téléphone et sur le site. Ils ne changent rien pour les autres.</Body>
            <Loaded waiting={!sheet} error={failed} label="Chargement des réglages" onRetry={engine.load} />
            {sheet && (
                <>
                    <Card>
                        {(Object.keys(CHOICES) as ChoiceKey[]).map((key) => (
                            <Question key={key} label={CHOICES[key].label}>
                                {CHOICES[key].options.map(([value, label]) => (
                                    <Chip key={value} single label={label} on={sheet.settings[key] === value} onPress={() => engine.updateSettings({ [key]: value })} />
                                ))}
                            </Question>
                        ))}
                        {sheet.pets.length > 1 && <Button kind="outline" label="Changer l'ordre des animaux, pour tout le foyer" onPress={() => setOrdering(true)} />}
                    </Card>
                    <Card>
                        {SWITCHES.map(([key, label]) => (
                            <SwitchRow key={key} label={label} value={sheet.settings[key]} onChange={(value) => engine.updateSettings({ [key]: value })} />
                        ))}
                    </Card>
                </>
            )}
            {ordering && sheet && (
                <BottomSheet title="L'ordre des animaux" onClose={() => setOrdering(false)}>
                    <PetOrder pets={sheet.pets} onClose={() => setOrdering(false)} onSave={engine.orderPets} />
                </BottomSheet>
            )}
        </Page>
    );
};

export default DisplayScreen;
