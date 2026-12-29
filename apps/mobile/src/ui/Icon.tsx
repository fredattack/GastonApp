import Svg, { Path } from "react-native-svg";
import { iconPaths } from "./iconPaths";
import { colors } from "./theme";

export type IconName = keyof typeof iconPaths;

/** Toujours décorative : le texte ou l'accessibilityLabel du bouton dit la même chose. */
export const Icon = ({ name, size = 22, color = colors.ink }: { name: IconName; size?: number; color?: string }) => (
    <Svg width={size} height={size} viewBox="0 0 256 256" aria-hidden>
        <Path d={iconPaths[name]} fill={color} />
    </Svg>
);
