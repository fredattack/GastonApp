/** Aperçu dans un navigateur, pour le développement : le trousseau n'y existe pas. */
export const storage = {
    get: async (key: string): Promise<string | null> => localStorage.getItem(key),
    set: async (key: string, value: string): Promise<void> => localStorage.setItem(key, value),
    remove: async (key: string): Promise<void> => localStorage.removeItem(key),
};
