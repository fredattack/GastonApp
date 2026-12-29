import type { AxiosInstance } from "axios";

export interface User {
    id: number;
    name: string;
    email: string;
    family_id?: number;
    family_role?: "master" | "member";
    created_at: string;
    updated_at: string;
}

export interface LoginCredentials {
    email: string;
    password: string;
}

export interface RegisterCredentials {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    /** Jeton du lien reçu pour rejoindre un foyer existant. */
    join_token?: string;
}

export interface ResetPasswordPayload {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
}

export interface Session {
    user: User;
    token: string;
}

export const createAuthService = (http: AxiosInstance) => ({
    async me(): Promise<User> {
        return (await http.get<User>("/auth/user")).data;
    },
    async register(credentials: RegisterCredentials): Promise<Session> {
        return (await http.post<{ data: Session }>("/auth/register", credentials)).data.data;
    },
    async login(credentials: LoginCredentials): Promise<Session> {
        return (await http.post<{ data: Session }>("/auth/login", credentials)).data.data;
    },
    async logout(): Promise<void> {
        await http.post("/auth/logout", {});
    },
    async deleteAccount(password: string): Promise<void> {
        await http.delete("/auth/account", { data: { password } });
    },
    async forgotPassword(email: string): Promise<string> {
        return (await http.post<{ message: string }>("/auth/forgot-password", { email })).data.message;
    },
    async resetPassword(payload: ResetPasswordPayload): Promise<string> {
        return (await http.post<{ message: string }>("/auth/reset-password", payload)).data.message;
    },
});
