import React, { useEffect, useState } from "react";
import { Cat, Dog, PawPrint, type Icon } from "@phosphor-icons/react";
import { photoSrc } from "../../services/PetPhotoService";

const speciesIcons: Record<string, Icon> = { dog: Dog, cat: Cat };

interface PetAvatarProps {
    name: string;
    species?: string | null;
    src?: string | null;
    size?: number;
    className?: string;
    testId?: string;
}

const PetAvatar: React.FC<PetAvatarProps> = ({ name, species, src, size = 56, className = "", testId }) => {
    const [broken, setBroken] = useState(false);
    const SpeciesIcon = speciesIcons[species ?? ""] ?? PawPrint;
    const url = photoSrc(src);

    useEffect(() => setBroken(false), [url]);

    const box = { width: size, height: size };

    if (url && !broken) {
        return (
            <img
                src={url}
                alt={name}
                style={box}
                loading="lazy"
                onError={() => setBroken(true)}
                data-testid={testId}
                data-photo="oui"
                className={`flex-shrink-0 rounded-full object-cover ring-2 ring-white shadow-ds-xs ${className}`}
            />
        );
    }

    return (
        <span
            style={box}
            data-testid={testId}
            data-photo="non"
            role="img"
            aria-label={name}
            className={`flex flex-shrink-0 items-center justify-center rounded-full bg-primary-50 ring-2 ring-white shadow-ds-xs ${className}`}
        >
            <SpeciesIcon size={Math.round(size / 2)} weight="regular" className="text-primary-500" aria-hidden="true" />
        </span>
    );
};

export default PetAvatar;
