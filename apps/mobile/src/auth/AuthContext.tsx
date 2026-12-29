import type { LoginCredentials, RegisterCredentials, Session, User } from "@gastonapp/shared/api/auth";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authService, http, setAuthToken } from "@/api/client";
import { forgetSheet } from "@/sheet/store";
import { storage } from "./storage";

const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";

interface AuthValue {
    user: User | null;
    loading: boolean;
    login: (credentials: LoginCredentials) => Promise<void>;
    register: (credentials: RegisterCredentials) => Promise<void>;
    logout: () => Promise<void>;
    /** Relit la personne connectée, par exemple après un changement de foyer. */
    refresh: () => Promise<void>;
    /** Oublie la session sur ce téléphone, sans appeler l'API. */
    forget: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    const forget = useCallback(async () => {
        setAuthToken(null);
        setUser(null);
        forgetSheet();
        await Promise.all([storage.remove(TOKEN_KEY), storage.remove(USER_KEY)]);
    }, []);

    // Un jeton révoqué (mot de passe changé, compte supprimé ailleurs) ramène à la connexion.
    useEffect(() => {
        const id = http.interceptors.response.use(undefined, async (error) => {
            if (error?.response?.status === 401 && http.defaults.headers.common.Authorization) await forget();
            throw error;
        });
        return () => http.interceptors.response.eject(id);
    }, [forget]);

    const remember = useCallback(async (next: User) => {
        setUser(next);
        await storage.set(USER_KEY, JSON.stringify(next));
    }, []);

    const open = useCallback(
        async ({ token, user: next }: Session) => {
            setAuthToken(token);
            await storage.set(TOKEN_KEY, token);
            await remember(next);
        },
        [remember],
    );

    useEffect(() => {
        const restore = async () => {
            const token = await storage.get(TOKEN_KEY);
            if (!token) return;
            setAuthToken(token);
            try {
                await remember(await authService.me());
            } catch (error) {
                const status = (error as { response?: { status?: number } }).response?.status;
                if (status === 401) {
                    await forget();
                } else {
                    // Sans réseau, la session reste ouverte avec la dernière personne connue.
                    const cached = await storage.get(USER_KEY);
                    setUser(cached ? (JSON.parse(cached) as User) : null);
                }
            }
        };
        restore()
            .catch(() => undefined)
            .finally(() => setLoading(false));
    }, [forget, remember]);

    const value = useMemo<AuthValue>(
        () => ({
            user,
            loading,
            login: async (credentials) => open(await authService.login(credentials)),
            register: async (credentials) => open(await authService.register(credentials)),
            logout: async () => {
                await authService.logout().catch(() => undefined);
                await forget();
            },
            refresh: async () => remember(await authService.me()),
            forget,
        }),
        [user, loading, open, forget, remember],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthValue => {
    const value = useContext(AuthContext);
    if (!value) throw new Error("useAuth doit être utilisé dans AuthProvider");
    return value;
};
