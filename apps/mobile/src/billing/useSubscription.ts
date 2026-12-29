import type { Subscription } from "@gastonapp/shared/types/subscription";
import { useEffect, useState } from "react";
import { subscriptionService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { useLoaded } from "@/api/useLoaded";
import type { Offer } from "./offer";
import { till } from "./till";

const read = () => subscriptionService.get();

export const canBuy = ({ state }: Subscription) => state === "trial" || state === "ended";

/** L'abonnement du foyer, les offres du magasin, et l'achat. */
export const useSubscription = () => {
    const { data, error, reload, replace } = useLoaded(read, "L'abonnement n'a pas pu être chargé.");
    const [offers, setOffers] = useState<Offer[] | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const billingId = data && canBuy(data) ? data.billing_id : null;

    useEffect(() => {
        if (!till || !billingId) return undefined;
        let current = true;
        till.offers(billingId)
            .then((found) => current && setOffers(found))
            .catch(() => current && setOffers([]));
        return () => {
            current = false;
        };
    }, [billingId]);

    const run = async (work: (id: string) => Promise<void>, fallback: string) => {
        if (!billingId || busy) return;
        setBusy(true);
        setMessage(null);
        setProblem(null);
        try {
            await work(billingId);
        } catch (failure) {
            setProblem(errorText(failure, fallback));
        } finally {
            setBusy(false);
        }
    };

    /** L'argent est peut-être déjà parti : si le serveur ne répond pas, on le dit sans parler d'échec. */
    const check = async (missing: string) => {
        try {
            const next = await subscriptionService.refresh();
            replace(next);
            setMessage(next.state === "active" ? "Merci ! L'abonnement est actif pour tout le foyer." : missing);
        } catch {
            setMessage("Le magasin a bien répondu. Gaston vérifie l'abonnement : revenez sur cette page dans quelques minutes. Ne payez pas une seconde fois.");
        }
    };

    const buy = (offer: Offer) =>
        run(async (id) => {
            let result;
            try {
                result = await till!.buy(id, offer.id);
            } catch {
                setProblem("L'achat n'a pas abouti. Si vous avez été débité, touchez « Restaurer un achat ».");
                return;
            }
            if (result === "pending") setMessage("Le paiement attend une validation. L'abonnement s'activera dès qu'il sera accepté.");
            if (result === "bought") await check("L'achat est fait. Son activation peut prendre quelques minutes.");
        }, "L'achat n'a pas abouti.");

    const restore = () =>
        run(async (id) => {
            try {
                await till!.restore(id);
            } catch {
                setProblem("Le magasin n'a pas répondu. Réessayez dans un moment.");
                return;
            }
            await check("Aucun abonnement en cours n'a été trouvé avec ce compte Apple ou Google.");
        }, "La restauration n'a pas abouti.");

    return { data, error, reload, offers, busy, message, problem, buy, restore, hasTill: !!till };
};
