import React, { useCallback, useEffect, useState } from "react";
import { Copy, LinkBreak, PencilSimple, Plus, ShareNetwork } from "@phosphor-icons/react";
import { dayKey, formatLongDate } from "@gastonapp/shared/utils/sheet";
import { EMPTY_SITTER_FORM, lastSitterDay, SITTER_INTRO, SITTER_TEXT, sitterDraft, SitterForm, sitterProblem } from "@gastonapp/shared/utils/sitter";
import { apiErrorMessage } from "../../services/SheetService";
import { SitterLink, sitterService } from "../../services/SitterService";
import PageFrame, { bigButton, card, field, LoadError } from "../Comfort/PageFrame";

const primary = `${bigButton} w-full bg-feuille-sauge text-white`;
const outline = `${bigButton} w-full border-2 border-feuille-sauge text-feuille-sauge`;

const LinkForm: React.FC<{
    start: SitterForm;
    submit: React.ReactNode;
    onSave: (form: SitterForm) => Promise<void>;
    onCancel?: () => void;
}> = ({ start, submit, onSave, onCancel }) => {
    const [form, setForm] = useState(start);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        const problem = sitterProblem(form);
        setError(problem);
        if (problem) return;
        setBusy(true);
        try {
            await onSave(form);
        } catch (err) {
            setError(apiErrorMessage(err, "Le lien n'a pas pu être enregistré. Réessayez dans un moment."));
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} data-testid="sitter-form" className="space-y-3" noValidate>
            <label className="block text-base font-semibold">
                Pour qui ?
                <input
                    className={field}
                    value={form.label}
                    maxLength={60}
                    placeholder="La voisine, Mamie…"
                    data-testid="sitter-label"
                    onChange={(event) => setForm({ ...form, label: event.target.value })}
                />
            </label>
            <label className="block text-base font-semibold">
                Jour de votre retour
                <input
                    className={field}
                    type="date"
                    value={form.until ?? ""}
                    min={dayKey(new Date())}
                    max={lastSitterDay()}
                    data-testid="sitter-until"
                    onChange={(event) => setForm({ ...form, until: event.target.value })}
                />
            </label>
            <label className="block text-base font-semibold">
                Consignes (facultatif)
                <textarea
                    className={`${field} min-h-[96px]`}
                    value={form.instructions}
                    maxLength={2000}
                    placeholder="Où sont les croquettes, qui mange à part, qui appeler…"
                    data-testid="sitter-instructions"
                    onChange={(event) => setForm({ ...form, instructions: event.target.value })}
                />
            </label>
            {error && (
                <p role="alert" data-testid="sitter-error" className="text-lg font-semibold text-feuille-danger">
                    {error}
                </p>
            )}
            <button type="submit" disabled={busy} data-testid="sitter-save" className={primary}>
                {submit}
            </button>
            {onCancel && (
                <button type="button" onClick={onCancel} className={outline}>
                    Annuler
                </button>
            )}
        </form>
    );
};

