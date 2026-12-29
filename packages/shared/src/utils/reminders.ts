import type { LeftoverProposal } from "../types/sheet";

/** « 14:10 » lu dans une date ISO avec décalage, sans passer par le fuseau du navigateur. */
export const clockOf = (iso: string): string => iso.slice(11, 16);

export const atClock = (iso: string, clock: string): string =>
    `${iso.slice(0, 10)}T${clock}:00${iso.slice(19) || "+00:00"}`;

export const proposalIn = (result: unknown): LeftoverProposal | null => {
    if (!result || typeof result !== "object") return null;
    const record = result as Record<string, unknown>;
    if (record.leftoverReminder && typeof record.leftoverReminder === "object") {
        return record.leftoverReminder as LeftoverProposal;
    }
    if (Array.isArray(record.executed)) {
        for (const item of record.executed) {
            const found = proposalIn((item as { result?: unknown })?.result);
            if (found) return found;
        }
    }
    return null;
};
