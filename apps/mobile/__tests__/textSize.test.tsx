import { renderHook } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import { useStacked } from "@/ui/textSize";

const phone = async (fontScale: number, width = 393, scale = 1) => {
    const window = { width, height: 852, scale: 3, fontScale };
    await Dimensions.set({ window, screen: window });
    return (await renderHook(() => useStacked(scale))).result.current;
};

/** Tailles d'iOS : 1,353 est la plus grande hors accessibilité, puis 1,786, 2,143, 2,643, 3,143 et 3,571. */
it.each([
    ["taille normale", 1, 393, 1, false],
    ["la plus grande hors accessibilité", 1.353, 393, 1, false],
    ["accessibilité, moyenne", 1.786, 393, 1, true],
    ["accessibilité, très grande", 2.643, 393, 1, true],
    ["« Très grand » dans Gaston, seul", 1, 393, 1.3, false],
    ["les deux réglages ensemble", 1.353, 393, 1.3, true],
    ["petit écran", 1.353, 320, 1, true],
    ["tablette, taille moyenne d'accessibilité", 1.786, 744, 1, false],
])("%s : la ligne passe sur deux étages ou non", async (_, fontScale, width, scale, stacked) => {
    expect(await phone(fontScale, width, scale)).toBe(stacked);
});
