import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthContext } from "../../contexts/AuthContext";
import { apiErrorMessage, isNetworkError } from "../../services/SheetService";

const input =
    "mt-1 block min-h-[52px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none";

const FAREWELLS: Record<string, string> = {
    compte: "Votre compte est supprimé.",
    foyer: "Le foyer et toutes ses données sont supprimés.",
};

const LoginPage: React.FC = () => {
    const navigate = useNavigate();
    const { login } = useAuthContext();
    const [form, setForm] = useState({ email: "", password: "" });
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const params = new URLSearchParams(window.location.search);
    const farewell = FAREWELLS[params.get("adieu") ?? ""];

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError(null);
        setBusy(true);
        try {
            await login(form);
            const back = params.get("retour");
            navigate(back && back.startsWith("/") ? back : "/");
        } catch (err) {
            setError(
                isNetworkError(err)
                    ? "Pas de réseau. Réessayez dans un moment."
                    : apiErrorMessage(err, "La connexion n'a pas abouti."),
            );
            setBusy(false);
        }
    };

    return (
        <div className="flex min-h-[100dvh] items-start justify-center bg-feuille-bg p-4 text-feuille-ink sm:items-center" data-testid="login-page">
            <div className="w-full max-w-md rounded-3xl border border-feuille-line bg-feuille-surface p-5">
                <p className="text-xl font-bold text-feuille-sauge">Gaston</p>
                <h1 className="mt-2 text-2xl font-bold leading-tight">Se connecter</h1>

                {farewell && (
                    <p role="status" data-testid="login-farewell" className="mt-3 rounded-xl bg-feuille-sauge-soft p-3 text-lg font-semibold text-feuille-sauge">
                        {farewell}
                    </p>
                )}
                {error && (
                    <p role="alert" data-testid="login-error" className="mt-3 rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                        {error}
                    </p>
                )}

                <form onSubmit={submit} noValidate className="mt-4 space-y-3">
                    <label className="block text-base font-semibold">
                        Adresse e-mail
                        <input className={input} id="email" name="email" type="email" inputMode="email" autoComplete="email" value={form.email}
                            onChange={(event) => setForm({ ...form, email: event.target.value })} />
                    </label>
                    <label className="block text-base font-semibold">
                        Mot de passe
                        <input className={input} id="password" name="password" type="password" autoComplete="current-password" value={form.password}
                            onChange={(event) => setForm({ ...form, password: event.target.value })} />
                    </label>
                    <button type="submit" disabled={busy}
                        className="min-h-[56px] w-full rounded-full bg-feuille-sauge px-5 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-60">
                        Se connecter
                    </button>
                </form>

                <Link to="/mot-de-passe-oublie" data-testid="login-forgot" className="mt-2 flex min-h-[48px] items-center justify-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge">
                    Mot de passe oublié
                </Link>
                <Link to="/register" data-testid="login-register" className="mt-2 flex min-h-[48px] items-center justify-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge">
                    Créer la feuille de mon foyer
                </Link>
                <p className="mt-2 text-center text-base text-feuille-muted">
                    <Link to="/cgu" className="inline-flex min-h-[44px] items-center underline">Conditions d&apos;utilisation</Link>
                    {" · "}
                    <Link to="/privacy" className="inline-flex min-h-[44px] items-center underline">Confidentialité</Link>
                </p>
            </div>
        </div>
    );
};

export default LoginPage;
