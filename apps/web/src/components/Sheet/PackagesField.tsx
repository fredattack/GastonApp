import React from "react";
import { Plus, X } from "@phosphor-icons/react";
import type { Container, FoodPackages } from "@gastonapp/shared/types/sheet";
import { CONTAINERS } from "@gastonapp/shared/utils/boxes";
import { parseGrams } from "@gastonapp/shared/utils/sheet";

export interface PackagesDraft {
    label: Container;
    sizes: string[];
}

export const EMPTY_PACKAGES: PackagesDraft = { label: "boîte", sizes: [""] };

export const draftOf = (packages: FoodPackages | null | undefined): PackagesDraft =>
    packages
        ? { label: packages.label, sizes: packages.sizes.map((size) => String(size)) }
        : EMPTY_PACKAGES;

export const packagesOf = (draft: PackagesDraft): FoodPackages | null => {
    const sizes = draft.sizes
        .map((size) => parseGrams(size))
        .filter((size): size is number => size !== null && size >= 1 && size <= 50000)
        .map((size) => Math.round(size));
    return sizes.length > 0 ? { label: draft.label, sizes: [...new Set(sizes)].sort((a, b) => a - b) } : null;
};

const MAX_SIZES = 3;

interface PackagesFieldProps {
    value: PackagesDraft;
    onChange: (next: PackagesDraft) => void;
    testId: string;
    sizeLabel?: string;
}

const PackagesField: React.FC<PackagesFieldProps> = ({ value, onChange, testId, sizeLabel }) => {
    const setSize = (index: number, text: string) =>
        onChange({ ...value, sizes: value.sizes.map((size, at) => (at === index ? text : size)) });

    return (
        <div className="space-y-2" data-testid={testId}>
            <div>
                <span className="mb-1 block text-base font-semibold">Contenant</span>
                <div role="radiogroup" aria-label="Contenant" className="flex flex-wrap gap-1.5">
                    {CONTAINERS.map((label) => (
                        <button
                            key={label}
                            type="button"
                            role="radio"
                            aria-checked={value.label === label}
                            data-testid={`${testId}-container-${label}`}
                            onClick={() => onChange({ ...value, label })}
                            className={`min-h-[44px] rounded-full border-2 px-3 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                                value.label === label
                                    ? "border-feuille-sauge bg-feuille-sauge text-white"
                                    : "border-feuille-line bg-white text-feuille-ink"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            {value.sizes.map((size, index) => (
                <div key={index} className="flex items-end gap-2">
                    <label className="block min-w-0 flex-1 text-base font-semibold">
                        {index === 0
                            ? (sizeLabel ?? `Taille d'un${value.label === "boîte" || value.label === "barquette" ? "e" : ""} ${value.label}`)
                            : "Autre taille"}
                        <span className="mt-1 flex items-center gap-2">
                            <input
                                className="block min-h-[48px] w-full min-w-0 rounded-xl border-2 border-feuille-line bg-white px-3 text-lg tabular-nums text-feuille-ink focus:border-feuille-sauge focus:outline-none"
                                inputMode="decimal"
                                autoComplete="off"
                                value={size}
                                onChange={(event) => setSize(index, event.target.value)}
                                data-testid={`${testId}-size-${index}`}
                            />
                            <span className="text-lg font-semibold">g</span>
                        </span>
                    </label>
                    {index > 0 && (
                        <button
                            type="button"
                            aria-label="Retirer cette taille"
                            onClick={() => onChange({ ...value, sizes: value.sizes.filter((_, at) => at !== index) })}
                            className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full text-feuille-muted hover:bg-feuille-sauge-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                        >
                            <X size={22} aria-hidden="true" />
                        </button>
                    )}
                </div>
            ))}
            {value.sizes.length < MAX_SIZES && (
                <button
                    type="button"
                    data-testid={`${testId}-add-size`}
                    onClick={() => onChange({ ...value, sizes: [...value.sizes, ""] })}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-base font-semibold text-feuille-sauge focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge"
                >
                    <Plus size={18} weight="bold" aria-hidden="true" />
                    Une autre taille
                </button>
            )}
        </div>
    );
};

export default PackagesField;
