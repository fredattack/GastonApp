import type { AxiosInstance } from "axios";
import type { Leaving } from "../utils/household";

export interface HouseholdMember {
    id: number;
    name: string;
    role: "master" | "member";
    is_me: boolean;
}

export interface Household {
    id: number;
    name: string | null;
    members: HouseholdMember[];
}

export interface JoinLink {
    token: string;
    url: string;
    expires_at: string;
}

export interface JoinPreview {
    family_name: string | null;
    invited_by: string | null;
    expires_at: string;
    /** La personne connectée vit déjà dans ce foyer. */
    already_in?: boolean;
}

/** Le foyer : ses membres et le lien à envoyer pour le rejoindre. */
export const createHouseholdService = (http: AxiosInstance) => ({
    async get(): Promise<Household> {
        return (await http.get<Household>("/family")).data;
    },
    async joinLink(): Promise<JoinLink> {
        return (await http.get<JoinLink>("/family/join-link")).data;
    },
    async renewJoinLink(): Promise<JoinLink> {
        return (await http.post<JoinLink>("/family/join-link")).data;
    },
    async revokeJoinLink(): Promise<void> {
        await http.delete("/family/join-link");
    },
    async preview(token: string): Promise<JoinPreview> {
        return (await http.get<JoinPreview>(`/join/${token}`)).data;
    },
    /** Le foyer et les animaux de la personne connectée, à lui rappeler avant qu'elle en change. */
    async leaving(): Promise<Leaving> {
        const [household, pets] = await Promise.all([http.get<Household>("/family"), http.get<{ data: { name: string }[] }>("/pets")]);
        return { household: household.data, petNames: pets.data.data.map((pet) => pet.name) };
    },
    async join(token: string): Promise<void> {
        await http.post("/family/join", { token });
    },
});
