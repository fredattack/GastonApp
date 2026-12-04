/** Le serveur ramène tout à 1600 px : envoyer plus grand ne sert qu'à charger le réseau et sa mémoire. */
export const SEND_LONG_EDGE = 2048;

export const fittedSize = (width: number, height: number, longEdge = SEND_LONG_EDGE): { width: number; height: number } => {
    const ratio = Math.min(1, longEdge / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
};

/**
 * Réduit la photo dans le téléphone avant l'envoi, orientation appliquée.
 * Si le navigateur ne sait pas le faire, la photo part telle quelle : le serveur la réduit.
 */
export async function shrinkPhoto(file: File): Promise<File> {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;

    try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        const { width, height } = fittedSize(bitmap.width, bitmap.height);

        if (width === bitmap.width && height === bitmap.height && file.type === "image/jpeg") {
            bitmap.close();
            return file;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) return file;
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
        context.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();

        const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, "image/jpeg", 0.9);
        });
        if (!blob) return file;

        const name = file.name.replace(/\.[^.]+$/, "") || "photo";
        return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
    } catch {
        return file;
    }
}
