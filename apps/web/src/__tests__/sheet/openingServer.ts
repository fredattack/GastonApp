import type { Food, SheetLine } from "@gastonapp/shared/types/sheet";
import type { OpeningPlan, OpeningRequest, OpeningRow } from "@gastonapp/shared/utils/boxes";

const round2 = (value: number): number => Math.round(value * 100) / 100;

const inGrams = (quantity: number, unit: string): [number, string] => {
    const clean = unit.trim().toLowerCase();
    if (["", "g"].includes(clean)) return [quantity, "g"];
    if (clean === "kg") return [quantity * 1000, "g"];
    return [quantity, clean];
};

const plan = (need: number, opened: number, sizes: number[]): OpeningPlan => {
    const missing = round2(Math.max(0, need - opened));
    let best: { size: number; count: number }[] = [];
    if (missing > 0 && sizes.length > 0) {
        const options = sizes.flatMap((first) =>
            sizes.map((second) => {
                const candidates: { size: number; count: number }[][] = [];
                for (let a = 0; a * first <= missing + first; a += 1) {
                    const rest = missing - a * first;
                    const b = first === second ? 0 : Math.max(0, Math.ceil(rest / second - 1e-9));
                    if (first === second && rest > 0) continue;
                    candidates.push([{ size: first, count: a }, { size: second, count: b }].filter((item) => item.count > 0));
                }
                return candidates;
            }),
        ).flat();
        const score = (items: { size: number; count: number }[]) => [
            items.reduce((sum, item) => sum + item.size * item.count, 0),
            items.reduce((sum, item) => sum + item.count, 0),
        ];
        best = options
            .filter((items) => score(items)[0] >= missing)
            .sort((a, b) => score(a)[0] - score(b)[0] || score(a)[1] - score(b)[1])[0]
            .sort((a, b) => b.size - a.size);
    }
    const total = best.reduce((sum, item) => sum + item.size * item.count, 0);
    return {
        need,
        opened,
        missing,
        containers: best,
        count: best.reduce((sum, item) => sum + item.count, 0),
        total,
        leftover: round2(Math.max(0, opened + total - need)),
    };
};

/** Doublure de `POST /feeding/opening-plan` : le calcul qui fait foi est OpeningPlanner (PHP). */
export const openingServer =
    (lines: SheetLine[], foods: Food[], stored: Record<string, number> = {}) =>
    async (request: OpeningRequest): Promise<OpeningRow[]> => {
        const day = request.slots.includes("day");
        const byKey = new Map<string, OpeningRow>();
        lines
            .filter((line) => line.is_active)
            .forEach((line) => {
                const raw = day
                    ? line.daily_quantity
                    : line.meals.filter((meal) => request.slots.includes(meal.slot)).reduce((sum, meal) => sum + meal.quantity, 0);
                if (raw <= 0) return;
                const [quantity, unit] = inGrams(raw, line.unit ?? "g");
                const key = line.food_key + (unit === "g" ? "" : `|${unit}`);
                const known = byKey.get(key);
                if (known) known.quantity += quantity;
                else {
                    const food = foods.find((item) => item.key === line.food_key);
                    byKey.set(key, {
                        key,
                        food_key: line.food_key,
                        food_type: line.food_type,
                        unit,
                        quantity,
                        food_id: (food?.id as number | undefined) ?? null,
                        food_type_kind: food?.type ?? "autre",
                        packages: food?.packages ?? null,
                        opened: null,
                        plan: null,
                    });
                }
            });
        return [...byKey.values()]
            .map((row) => {
                const given = request.opened?.find((item) => item.key === row.key)?.quantity;
                const packed = request.packages?.find((item) => item.key === row.key);
                const packages = packed ? { label: packed.label, sizes: packed.sizes } : row.packages;
                const opened = given ?? stored[row.key] ?? 0;
                const quantity = round2(row.quantity);
                return {
                    ...row,
                    quantity,
                    packages,
                    opened: row.unit === "g" ? opened : null,
                    plan: row.unit === "g" ? plan(quantity, opened, packages?.sizes ?? []) : null,
                };
            })
            .sort((a, b) => b.quantity - a.quantity);
    };
