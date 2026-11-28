import axiosClient from "../providers/apiClientProvider/axiosClient";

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
export const householdService = {
    async get(): Promise<Household> {
        return (await axiosClient.get<Household>("/family")).data;
    },
    async joinLink(): Promise<JoinLink> {
        return (await axiosClient.get<JoinLink>("/family/join-link")).data;
    },
    async renewJoinLink(): Promise<JoinLink> {
        return (await axiosClient.post<JoinLink>("/family/join-link")).data;
    },
    async revokeJoinLink(): Promise<void> {
        await axiosClient.delete("/family/join-link");
    },
    async preview(token: string): Promise<JoinPreview> {
        return (await axiosClient.get<JoinPreview>(`/join/${token}`)).data;
    },
    async join(token: string): Promise<void> {
        await axiosClient.post("/family/join", { token });
    },
};

/** Le lien tel qu'il s'ouvre depuis cet appareil. */
export const joinUrl = (token: string): string =>
    `${window.location.origin}/rejoindre/${token}`;