/** Les liens à envoyer à la personne qui remplace le foyer : créer, prolonger, couper. */
const SitterLinksPage: React.FC = () => {
    const [links, setLinks] = useState<SitterLink[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [creating, setCreating] = useState(false);
    const [editing, setEditing] = useState<number | null>(null);
    const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            setLinks(await sitterService.links());
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const create = async (form: SitterForm) => {
        const link = await sitterService.create(sitterDraft(form));
        setLinks((current) => [link, ...(current ?? [])]);
        setCreating(false);
        setMessage({ text: "Le lien est prêt. Envoyez-le par message." });
    };

    const update = async (id: number, form: SitterForm) => {
        const saved = await sitterService.update(id, sitterDraft(form));
        setLinks((current) => (current ?? []).map((link) => (link.id === id ? saved : link)));
        setEditing(null);
        setMessage({ text: "C'est enregistré. Le lien reste le même." });
    };

    const attempt = async (work: () => Promise<void>, problem: string) => {
        setMessage(null);
        try {
            await work();
        } catch (err) {
            // La personne a refermé la fenêtre de partage.
            if ((err as { name?: string } | null)?.name !== "AbortError") setMessage({ text: problem, failed: true });
        }
    };

    const revoke = (link: SitterLink) =>
        attempt(async () => {
            await sitterService.revoke(link.id);
            setLinks((current) => (current ?? []).filter(({ id }) => id !== link.id));
            setMessage({ text: "Le lien est coupé. Il n'ouvre plus la feuille." });
        }, "Le lien n'a pas pu être coupé. Il s'ouvre encore : réessayez.");

    const copy = (link: SitterLink) =>
        attempt(async () => {
            await navigator.clipboard.writeText(link.url);
            setMessage({ text: "Lien copié. Collez-le dans un message." });
        }, "La copie n'a pas marché. Sélectionnez le lien pour le copier.");

    const share = (link: SitterLink) =>
        attempt(() => navigator.share({ title: "Gaston", text: SITTER_TEXT, url: link.url }), "L'envoi n'a pas pu s'ouvrir. Copiez le lien.");

    const formOpen = creating || links?.length === 0;

    return (
        <PageFrame title="En votre absence" testId="absence-page">
            <p className="mb-3 text-lg text-feuille-muted">{SITTER_INTRO}</p>

            {failed && <LoadError onRetry={load} what="La liste des liens" />}

            {message && (
                <p
                    role={message.failed ? "alert" : "status"}
                    data-testid="absence-message"
                    className={`mb-3 rounded-xl p-3 text-lg font-semibold ${
                        message.failed ? "border-2 border-feuille-danger bg-feuille-danger-soft text-feuille-danger" : "bg-feuille-sauge-soft text-feuille-sauge"
                    }`}
                >
                    {message.text}
                </p>
            )}

            {links?.map((link) => (
                <section key={link.id} className={`${card} mb-3`} data-testid="sitter-link" data-label={link.label}>
                    {editing === link.id ? (
                        <LinkForm
                            start={{ label: link.label, until: link.until, instructions: link.instructions ?? "" }}
                            submit="Enregistrer"
                            onSave={(form) => update(link.id, form)}
                            onCancel={() => setEditing(null)}
                        />
                    ) : (
                        <>
                            <h2 className="break-words text-xl font-bold">{link.label}</h2>
                            <p className="text-lg text-feuille-muted">Le lien marche jusqu&apos;au {formatLongDate(link.until)} au soir.</p>
                            {link.instructions && <p className="mt-2 whitespace-pre-line break-words text-lg">{link.instructions}</p>}
                            <p className="mt-2 break-all rounded-xl border-2 border-feuille-line bg-white p-3 text-base font-semibold" data-testid="sitter-url">
                                {link.url}
                            </p>
                            <div className="mt-3 space-y-2">
                                {typeof navigator.share === "function" && (
                                    <button type="button" onClick={() => share(link)} className={primary}>
                                        <ShareNetwork size={22} weight="bold" aria-hidden="true" /> Envoyer le lien
                                    </button>
                                )}
                                <button type="button" onClick={() => copy(link)} data-testid="sitter-copy" className={outline}>
                                    <Copy size={22} weight="bold" aria-hidden="true" /> Copier le lien
                                </button>
                                <button type="button" onClick={() => setEditing(link.id)} data-testid="sitter-edit" className={outline}>
                                    <PencilSimple size={22} weight="bold" aria-hidden="true" /> Modifier
                                </button>
                                <button type="button" onClick={() => revoke(link)} data-testid="sitter-revoke" className={`${bigButton} w-full border-2 border-feuille-danger text-feuille-danger`}>
                                    <LinkBreak size={22} weight="bold" aria-hidden="true" /> Couper ce lien
                                </button>
                            </div>
                        </>
                    )}
                </section>
            ))}

            {links && formOpen && (
                <section className={card}>
                    <h2 className="mb-2 text-xl font-bold">Préparer un lien</h2>
                    <LinkForm start={EMPTY_SITTER_FORM} submit="Créer le lien" onSave={create} onCancel={creating ? () => setCreating(false) : undefined} />
                </section>
            )}
            {links && !formOpen && (
                <button type="button" onClick={() => setCreating(true)} data-testid="sitter-new" className={outline}>
                    <Plus size={22} weight="bold" aria-hidden="true" /> Préparer un autre lien
                </button>
            )}
        </PageFrame>
    );
};

export default SitterLinksPage;
