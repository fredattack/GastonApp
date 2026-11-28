import { describe, expect, it } from "vitest";
import {
    applyPending,
    enqueue,
    PendingAction,
    pendingKeys,
} from "../../utils/sheetStore";
import { makeSheet } from "./fixtures";

const check = (lineId: number, meal: number): PendingAction => ({
    kind: "check",
    line_id: lineId,
    meal,
    date: "2026-11-28",
    checked_at: "2026-11-28T07:40:00+01:00",
    by: "Alex",
});

describe("file d'attente sans réseau", () => {
    it("ne garde jamais deux fois la même coche", () => {
        const queue = enqueue(enqueue([], check(2, 1)), check(2, 1));
        expect(queue).toHaveLength(1);
    });

    it("annule une coche en attente quand on la décoche", () => {
        const queue = enqueue(enqueue([], check(2, 1)), {
            kind: "uncheck", line_id: 2, meal: 1, date: "2026-11-28",
        });
        expect(queue).toEqual([]);
    });

    it("fusionne deux modifications de la même ligne", () => {
        let queue = enqueue([], { kind: "update", line_id: 3, patch: { quantity_per_meal: 380 } });
        queue = enqueue(queue, { kind: "update", line_id: 3, patch: { quantity_per_meal: 365, note: "Séparer" } });
        expect(queue).toEqual([
            { kind: "update", line_id: 3, patch: { quantity_per_meal: 365, note: "Séparer" } },
        ]);
    });

    it("ne fusionne jamais avec un geste déjà parti vers le serveur", () => {
        const sent: PendingAction = { kind: "update", line_id: 3, patch: { quantity_per_meal: 365 } };
        const queue = enqueue([sent], { kind: "update", line_id: 3, patch: { note: "Séparer" } }, sent);
        expect(queue).toEqual([sent, { kind: "update", line_id: 3, patch: { note: "Séparer" } }]);

        const sentCheck = check(2, 1);
        const afterUncheck = enqueue([sentCheck], { kind: "uncheck", line_id: 2, meal: 1, date: "2026-11-28" }, sentCheck);
        expect(afterUncheck).toHaveLength(2);
    });

    it("montre tout de suite les gestes en attente et recalcule les totaux", () => {
        const sheet = applyPending(makeSheet(), [
            { kind: "update", line_id: 3, patch: { quantity_per_meal: 380 } },
            check(2, 1),
        ]);
        expect(sheet.totals.dur).toBe(1140);
        expect(sheet.lines[1].meals[0].check?.by).toBe("Alex");
        expect(sheet.lines[2].daily_quantity).toBe(760);
    });

    it("n'applique pas une coche d'un autre jour à la feuille affichée", () => {
        const other = { ...check(2, 1), date: "2026-11-27" } as PendingAction;
        expect(applyPending(makeSheet(), [other]).lines[1].meals[0].check).toBeNull();
    });

    it("signale ce qui attend encore d'être envoyé", () => {
        const keys = pendingKeys([
            check(2, 1),
            { kind: "update", line_id: 3, patch: { quantity_per_meal: 380 } },
        ]);
        expect(keys.has("check:2:1")).toBe(true);
        expect(keys.has("line:3")).toBe(true);
    });
});
