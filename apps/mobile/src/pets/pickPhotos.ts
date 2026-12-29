import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

/** La taille gardée par le serveur : envoyer plus grand ne charge que le réseau. */
const LONG_EDGE = 1600;

export type PhotoSource = "camera" | "library";

export class PhotoRefused extends Error {}

/** Photo réduite et en JPEG, prête à joindre à un envoi. */
const prepare = async ({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<unknown> => {
    const context = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > LONG_EDGE) context.resize(width >= height ? { width: LONG_EDGE } : { height: LONG_EDGE });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.88 });
    if (Platform.OS === "web") return new File([await (await fetch(saved.uri)).blob()], "photo.jpg", { type: "image/jpeg" });
    return { uri: saved.uri, name: "photo.jpg", type: "image/jpeg" };
};

/** Vide si la personne renonce. La galerie du système s'ouvre sans demander d'accès à toutes les photos. */
export const pickPhotos = async (source: PhotoSource, several = false): Promise<unknown[]> => {
    if (source === "camera") {
        const { granted } = await ImagePicker.requestCameraPermissionsAsync();
        if (!granted) throw new PhotoRefused("L'appareil photo est bloqué pour Gaston. Autorisez-le dans les réglages du téléphone.");
    }
    const result =
        source === "camera"
            ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"] })
            : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: several, selectionLimit: several ? 10 : 1 });
    if (result.canceled) return [];
    const photos: unknown[] = [];
    for (const asset of result.assets) photos.push(await prepare(asset));
    return photos;
};
