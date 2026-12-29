/** Date tapée au clavier : « 05/12/2026 », les barres se posent toutes seules. */
export const typeDate = (text: string): string => {
    const digits = text.replace(/\D/g, "").slice(0, 8);
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter((part) => part !== "").join("/");
};

export const dateToTyped = (iso: string): string => iso.slice(0, 10).split("-").reverse().join("/");

/** AAAA-MM-JJ, vide si rien n'est tapé, null si la date est incomplète ou n'existe pas. */
export const typedToDate = (typed: string): string | null => {
    if (typed === "") return "";
    if (typed.length !== 10) return null;
    const iso = typed.split("/").reverse().join("-");
    const date = new Date(`${iso}T12:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
};
