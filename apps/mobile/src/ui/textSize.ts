import { useWindowDimensions } from "react-native";

/** Titres et commandes d'une barre : au-delà, « Aujourd'hui » ne tient plus sur une ligne d'iPhone et se coupe au milieu du mot. */
export const BAR_GROWTH = 1.5;
/** Les lignes d'une feuille, réglage « Très grand » compris : au-delà, un nom d'animal ne tient plus sur la largeur d'un téléphone. */
export const ROW_GROWTH = 2.6;

/** Vrai quand le texte est trop grand pour poser un nom, une quantité et une case côte à côte. `scale` : taille choisie dans Gaston. */
export const useStacked = (scale = 1): boolean => {
    const { fontScale, width } = useWindowDimensions();
    return fontScale * scale > Math.min(width, 760) / 270;
};
