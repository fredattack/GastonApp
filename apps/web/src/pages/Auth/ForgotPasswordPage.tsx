import React, { useState } from "react";
import { Link } from "react-router-dom";
import { authService } from "../../services/AuthService";
import { apiErrorMessage, isNetworkError } from "../../services/SheetService";

const ForgotPasswordPage: React.FC = () => {
    const [email, setEmail] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [sent, setSent] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError(null);
        setSent(null);
        setBusy(true);
        try {
            setSent(await authService.forgotPassword(email.trim()));
        } catch (err) {
            setError(
                isNetworkError(err)
                    ? "Pas de réseau. Réessayez dans un moment."
                    : apiErrorMessage(err, "La demande n'a pas abouti. Réessayez dans un moment."),
            );
        }
        setBusy(false);
    };

    return (
        <div className="flex min-h-[100dvh] items-start justify-center bg-feuille-bg p-4 text-feuille-ink sm:items-center" data-testid="forgot-page">
            <div className="w-full max-w-md rounded-3xl border border-feuille-line bg-feuille-surface p-5">
                <p className="text-xl font-bold text-feuille-sauge">Gaston</p>
                <h1 className="mt-2 text-2xl font-bold leading-tight">Mot de passe oublié</h1>
                <p className="mt-1 text-lg text-feuille-muted">Nous vous envoyons un lien pour en choisir un nouveau.</p>

                {sent && (
                    <p role="status" data-testid="forgot-sent" className="mt-3 rounded-xl bg-feuille-sauge-soft p-3 text-lg font-semibold text-feuille-sauge">
                        {sent}
                    </p>
                )}
                {error && (
                    <p role="alert" data-testid="forgot-error" className="mt-3 rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                        {error}
                    </p>
                )}

                <form onSubmit={submit} noValidate className="mt-4 space-y-3">
                    <label className="block text-base font-semibold">
                        Adresse e-mail
                        <input
                            className="mt-1 block min-h-[52px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink focus:border-feuille-sauge focus:outline-none"
                            name="email" type="email" inputMode="email" autoComplete="email" value={email}
                            onChange={(event) => setEmail(event.target.value)}
                        />
                    </label>
                    <button type="submit" disabled={busy}
                        className="min-h-[56px] w-full rounded-full bg-feuille-sauge px-5 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-60">
                        Recevoir le lien
                    </button>
                </form>

                <Link to="/login" className="mt-2 flex min-h-[48px] items-center justify-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge">
                    Revenir à la connexion
                </Link>
            </div>
        </div>
    );
};

export default ForgotPasswordPage;
