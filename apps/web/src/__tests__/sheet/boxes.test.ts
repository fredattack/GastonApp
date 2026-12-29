import { describe, expect, it } from "vitest";
import { describeContainers, firstSelection, formatSize, type OpeningPlan, toggleSlot } from "@gastonapp/shared/utils/boxes";

const plan = (containers: OpeningPlan["containers"]): OpeningPlan => ({
    need: 0,
    opened: 0,
    missing: 0,
    containers,
    count: containers.reduce((sum, item) => sum + item.count, 0),
    total: containers.reduce((sum, item) => sum + item.size * item.count, 0),
    leftover: 0,
});

describe("le calcul vit sur le serveur (OpeningPlanner) ; l'écran ne fait que le dire", () => {
    it("2 boîtes de 800 g", () => {
        expect(describeContainers(plan([{ size: 800, count: 2 }]), "boîte")).toBe("2 boîtes de 800 g");
    });

    it("2 boudins de 1 kg", () => {
        expect(describeContainers(plan([{ size: 1000, count: 2 }]), "boudin")).toBe("2 boudins de 1 kg");
    });

    it("combinaison mixte décrite taille par taille", () => {
        expect(describeContainers(plan([{ size: 800, count: 1 }, { size: 600, count: 1 }]), "boîte")).toBe(
            "1 boîte de 800 g et 1 boîte de 600 g",
        );
    });

    it("tailles écrites en kilos", () => {
        expect(formatSize(1000)).toBe("1 kg");
        expect(formatSize(1500)).toBe("1,5 kg");
        expect(formatSize(800)).toBe("800 g");
    });
});

describe("choix des repas", () => {
    const slots = ["morning", "noon", "evening"] as const;

    it("à l'ouverture, le repas affiché seul", () => {
        expect(firstSelection("noon")).toEqual(["noon"]);
    });

    it("chaque repas s'allume et s'éteint seul, dans l'ordre du jour", () => {
        expect(toggleSlot(["evening"], "morning", [...slots])).toEqual(["morning", "evening"]);
        expect(toggleSlot(["morning", "evening"], "noon", [...slots])).toEqual(["morning", "noon", "evening"]);
        expect(toggleSlot(["morning", "noon", "evening"], "noon", [...slots])).toEqual(["morning", "evening"]);
    });

    it("le dernier repas allumé ne s'éteint pas", () => {
        expect(toggleSlot(["noon"], "noon", [...slots])).toEqual(["noon"]);
    });
});
