import React, { useState } from "react";
import { DELETION_KEEPS_PAYING } from "@gastonapp/shared/utils/subscription";
import { SignOut, Trash, Warning } from "@phosphor-icons/react";
import axiosClient from "../../providers/apiClientProvider/axiosClient";
import { useAuthContext } from "../../contexts/AuthContext";
import { subscriptionService } from "../../services/HouseholdService";
import { apiErrorMessage, isNetworkError } from "../../services/SheetService";
import { clearSheetStore } from "../../utils/sheetStore";
import PageFrame, { bigButton, card, field } from "../Comfort/PageFrame";

type Target = "account" | "household";

const forgetDevice = (): void => {
    clearSheetStore();
    ["auth_token", "auth_user_id", "auth_user"].forEach((key) => localStorage.removeItem(key));
};

const AccountPage: React.FC = () => {
    const { user, logout } = useAuthContext();
    const [target, setTarget] = useState<Target | null>(null);
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [paying, setPaying] = useState(false);
    const isHead = user?.family_role === "master";

    const open = (next: Target) => {
        setTarget(next);
        setPassword("");
        setError(null);
        subscriptionService
            .get()
            .then(({ mine, will_renew }) => setPaying(mine && will_renew))
            .catch(() => undefined);
    };

    const confirm = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!target) return;
        setBusy(true);
        setError(null);
        try {
            await axiosClient.delete(target === "account" ? "/auth/account" : "/family", { data: { password } });
            forgetDevice();
            window.location.assign(`/login?adieu=${target === "account" ? "compte" : "foyer"}`);
        } catch (err) {
            setError(
                isNetworkError(err)
                    ? "Pas de réseau. Rien n'a été supprimé."
                    : apiErrorMessage(err, "La suppression n'a pas abouti. Rien n'a été supprimé."),
            );
            setBusy(false);
        }
    };

    const signOut = async () => {
        await logout();
        clearSheetStore();
        window.location.assign("/login");
    };

    return (
        <PageFrame title="Mon compte" testId="account-page">
            <section className={card}>
                <p className="text-xl font-bold" data-testid="account-name">{user?.name}</p>
                <p className="break-all text-lg text-feuille-muted" data-testid="account-email">{user?.email}</p>
                {user?.created_at && (
                    <p className="text-base text-feuille-muted" data-testid="account-since">
                        Membre depuis le{" "}
                        {new Date(user.created_at).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" })}
                    </p>
                )}
                <button type="button" onClick={signOut} data-testid="account-logout" className={`${bigButton} mt-3 w-full border-2 border-feuille-sauge text-feuille-sauge`}>
                    <SignOut size={22} weight="bold" aria-hidden="true" /> Se déconnecter
                </button>
            </section>

            <section className={`${card} mt-3`}>
                <h2 className="text-xl font-bold">Supprimer</h2>
                <p className="mt-1 text-lg text-feuille-muted">
                    Supprimer votre compte ne retire pas la feuille aux autres personnes du foyer.
                    {isHead && " Supprimer le foyer efface la feuille, les animaux et l'historique pour tout le monde."}
                </p>
                <button type="button" onClick={() => open("account")} data-testid="account-delete" className={`${bigButton} mt-3 w-full border-2 border-feuille-danger text-feuille-danger`}>
                    <Trash size={22} weight="bold" aria-hidden="true" /> Supprimer mon compte
                </button>
                {isHead && (
                    <button type="button" onClick={() => open("household")} data-testid="household-delete" className={`${bigButton} mt-2 w-full border-2 border-feuille-danger text-feuille-danger`}>
                        <Trash size={22} weight="bold" aria-hidden="true" /> Supprimer le foyer et ses données
                    </button>
                )}
            </section>

            <section className={`${card} mt-3`}>
                <h2 className="text-xl font-bold">Informations légales</h2>
                <ul className="mt-1 text-lg">
                    <li>
                        <a href="/cgu" data-testid="account-cgu-link" className="flex min-h-[44px] items-center font-semibold text-feuille-sauge underline">
                            Conditions générales d'utilisation
                        </a>
                    </li>
                    <li>
                        <a href="/privacy" data-testid="account-privacy-link" className="flex min-h-[44px] items-center font-semibold text-feuille-sauge underline">
                            Politique de confidentialité
                        </a>
                    </li>
                </ul>
            </section>

            {target && (
                <form onSubmit={confirm} noValidate data-testid="delete-confirm" className="mt-3 rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-4">
                    <h2 className="flex items-center gap-2 text-xl font-bold text-feuille-danger">
                        <Warning size={26} weight="bold" aria-hidden="true" />
                        {target === "account" ? "Supprimer mon compte ?" : "Supprimer tout le foyer ?"}
                    </h2>
                    <p className="mt-1 text-lg">
                        {target === "account"
                            ? "Votre compte sera supprimé pour de bon. Si vous êtes la seule personne du foyer, la feuille sera supprimée aussi."
                            : "La feuille, les animaux, les coches et l'historique seront supprimés pour de bon. Les autres personnes gardent leur compte, avec une feuille vide."}
                        {" "}Cette action ne peut pas être annulée.
                    </p>
                    {paying && <p role="alert" data-testid="delete-paying" className="mt-2 text-lg font-bold text-feuille-danger">{DELETION_KEEPS_PAYING}</p>}
                    <label className="mt-3 block text-base font-semibold">
                        Votre mot de passe, pour confirmer
                        <input className={field} type="password" autoComplete="current-password" value={password} data-testid="delete-password" onChange={(event) => setPassword(event.target.value)} />
                    </label>
                    {error && (
                        <p role="alert" data-testid="delete-error" className="mt-2 text-lg font-bold text-feuille-danger">{error}</p>
                    )}
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <button type="button" onClick={() => setTarget(null)} data-testid="delete-cancel" className={`${bigButton} border-2 border-feuille-line bg-white text-feuille-ink`}>
                            Ne rien supprimer
                        </button>
                        <button type="submit" disabled={busy} data-testid="delete-submit" className={`${bigButton} bg-feuille-danger text-white`}>
                            Supprimer pour de bon
                        </button>
                    </div>
                </form>
            )}
        </PageFrame>
    );
};

export default AccountPage;
