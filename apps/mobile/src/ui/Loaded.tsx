import { ActivityIndicator } from "react-native";
import { Button, Notice } from "./kit";
import { colors } from "./theme";

/** L'attente d'une page, ou de quoi réessayer. */
export const Loaded = ({ waiting, error, label, onRetry }: { waiting: boolean; error: string | null; label: string; onRetry: () => void }) => {
    if (error) {
        return (
            <>
                <Notice tone="danger">{error}</Notice>
                <Button label="Réessayer" onPress={onRetry} />
            </>
        );
    }
    return waiting ? <ActivityIndicator accessibilityLabel={label} size="large" color={colors.sauge} /> : null;
};
