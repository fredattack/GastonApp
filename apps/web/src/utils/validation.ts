/**
 * Validation utilities for form inputs
 */

export interface ValidationError {
    field: string;
    message: string;
}

export interface PetValidationResult {
    isValid: boolean;
    errors: ValidationError[];
}

/**
 * Validate pet form data
 */
export const validatePetForm = (data: PetFormData): PetValidationResult => {
    const errors: ValidationError[] = [];

    // Nom : lettres (accents compris), chiffres et ponctuation courante.
    if (!data.name || data.name.trim().length === 0) {
        errors.push({
            field: "name",
            message: "Le nom est obligatoire",
        });
    } else if (data.name.trim().length > 50) {
        errors.push({
            field: "name",
            message: "Le nom ne doit pas dépasser 50 caractères",
        });
    } else if (!/^[\p{L}\p{N}\s\-'’&.,()]+$/u.test(data.name.trim())) {
        errors.push({
            field: "name",
            message: "Le nom contient des caractères non autorisés",
        });
    }

    // Espèce
    const validSpecies = ["dog", "cat", "bird", "rabbit", "other"];
    if (!data.species || data.species.trim().length === 0) {
        errors.push({
            field: "species",
            message: "L'espèce est obligatoire",
        });
    } else if (!validSpecies.includes(data.species.toLowerCase())) {
        errors.push({
            field: "species",
            message: "Cette espèce n'est pas reconnue",
        });
    }

    // Race : facultative
    if (data.breed && data.breed.length > 50) {
        errors.push({
            field: "breed",
            message: "La race ne doit pas dépasser 50 caractères",
        });
    }

    // Birth date validation (optional but must be valid if provided)
    if (data.birthDate) {
        const birthDate = new Date(data.birthDate);
        const today = new Date();

        if (Number.isNaN(birthDate.getTime())) {
            errors.push({
                field: "birthDate",
                message: "La date de naissance n'est pas valide",
            });
        } else if (birthDate > today) {
            errors.push({
                field: "birthDate",
                message: "La date de naissance ne peut pas être dans le futur",
            });
        } else {
            // Check if date is too far in the past (100 years)
            const hundredYearsAgo = new Date();
            hundredYearsAgo.setFullYear(today.getFullYear() - 100);

            if (birthDate < hundredYearsAgo) {
                errors.push({
                    field: "birthDate",
                    message: "La date de naissance semble trop ancienne",
                });
            }
        }
    }

    return {
        isValid: errors.length === 0,
        errors,
    };
};

/**
 * Format validation errors for display
 */
export const formatValidationErrors = (errors: ValidationError[]): string => {
    return errors.map((err) => err.message).join(", ");
};

/**
 * Get validation error for specific field
 */
export const getFieldError = (
    errors: ValidationError[],
    field: string,
): string | undefined => {
    const error = errors.find((err) => err.field === field);
    return error?.message;
};
