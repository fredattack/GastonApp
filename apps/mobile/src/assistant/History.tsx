import type { StoredConversation } from "@gastonapp/shared/types/assistant";
import { formatDay } from "@gastonapp/shared/utils/sheet";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { assistantService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { useLoaded } from "@/api/useLoaded";
import { BottomSheet } from "@/ui/BottomSheet";
import { InfoCard, Line, Strong } from "@/ui/cards";
import { IconButton, Problem } from "@/ui/form";
import { Body, Button } from "@/ui/kit";
import { Loaded } from "@/ui/Loaded";
import { colors } from "@/ui/theme";

const read = () => assistantService.conversations();

interface HistoryProps {
    onOpen: (conversation: StoredConversation) => void;
    onRemoved: (id: string) => void;
    onClose: () => void;
}

/** Les conversations gardées, celles du site comprises. */
export const History = ({ onOpen, onRemoved, onClose }: HistoryProps) => {
    const { data, error, reload, replace } = useLoaded(read, "Les conversations n'ont pas pu être chargées. Réessayez.");
    const [removing, setRemoving] = useState<StoredConversation | null>(null);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);

    if (removing) {
        const remove = async () => {
            setBusy(true);
            setProblem(null);
            try {
                await assistantService.remove(removing.id);
                onRemoved(removing.id);
                replace((data ?? []).filter((item) => item.id !== removing.id));
                setRemoving(null);
            } catch (failure) {
                setProblem(errorText(failure, "La conversation n'a pas pu être supprimée. Réessayez."));
            }
            setBusy(false);
        };
        return (
            <BottomSheet title="Supprimer la conversation ?" onClose={onClose} testID="assistant-remove">
                <Body>« {removing.title} » sera effacée. Ce que l&apos;assistant a noté sur la feuille reste.</Body>
                <Problem>{problem}</Problem>
                <Button kind="danger" label="Oui, supprimer" onPress={remove} disabled={busy} />
                <Button kind="link" label="Annuler" onPress={() => setRemoving(null)} disabled={busy} />
            </BottomSheet>
        );
    }

    return (
        <BottomSheet title="Conversations" onClose={onClose} testID="assistant-history">
            <Loaded waiting={!data} error={error} label="Chargement des conversations" onRetry={reload} />
            {data?.length === 0 && <Body muted>Aucune conversation gardée pour l&apos;instant.</Body>}
            {data?.map((conversation) => (
                <View key={conversation.id} style={styles.row}>
                    <View style={styles.fill}>
                        <InfoCard onPress={() => onOpen(conversation)}>
                            <Strong>{conversation.title}</Strong>
                            <Line>{formatDay(conversation.updatedAt)}</Line>
                        </InfoCard>
                    </View>
                    <IconButton icon="Trash" label={`Supprimer « ${conversation.title} »`} color={colors.danger} onPress={() => setRemoving(conversation)} />
                </View>
            ))}
        </BottomSheet>
    );
};

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: 4 }, fill: { flex: 1 } });
