import type { StockEstimate } from "@gastonapp/shared/api/comfort";
import { gramsFromKilos, KILOS_ERROR, stockLeft, stockUnknown } from "@gastonapp/shared/utils/comfort";
import { digitsOnly } from "@gastonapp/shared/utils/menuForm";
import { formatGrams } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { Keyboard } from "react-native";
import { comfortService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { useLoaded } from "@/api/useLoaded";
import { BoxCalculator } from "@/stock/BoxCalculator";
import { Problem } from "@/ui/form";
import { Body, Button, Card, Field, Title } from "@/ui/kit";
import { Loaded } from "@/ui/Loaded";
import { Page } from "@/ui/Page";
import { useGoBack } from "@/ui/useGoHome";

const readStock = () => comfortService.stock();

const Food = ({ item, onSaved }: { item: StockEstimate; onSaved: (stock: StockEstimate[]) => void }) => {
    const [typed, setTyped] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const left = stockLeft(item);

    const save = async () => {
        const grams = gramsFromKilos(typed);
        setError(grams === null ? KILOS_ERROR : null);
        if (grams === null) return;
        // Le clavier numérique n'a pas de touche pour se fermer.
        Keyboard.dismiss();
        setBusy(true);
        try {
            onSaved(await comfortService.setStock(item.food_type, grams));
            setTyped("");
        } catch (failure) {
            setError(errorText(failure, "La réserve n'a pas pu être enregistrée. Réessayez."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Card>
            <Title>{item.food_type}</Title>
            <Body muted>{formatGrams(item.daily)} par jour d&apos;après les menus.</Body>
            {left ? (
                <>
                    <Title>{left.days}</Title>
                    <Body muted>{left.details}</Body>
                </>
            ) : (
                <Body>{stockUnknown(item)}</Body>
            )}
            <Field label={`Il reste, en kilos (${item.food_type.toLowerCase()})`} value={typed} onChangeText={(text) => setTyped(digitsOnly(text))} placeholder="Exemple : 12,5" keyboardType="decimal-pad" />
            <Problem>{error}</Problem>
            <Button label="Enregistrer" onPress={save} disabled={busy} />
        </Card>
    );
};

/** Combien de jours tiennent les réserves, d'après les menus. */
const StockScreen = () => {
    const goBack = useGoBack();
    const { data: stock, error, reload, replace } = useLoaded(readStock, "L'état des réserves n'a pas pu être chargé. Réessayez.");
    const [calculating, setCalculating] = useState(false);

    return (
        <Page title="Réserves" onBack={goBack} onRefresh={reload} testID="stock-screen">
            <Body muted>Notez ce qu&apos;il reste : Gaston estime combien de jours cela fait, d&apos;après les menus.</Body>
            <Loaded waiting={!stock} error={error} label="Chargement des réserves" onRetry={reload} />
            {stock?.length === 0 && <Body>Aucun menu pour l&apos;instant : les réserves se calculent à partir des menus.</Body>}
            {stock && stock.length > 0 && <Button kind="outline" label="Quoi sortir pour un repas ?" onPress={() => setCalculating(true)} />}
            {stock?.map((item) => <Food key={item.key} item={item} onSaved={replace} />)}
            {calculating && (
                <BoxCalculator
                    onClose={() => {
                        setCalculating(false);
                        reload();
                    }}
                />
            )}
        </Page>
    );
};

export default StockScreen;
