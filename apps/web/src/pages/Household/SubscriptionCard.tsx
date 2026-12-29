import React, { useEffect, useState } from "react";
import type { Subscription } from "@gastonapp/shared/types/subscription";
import { ALWAYS_OPEN, subscriptionText } from "@gastonapp/shared/utils/subscription";
import { subscriptionService } from "../../services/HouseholdService";

/** Où en est l'abonnement du foyer. Il s'achète dans l'application ; tant que rien n'est vendu, la carte n'existe pas. */
const SubscriptionCard: React.FC = () => {
    const [subscription, setSubscription] = useState<Subscription | null>(null);

    useEffect(() => {
        subscriptionService
            .get()
            .then(setSubscription)
            .catch(() => undefined);
    }, []);

    if (!subscription?.selling) return null;

    return (
        <section className="mt-3 rounded-2xl border border-feuille-line bg-feuille-surface p-4" data-testid="household-subscription">
            <h2 className="text-xl font-bold">Abonnement</h2>
            <p className="mt-1 text-lg">{subscriptionText(subscription)}</p>
            {(subscription.state === "trial" || subscription.state === "ended") && (
                <p className="mt-1 text-lg text-feuille-muted">
                    {ALWAYS_OPEN} L&apos;abonnement se prend dans l&apos;application Gaston, sur téléphone : « Plus », puis « Abonnement ».
                </p>
            )}
            {subscription.management_url && (
                <a
                    href={subscription.management_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 flex min-h-[52px] items-center justify-center rounded-full border-2 border-feuille-sauge px-5 text-lg font-bold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    Gérer ou arrêter l&apos;abonnement
                </a>
            )}
        </section>
    );
};

export default SubscriptionCard;
