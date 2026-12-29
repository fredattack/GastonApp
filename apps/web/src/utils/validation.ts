/**
 * Validation utilities for form inputs
 */
import { petFormErrors, type ValidationError } from "@gastonapp/shared/utils/pets";

export type { ValidationError };

export interface PetValidationResult {
    isValid: boolean;
    errors: ValidationError[];
}

export const validatePetForm = (data: PetFormData): PetValidationResult => {
    const errors = petFormErrors(data);
    return { isValid: errors.length === 0, errors };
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
