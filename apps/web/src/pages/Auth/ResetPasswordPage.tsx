import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authService } from "../../services/AuthService";
import { apiErrorMessage, isNetworkError } from "../../services/SheetService";

const ResetPasswordPage: React.FC = () => {
    const [params] = useSearchParams();
    const [password, setPassword] = useState("");
    const [show, setShow] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError(null);
        if (password.length < 8) return setError("Le mot de passe doit faire au moins 8 caractères.");
        setBusy(true);
        try {
            setDone(
                await authService.resetPassword({
                    token: params.get("token") ?? "",
                    email: params.get("email") ?? "",
                    password,
                    password_confirmation: password,
                }),
            );
        } catch (err) {
            setError(
                isNetworkError(err)
                    ? "Pas de réseau. Réessayez dans un moment."
                    : apiErrorMessage(err, "Le mot de passe n'a pas changé. Réessayez dans un moment."),
            );
        }
        setBusy(false);
        return undefined;
    };

    return (
        <div className="flex min-h-[100dvh] items-start justify-center bg-feuille-bg p-4 text-feuille-ink sm:items-center" data-testid="reset-page">
            <div className="w-full max-w-md rounded-3xl border border-feuille-line bg-feuille-surface p-5">
                <p className="text-xl font-bold text-feuille-sauge">Gaston</p>
                <h1 className="mt-2 text-2xl font-bold leading-tight">Choisir un nouveau mot de passe</h1>

                {error && (
                    <p role="alert" data-testid="reset-error" className="mt-3 rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                        {error}
                    </p>
                )}

                {done ? (
                    <p role="status" data-testid="reset-done" className="mt-3 rounded-xl bg-feuille-sauge-soft p-3 text-lg font-semibold text-feuille-sauge">
                        {done}
                    </p>
                ) : (
                    <form onSubmit={submit} noValidate className="mt-4 space-y-3">
                        <label className="block text-base font-semibold">
                            Nouveau mot de passe (8 caractères au moins)
                            <input
                                className="mt-1 block min-h-[52px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink focus:border-feuille-sauge focus:outline-none"
                                name="password" type={show ? "text" : "password"} autoComplete="new-password" value={password}
                                onChange={(event) => setPassword(event.target.value)}
                            />
                        </label>
                        <button type="button" aria-pressed={show} onClick={() => setShow(!show)}
                            className="flex min-h-[44px] items-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge">
                            {show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                        </button>
                        <button type="submit" disabled={busy}
                            className="min-h-[56px] w-full rounded-full bg-feuille-sauge px-5 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-60">
                            Changer le mot de passe
                        </button>
                    </form>
                )}

                <Link to={done ? "/login" : "/mot-de-passe-oublie"} className="mt-2 flex min-h-[48px] items-center justify-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge">
                    {done ? "Se connecter" : "Demander un nouveau lien"}
                </Link>
            </div>
        </div>
    );
};

export default ResetPasswordPage;
