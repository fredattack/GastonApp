import React, { useCallback, useEffect, useState } from "react";
import { Copy, LinkBreak, Plus, ShareNetwork } from "@phosphor-icons/react";
import { comfortService, SitterLink, sitterUrl } from "../../services/ComfortService";
import { apiErrorMessage } from "../../services/SheetService";
import PageFrame, { bigButton, card, field, LoadError } from "./PageFrame";

const Switch: React.FC<{ checked: boolean; onChange: (value: boolean) => void; label: string; testId: string }> = ({
    checked,
    onChange,
    label,
    testId,
}) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        data-testid={testId}
        onClick={() => onChange(!checked)}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 text-left text-lg font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
    >
        <span>{label}</span>
        <span aria-hidden="true" className={`relative h-8 w-14 flex-shrink-0 rounded-full ${checked ? "bg-feuille-sauge" : "bg-feuille-muted"}`}>
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${checked ? "left-7" : "left-1"}`} />
        </span>
    </button>
);

/**
 * Mode vacances : préparer la feuille du gardien avec ses consignes,
 * lui envoyer un lien sans compte, le couper au retour.
 */
const VacationPage: React.FC = () => {
    const [links, setLinks] = useState<SitterLink[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [label, setLabel] = useState("");
    const [instructions, setInstructions] = useState("");
    const [canCheck, setCanCheck] = useState(false);
    const [message, setMessage] = useState<{ text: string; tone: "info" | "error" } | null>(null);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            setLinks(await comfortService.sitterLinks());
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
        } catch (err) {
            setMessage({ text: apiErrorMessage(err, "Pas de réseau pour l'instant. Réessayez dans un moment."), tone: "error" });
        }
    };

    const create = (event: React.FormEvent) => {
        event.preventDefault();
        guard(async () => {
            const link = await comfortService.createSitterLink({
                label: label.trim(),
                can_check: canCheck,
                instructions: instructions.trim() === "" ? null : instructions.trim(),
            });
            setLinks((current) => [link, ...(current ?? [])]);
            setLabel("");
            setInstructions("");
            setCanCheck(false);
            setMessage({ text: `Le lien pour ${link.label} est prêt. Envoyez-le par message.`, tone: "info" });
        });
    };

    const update = (link: SitterLink, patch: Partial<SitterLink>) =>
        guard(async () => {
            const saved = await comfortService.updateSitterLink(link.id, patch);
            setLinks((current) => (current ?? []).map((item) => (item.id === saved.id ? saved : item)));
            setMessage({ text: "Enregistré.", tone: "info" });
        });

    const revoke = (link: SitterLink) =>
        guard(async () => {
            await comfortService.revokeSitterLink(link.id);
            setLinks((current) => (current ?? []).filter((item) => item.id !== link.id));
            setMessage({ text: `Le lien de ${link.label} est coupé.`, tone: "info" });
        });

    const copy = (link: SitterLink) =>
        guard(async () => {
            await navigator.clipboard.writeText(sitterUrl(link.token));
            setMessage({ text: "Lien copié. Collez-le dans un message.", tone: "info" });
        });

    const share = (link: SitterLink) =>
        guard(async () => {
            await navigator.share({ title: "Gaston", text: "La feuille de nourrissage pendant notre absence.", url: sitterUrl(link.token) });
        });

    return (
        <PageFrame title="Gardien et vacances" testId="vacation-page">
            <p className="mb-3 text-lg text-feuille-muted">
                Donnez la feuille à la personne qui garde les animaux : elle l&apos;ouvre par un lien, sans compte.
                Vous coupez le lien à votre retour.
            </p>

            {failed && <LoadError onRetry={load} what="La liste des liens" />}

            {message && (
                <p
                    role={message.tone === "error" ? "alert" : "status"}
                    data-testid="vacation-message"
                    className={`mb-3 rounded-xl p-3 text-lg font-semibold ${
                        message.tone === "error"
                            ? "border-2 border-feuille-danger bg-feuille-danger-soft text-feuille-danger"
                            : "bg-feuille-sauge-soft text-feuille-sauge"
                    }`}
                >
                    {message.text}
                </p>
            )}

            {links?.map((link) => (
                <section key={link.id} className={`${card} mb-3`} data-testid={`sitter-${link.id}`} data-label={link.label}>
                    <h2 className="text-xl font-bold">{link.label}</h2>
                    <p className="mt-1 break-all rounded-xl border-2 border-feuille-line bg-white p-3 text-base font-semibold" data-testid="sitter-url">
                        {sitterUrl(link.token)}
                    </p>
                    <label className="mt-3 block text-base font-semibold">
                        Consignes pour {link.label}
                        <textarea
                            className={`${field} min-h-[96px]`}
                            defaultValue={link.instructions ?? ""}
                            data-testid="sitter-instructions"
                            onBlur={(event) => {
                                const value = event.target.value.trim();
                                if (value !== (link.instructions ?? "")) update(link, { instructions: value === "" ? null : value });
                            }}
                        />
                    </label>
                    <Switch
                        checked={link.can_check}
                        onChange={(value) => update(link, { can_check: value })}
                        label="Peut cocher « c'est fait »"
                        testId="sitter-can-check"
                    />
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {typeof navigator.share === "function" && (
                            <button type="button" onClick={() => share(link)} className={`${bigButton} bg-feuille-sauge text-white`}>
                                <ShareNetwork size={22} weight="bold" aria-hidden="true" /> Envoyer le lien
                            </button>
                        )}
                        <button type="button" onClick={() => copy(link)} data-testid="sitter-copy" className={`${bigButton} border-2 border-feuille-sauge text-feuille-sauge`}>
                            <Copy size={22} weight="bold" aria-hidden="true" /> Copier le lien
                        </button>
                        <button type="button" onClick={() => revoke(link)} data-testid="sitter-revoke" className={`${bigButton} border-2 border-feuille-danger text-feuille-danger`}>
                            <LinkBreak size={22} weight="bold" aria-hidden="true" /> Couper ce lien
                        </button>
                    </div>
                </section>
            ))}

            {links && (
                <form onSubmit={create} className={card} data-testid="sitter-form" noValidate>
                    <h2 className="text-xl font-bold">Préparer un lien</h2>
                    <label className="mt-2 block text-base font-semibold">
                        Pour qui ?
                        <input className={field} value={label} maxLength={60} placeholder="La voisine, Mamie…" data-testid="sitter-label" onChange={(event) => setLabel(event.target.value)} />
                    </label>
                    <label className="mt-3 block text-base font-semibold">
                        Consignes (facultatif)
                        <textarea
                            className={`${field} min-h-[96px]`}
                            value={instructions}
                            maxLength={2000}
                            placeholder="Où sont les croquettes, qui mange à part, qui appeler…"
                            data-testid="sitter-new-instructions"
                            onChange={(event) => setInstructions(event.target.value)}
                        />
                    </label>
                    <Switch checked={canCheck} onChange={setCanCheck} label="Peut cocher « c'est fait »" testId="sitter-new-can-check" />
                    <button type="submit" data-testid="sitter-create" className={`${bigButton} mt-2 w-full bg-feuille-sauge text-white`}>
                        <Plus size={22} weight="bold" aria-hidden="true" /> Créer le lien
                    </button>
                </form>
            )}
        </PageFrame>
    );
};

export default VacationPage;
