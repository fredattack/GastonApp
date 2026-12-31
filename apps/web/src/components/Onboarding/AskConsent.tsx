import React, { useState } from "react";
import { Link } from "react-router-dom";
import { CONSENT_TEXTS, RECEIVER_TEXTS, RECEIVER_TITLE, VET_NOTICE } from "@gastonapp/shared/utils/assistant";
import BottomSheet from "../Sheet/BottomSheet";
import { link, muted, outline, Panel, primary } from "./bits";

/** Avant la première phrase : ce qui part, et à qui. Refuser ne ferme rien d'autre. */
const AskConsent: React.FC<{ onAccept: () => void; onRefuse: () => void }> = ({ onAccept, onRefuse }) => {
    const [who, setWho] = useState(false);
    return (
        <>
            <Panel tone="plain">
                {CONSENT_TEXTS.map((text) => (
                    <p key={text} className="text-lg">
                        {text}
                    </p>
                ))}
            </Panel>
            <p className={muted}>{VET_NOTICE}</p>
            <button type="button" className={link} onClick={() => setWho(true)}>
                {RECEIVER_TITLE}
            </button>
            <button type="button" className={primary} onClick={onAccept}>
                J&apos;accepte
            </button>
            <button type="button" className={outline} onClick={onRefuse}>
                Non merci, je remplis moi-même
            </button>
            {who && (
                <BottomSheet title={RECEIVER_TITLE} onClose={() => setWho(false)}>
                    <div className="space-y-3 pt-1 text-lg">
                        {RECEIVER_TEXTS.map((text) => (
                            <p key={text}>{text}</p>
                        ))}
                        <Link to="/privacy" className="inline-flex min-h-[44px] items-center font-semibold text-feuille-sauge underline">
                            Confidentialité
                        </Link>
                    </div>
                </BottomSheet>
            )}
        </>
    );
};

export default AskConsent;
