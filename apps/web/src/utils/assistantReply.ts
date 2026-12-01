export const NOTHING_NOTED = "Rien n'a été noté.";

const CLAIMS_DONE =
    /c['’]est (bien )?(noté|fait|enregistré)|j['’]ai (bien )?(noté|marqué|coché|enregistré|mis à jour|programmé|ajouté|modifié|changé|planifié)|(a|ont) (bien )?été (nourri|nourrie|nourris|nourries|marqué|marqués|coché|cochés|noté|notés|enregistré|enregistrés|ajouté|ajoutés|mis à jour)/i;

export const claimsDone = (text: string): boolean =>
    CLAIMS_DONE.test(text.split(NOTHING_NOTED).join(""));

const honest = (...candidates: Array<string | undefined | null>): string =>
    candidates.find(
        (text): text is string => !!text && text.trim() !== "" && !claimsDone(text),
    ) ?? "";

const nothingNoted = (why: string): string => {
    const reason = why.trim();
    if (reason.startsWith(NOTHING_NOTED)) return reason;
    return reason === "" ? NOTHING_NOTED : `${NOTHING_NOTED} ${reason}`;
};

export const replyWhenNothingDone = (
    data: Partial<AIResponse> | undefined,
    fallback: string,
): string => {
    if (data?.status === "needs_confirmation") {
        return (
            honest(data.confirmationNeeded?.message, data.conversationResponse) ||
            "Confirmez-vous ce changement ?"
        );
    }
    if (data?.status === "needs_clarification") {
        return nothingNoted(
            honest(
                data.message,
                data.confirmationNeeded?.question,
                data.conversationResponse,
            ) || "Pouvez-vous préciser ?",
        );
    }
    const factual = data?.message?.startsWith(NOTHING_NOTED) ? data.message : undefined;
    return nothingNoted(
        honest(factual, data?.conversationResponse, data?.message) || fallback,
    );
};
