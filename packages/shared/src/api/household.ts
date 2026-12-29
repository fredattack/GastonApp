import type { AxiosInstance } from "axios";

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
    async join(token: string): Promise<void> {
        await http.post("/family/join", { token });
    },
});
