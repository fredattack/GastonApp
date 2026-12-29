/** Lit le jeton dans un lien « …/rejoindre/jeton » collé, ou dans le jeton seul. */
export const joinTokenIn = (text: string): string | null => /(?:^|\/rejoindre\/)([A-Za-z0-9]{64})(?:[/?#]|$)/.exec(text.trim())?.[1] ?? null;
