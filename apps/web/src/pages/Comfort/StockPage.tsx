import React, { useCallback, useEffect, useState } from "react";
import { gramsFromKilos, KILOS_ERROR, stockLeft, stockUnknown } from "@gastonapp/shared/utils/comfort";
import { formatGrams } from "@gastonapp/shared/utils/sheet";
import { comfortService, StockEstimate } from "../../services/ComfortService";
import PageFrame, { bigButton, card, field, LoadError } from "./PageFrame";

/** Estimation des réserves à partir des totaux du jour. */
const StockPage: React.FC = () => {
    const [stock, setStock] = useState<StockEstimate[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [inputs, setInputs] = useState<Record<string, string>>({});
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            setStock(await comfortService.stock());
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const save = async (item: StockEstimate) => {
        const type = item.key;
        const grams = gramsFromKilos(inputs[type] ?? "");
        if (grams === null) {
            setError(KILOS_ERROR);
            return;
        }
        setError(null);
        try {
            setStock(await comfortService.setStock(item.food_type, grams));
            setInputs((current) => ({ ...current, [type]: "" }));
        } catch {
            setError("Pas de réseau pour l'instant. Réessayez dans un moment.");
        }
    };

    return (
        <PageFrame title="Réserves" testId="stock-page">
            <p className="mb-3 text-lg text-feuille-muted">
                Notez ce qu&apos;il reste : Gaston estime combien de jours cela fait, d&apos;après les menus.
            </p>
            {failed && <LoadError onRetry={load} what="L'état des réserves" />}
            {error && (
                <p role="alert" data-testid="stock-error" className="mb-3 rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                    {error}
                </p>
            )}
            <div className="space-y-3">
                {stock?.length === 0 && (
                    <p className="text-lg font-semibold" data-testid="stock-empty">
                        Aucun menu pour l&apos;instant : les réserves se calculent à partir des menus.
                    </p>
                )}
                {stock?.map((item) => (
                    <section key={item.key} className={card} data-testid={`stock-${item.key}`}>
                        <h2 className="text-xl font-bold">{item.food_type}</h2>
                        <p className="text-lg text-feuille-muted">{formatGrams(item.daily)} par jour d&apos;après les menus.</p>
                        {stockLeft(item) ? (
                            <p className="mt-2 text-2xl font-bold leading-tight" data-testid="stock-estimate">
                                {stockLeft(item)?.days}
                                <span className="block text-lg font-semibold text-feuille-muted">
                                    {stockLeft(item)?.details}
                                </span>
                            </p>
                        ) : (
                            <p className="mt-2 text-lg font-semibold" data-testid="stock-unknown">
                                {stockUnknown(item)}
                            </p>
                        )}
                        <label className="mt-3 block text-base font-semibold">
                            Il reste (en kilos)
                            <input
                                className={field}
                                inputMode="decimal"
                                placeholder="Exemple : 12,5"
                                value={inputs[item.key] ?? ""}
                                data-testid="stock-input"
                                onChange={(event) => setInputs({ ...inputs, [item.key]: event.target.value.replace(/[^0-9.,]/g, "") })}
                            />
                        </label>
                        <button type="button" onClick={() => save(item)} data-testid="stock-save" className={`${bigButton} mt-2 w-full bg-feuille-sauge text-white`}>
                            Enregistrer
                        </button>
                    </section>
                ))}
            </div>
        </PageFrame>
    );
};

export default StockPage;
