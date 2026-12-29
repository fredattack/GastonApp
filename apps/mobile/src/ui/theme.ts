/** Couleurs de la feuille, les mêmes que sur le web (contraste d'au moins 4,5:1). */
export const colors = {
    ink: "#2B2A27",
    muted: "#5C5A54",
    sauge: "#3D5A4A",
    saugeSoft: "#E3ECE6",
    dur: "#7A4A0C",
    durSoft: "#FBEFD9",
    mou: "#7A2E55",
    mouSoft: "#F9E6EF",
    danger: "#A33A2A",
    dangerSoft: "#FBE9E5",
    bg: "#F4F1E8",
    surface: "#FDFCFA",
    line: "#E0D8C3",
    white: "#FFFFFF",
};

/** Couleur d'un aliment : sec, humide ou autre. */
export const tones = {
    dur: { color: colors.dur, backgroundColor: colors.durSoft },
    mou: { color: colors.mou, backgroundColor: colors.mouSoft },
    autre: { color: colors.sauge, backgroundColor: colors.saugeSoft },
};

export const fonts = {
    regular: "Nunito_400Regular",
    semibold: "Nunito_600SemiBold",
    bold: "Nunito_700Bold",
};
