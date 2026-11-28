/**
 * Prépare les données du formulaire animal au format attendu par l'API.
 * Le foyer et le propriétaire ne sont jamais envoyés : le serveur les impose.
 */
export interface PetPayload {
    name: string;
    species: string;
    breed: string | null;
    birth_date: string | null;
    is_active: boolean;
}

const emptyToNull = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
};

export const toPetPayload = (data: Partial<PetFormData>): PetPayload => ({
    name: (data.name ?? "").trim(),
    species: data.species ?? "other",
    breed: emptyToNull(data.breed),
    birth_date: emptyToNull(data.birthDate)?.slice(0, 10) ?? null,
    is_active: data.isActive ?? true,
});
