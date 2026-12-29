import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthContext } from "../../contexts/AuthContext";
import { apiErrorMessage, isNetworkError } from "../../services/SheetService";

const input =
    "mt-1 block min-h-[52px] w-full rounded-xl border-2 border-feuille-line bg-white px-3 text-lg text-feuille-ink placeholder:text-feuille-muted focus:border-feuille-sauge focus:outline-none";

/**
 * Créer son foyer : trois champs, puis la feuille s'ouvre, prête à recevoir ses premières lignes.
 */
const RegisterPage: React.FC = () => {
    const navigate = useNavigate();
    const { register } = useAuthContext();
    const [form, setForm] = useState({ name: "", email: "", password: "" });
    const [show, setShow] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError(null);
        if (form.name.trim() === "") return setError("Indiquez votre prénom.");
        if (form.email.trim() === "") return setError("Indiquez votre adresse e-mail.");
        if (form.password.length < 8) return setError("Le mot de passe doit faire au moins 8 caractères.");
        setBusy(true);
        try {
            await register({
                name: form.name.trim(),
                email: form.email.trim(),
                password: form.password,
                password_confirmation: form.password,
            });
            navigate("/");
        } catch (err) {
            setError(
                isNetworkError(err)
                    ? "Pas de réseau. Réessayez dans un moment."
                    : apiErrorMessage(err, "L'inscription n'a pas abouti. Vérifiez les champs."),
            );
            setBusy(false);
        }
        return undefined;
    };

    return (
        <div className="flex min-h-[100dvh] items-start justify-center bg-feuille-bg p-4 text-feuille-ink sm:items-center" data-testid="register-page">
            <div className="w-full max-w-md rounded-3xl border border-feuille-line bg-feuille-surface p-5">
                <p className="text-xl font-bold text-feuille-sauge">Gaston</p>
                <h1 className="mt-2 text-2xl font-bold leading-tight">Créer votre foyer</h1>
                <p className="mt-1 text-lg text-feuille-muted">Repas, soins, rendez-vous, réserves : toute la maison voit ce qu&apos;il y a à faire et ce qui est déjà fait.</p>

                {error && (
                    <p role="alert" data-testid="register-error" className="mt-3 rounded-xl border-2 border-feuille-danger bg-feuille-danger-soft p-3 text-lg font-semibold text-feuille-danger">
                        {error}
                    </p>
                )}

                <form onSubmit={submit} noValidate className="mt-4 space-y-3">
                    <label className="block text-base font-semibold">
                        Votre prénom
                        <input className={input} name="name" autoComplete="given-name" value={form.name} data-testid="register-name"
                            onChange={(event) => setForm({ ...form, name: event.target.value })} />
                    </label>
                    <label className="block text-base font-semibold">
                        Votre adresse e-mail
                        <input className={input} name="email" type="email" inputMode="email" autoComplete="email" value={form.email} data-testid="register-email"
                            onChange={(event) => setForm({ ...form, email: event.target.value })} />
                    </label>
                    <label className="block text-base font-semibold">
                        Un mot de passe (8 caractères au moins)
                        <input className={input} name="password" type={show ? "text" : "password"} autoComplete="new-password" value={form.password} data-testid="register-password"
                            onChange={(event) => setForm({ ...form, password: event.target.value })} />
                    </label>
                    <button
                        type="button"
                        aria-pressed={show}
                        data-testid="register-show-password"
                        onClick={() => setShow(!show)}
                        className="flex min-h-[44px] items-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                    >
                        {show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    </button>
                    <button type="submit" disabled={busy} data-testid="register-submit"
                        className="min-h-[56px] w-full rounded-full bg-feuille-sauge px-5 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2 disabled:opacity-60">
                        Créer mon foyer
                    </button>
                </form>

                <Link to="/login" className="mt-2 flex min-h-[48px] items-center justify-center text-lg font-semibold text-feuille-sauge underline focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge">
                    J&apos;ai déjà un compte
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

export default RegisterPage;
