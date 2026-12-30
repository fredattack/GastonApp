import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { leavingWarning } from "@gastonapp/shared/utils/household";
import { useAuthContext } from "../../contexts/AuthContext";
import { householdService, JoinPreview } from "../../services/HouseholdService";
import { apiErrorMessage, isNetworkError } from "../../services/SheetService";
import { clearSheetStore } from "../../utils/sheetStore";

const input =
    "mt-1 block min-h-[52px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none";
const primary =
    "min-h-[56px] w-full rounded-full bg-feuille-sauge px-5 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-60";

type State = "loading" | "ready" | "invalid" | "offline";

/**
 * Rejoindre un foyer depuis un lien reçu par message : en moins d'une minute,
 * que la personne ait déjà un compte ou non.
 */
const JoinPage: React.FC = () => {
    const { token = "" } = useParams();
    const { user, loading: authLoading, register } = useAuthContext();
    const [state, setState] = useState<State>("loading");
    const [preview, setPreview] = useState<JoinPreview | null>(null);
    const [form, setForm] = useState({ name: "", email: "", password: "" });
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    /** Ce que la personne perdrait en changeant de foyer ; undefined tant qu'on ne le sait pas. */
    const [warning, setWarning] = useState<string | null | undefined>(undefined);
    const userId = user?.id;

    useEffect(() => {
        let alive = true;
        householdService
            .preview(token)
            .then((data) => {
                if (!alive) return;
                setPreview(data);
                setState("ready");
            })
            .catch((err) => alive && setState(isNetworkError(err) ? "offline" : "invalid"));
        return () => {
            alive = false;
        };
    }, [token]);

    useEffect(() => {
        if (userId === undefined) return undefined;
        let alive = true;
        householdService
            .leaving()
            .catch(() => null)
            .then((leaving) => alive && setWarning(leavingWarning(leaving)));
        return () => {
            alive = false;
        };
    }, [userId]);

    const enter = () => {
        clearSheetStore();
        window.location.assign("/");
    };

    const joinWithAccount = async () => {
        setBusy(true);
        setError(null);
        try {
            await householdService.join(token);
            enter();
        } catch (err) {
            setError(apiErrorMessage(err, "Impossible de rejoindre ce foyer pour l'instant."));
            setBusy(false);
        }
    };

    const joinWithoutAccount = async (event: React.FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await register({
                name: form.name.trim(),
                email: form.email.trim(),
                password: form.password,
                password_confirmation: form.password,
                join_token: token,
            });
            enter();
        } catch (err) {
            setError(apiErrorMessage(err, "L'inscription n'a pas abouti. Vérifiez les champs."));
            setBusy(false);
        }
    };

    const family = preview?.family_name ?? "ce foyer";

    return (
        <div className="flex min-h-[100dvh] items-start justify-center bg-feuille-bg p-4 text-feuille-ink sm:items-center" data-testid="join-page" data-state={state}>
            <div className="w-full max-w-md rounded-3xl border border-feuille-line bg-feuille-surface p-5">
                <p className="text-xl font-bold text-feuille-sauge">Gaston</p>

                {(state === "loading" || authLoading) && (
                    <p className="mt-4 text-lg" aria-busy="true">Ouverture de l&apos;invitation…</p>
                )}

                {state === "invalid" && (
                    <div role="alert" data-testid="join-invalid">
                        <h1 className="mt-3 text-2xl font-bold">Ce lien n&apos;est plus valable</h1>
                        <p className="mt-2 text-lg">
                            Demandez un nouveau lien à la personne qui vous l&apos;a envoyé.
                        </p>
                    </div>
                )}

                {state === "offline" && (
                    <div role="alert" data-testid="join-offline">
                        <h1 className="mt-3 text-2xl font-bold">Pas de réseau</h1>
                        <p className="mt-2 text-lg">Impossible d&apos;ouvrir l&apos;invitation pour l&apos;instant. Réessayez dans un moment.</p>
                    </div>
                )}

                {state === "ready" && !authLoading && (
                    <>
                        <h1 className="mt-3 text-2xl font-bold leading-tight" data-testid="join-title">
                            {preview?.invited_by
                                ? `${preview.invited_by} vous invite à rejoindre « ${family} »`
                                : `Rejoindre « ${family} »`}
                        </h1>
                        <p className="mt-2 text-lg text-feuille-muted">
                            Vous verrez les repas, les soins et le calendrier des animaux, et
                            pourrez dire quand c&apos;est fait.
                        </p>

                        {error && (
                            <p role="alert" data-testid="join-error" className="mt-3 rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                                {error}
                            </p>
                        )}

                        {user ? (
                            <div className="mt-4">
                                <p className="mb-3 text-lg">
                                    Vous êtes connecté en tant que <strong>{user.name}</strong>.
                                </p>
                                {preview?.already_in ? (
                                    <>
                                        <p className="mb-3 text-lg font-semibold" data-testid="join-already-in">
                                            Vous faites déjà partie de ce foyer.
                                        </p>
                                        <Link to="/" className={`${primary} flex items-center justify-center`}>
                                            Ouvrir Gaston
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        {warning && (
                                            <p role="alert" data-testid="join-warning" className="mb-3 rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                                                {warning}
                                            </p>
                                        )}
                                        <Link to="/" data-testid="join-refuse" className={`mb-2 flex items-center justify-center ${warning ? primary : "min-h-[48px] text-lg font-semibold text-feuille-sauge underline"}`}>
                                            {warning ? "Garder mon foyer" : "Non merci"}
                                        </Link>
                                        <button
                                            type="button"
                                            className={warning ? "min-h-[56px] w-full rounded-full border-2 border-feuille-danger px-5 text-lg font-bold text-feuille-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-danger focus-visible:ring-offset-2 disabled:opacity-60" : primary}
                                            disabled={busy || warning === undefined}
                                            onClick={joinWithAccount}
                                            data-testid="join-confirm"
                                        >
                                            {warning ? "Quitter mon foyer et rejoindre celui-ci" : "Rejoindre ce foyer"}
                                        </button>
                                    </>
                                )}
                            </div>
                        ) : (
                            <form onSubmit={joinWithoutAccount} className="mt-4 space-y-3" noValidate>
                                <label className="block text-base font-semibold">
                                    Votre prénom
                                    <input className={input} value={form.name} autoComplete="given-name" data-testid="join-name"
                                        onChange={(event) => setForm({ ...form, name: event.target.value })} />
                                </label>
                                <label className="block text-base font-semibold">
                                    Votre adresse e-mail
                                    <input className={input} type="email" inputMode="email" value={form.email} autoComplete="email" data-testid="join-email"
                                        onChange={(event) => setForm({ ...form, email: event.target.value })} />
                                </label>
                                <label className="block text-base font-semibold">
                                    Un mot de passe (8 caractères au moins)
                                    <input className={input} type="password" value={form.password} autoComplete="new-password" data-testid="join-password"
                                        onChange={(event) => setForm({ ...form, password: event.target.value })} />
                                </label>
                                <button type="submit" className={primary} disabled={busy} data-testid="join-submit">
                                    Rejoindre le foyer
                                </button>
                                <Link
                                    to={`/login?retour=${encodeURIComponent(`/rejoindre/${token}`)}`}
                                    data-testid="join-login"
                                    className="flex min-h-[48px] items-center justify-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                                >
                                    J&apos;ai déjà un compte
                                </Link>
                            </form>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default JoinPage;
