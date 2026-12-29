import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    Copy,
    LinkBreak,
    ShareNetwork,
    UserCircle,
} from "@phosphor-icons/react";
import { formatLongDate } from "@gastonapp/shared/utils/sheet";
import SubscriptionCard from "./SubscriptionCard";
import {
    Household,
    householdService,
    JoinLink,
    joinUrl,
} from "../../services/HouseholdService";

const button =
    "flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 text-lg font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2";

/** Le foyer : qui en fait partie, et le lien à envoyer pour inviter quelqu'un. */
const HouseholdPage: React.FC = () => {
    const [household, setHousehold] = useState<Household | null>(null);
    const [link, setLink] = useState<JoinLink | null>(null);
    const [failed, setFailed] = useState(false);
    const [message, setMessage] = useState<string | null>(null);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            setHousehold(await householdService.get());
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const guard = async (work: () => Promise<void>) => {
        try {
            await work();
        } catch {
            setMessage("Pas de réseau pour l'instant. Réessayez dans un moment.");
        }
    };

    const invite = () =>
        guard(async () => {
            setLink(await householdService.joinLink());
            setMessage(null);
        });

    const copy = () =>
        guard(async () => {
            if (!link) return;
            await navigator.clipboard.writeText(joinUrl(link.token));
            setMessage("Lien copié. Collez-le dans un message.");
        });

    const share = () =>
        guard(async () => {
            if (!link) return;
            await navigator.share({
                title: "Gaston",
                text: "Rejoins notre foyer sur Gaston pour suivre nos animaux : repas, soins et rendez-vous.",
                url: joinUrl(link.token),
            });
        });

    const revoke = () =>
        guard(async () => {
            await householdService.revokeJoinLink();
            setLink(null);
            setMessage("Le lien est coupé. Il ne permet plus de rejoindre le foyer.");
        });

    return (
        <div
            className="mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto p-3"
            data-testid="household-page"
        >
            <Link
                to="/plus"
                className="inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
            >
                <ArrowLeft size={20} aria-hidden="true" /> Plus
            </Link>
            <h1 className="mb-3 text-2xl font-bold">Mon foyer</h1>

            {failed && (
                <div
                    role="alert"
                    data-testid="household-error"
                    className="rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-4 text-lg"
                >
                    Le foyer n&apos;a pas pu être chargé.
                    <button type="button" onClick={load} className={`${button} mt-3 bg-feuille-sauge text-white`}>
                        Réessayer
                    </button>
                </div>
            )}

            {household && (
                <>
                    <section className="rounded-2xl border border-feuille-line bg-feuille-surface p-4">
                        <h2 className="text-xl font-bold" data-testid="household-name">
                            {household.name ?? "Mon foyer"}
                        </h2>
                        <ul className="mt-2 divide-y divide-feuille-line" data-testid="household-members">
                            {household.members.map((member) => (
                                <li key={member.id} className="flex min-h-[52px] items-center gap-3 text-lg">
                                    <UserCircle size={32} className="text-feuille-sauge" aria-hidden="true" />
                                    <span className="font-semibold">{member.name}</span>
                                    {member.is_me && <span className="text-feuille-muted">(vous)</span>}
                                </li>
                            ))}
                        </ul>
                    </section>

                    <SubscriptionCard />

                    <section className="mt-3 rounded-2xl border border-feuille-line bg-feuille-surface p-4">
                        <h2 className="text-xl font-bold">Inviter quelqu&apos;un</h2>
                        <p className="mt-1 text-lg text-feuille-muted">
                            Envoyez un lien par message. La personne l&apos;ouvre, donne son
                            prénom, et voit les mêmes animaux, repas et soins que vous.
                        </p>

                        {!link ? (
                            <button
                                type="button"
                                onClick={invite}
                                data-testid="household-invite"
                                className={`${button} mt-3 w-full bg-feuille-sauge text-white`}
                            >
                                <ShareNetwork size={22} weight="bold" aria-hidden="true" />
                                Inviter par un lien
                            </button>
                        ) : (
                            <div className="mt-3 space-y-2" data-testid="household-link">
                                <p
                                    className="break-all rounded-xl border-2 border-feuille-line bg-white p-3 text-base font-semibold"
                                    data-testid="household-link-url"
                                >
                                    {joinUrl(link.token)}
                                </p>
                                <p className="text-base text-feuille-muted">
                                    Valable jusqu&apos;au {formatLongDate(link.expires_at)}.
                                </p>
                                {typeof navigator.share === "function" && (
                                    <button type="button" onClick={share} data-testid="household-share" className={`${button} w-full bg-feuille-sauge text-white`}>
                                        <ShareNetwork size={22} weight="bold" aria-hidden="true" />
                                        Envoyer le lien
                                    </button>
                                )}
                                <button type="button" onClick={copy} data-testid="household-copy" className={`${button} w-full border-2 border-feuille-sauge text-feuille-sauge`}>
                                    <Copy size={22} weight="bold" aria-hidden="true" />
                                    Copier le lien
                                </button>
                                <button type="button" onClick={revoke} data-testid="household-revoke" className={`${button} w-full border-2 border-feuille-danger text-feuille-danger`}>
                                    <LinkBreak size={22} weight="bold" aria-hidden="true" />
                                    Couper ce lien
                                </button>
                            </div>
                        )}

                        {message && (
                            <p role="status" data-testid="household-message" className="mt-3 rounded-xl bg-feuille-sauge-soft p-3 text-lg font-semibold text-feuille-sauge">
                                {message}
                            </p>
                        )}
                    </section>
                </>
            )}
        </div>
    );
};

export default HouseholdPage;
