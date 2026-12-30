import type { Treatment } from "@gastonapp/shared/types/care";
import type { HealthSummary } from "@gastonapp/shared/types/health";
import { endText, groupTreatments, houseToday, mealsText } from "@gastonapp/shared/utils/care";
import { careSlots, missedCare, missedCareText } from "@gastonapp/shared/utils/health";
import { formatShortDate } from "@gastonapp/shared/utils/sheet";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { healthService } from "@/api/client";
import { CareBlock } from "@/care/CareBlock";
import { Appointments, Weights } from "@/care/healthLists";
import { TreatmentEditor } from "@/care/TreatmentEditor";
import { useTreatments } from "@/care/useTreatments";
import { useSheet } from "@/sheet/SheetProvider";
import { Heading, InfoCard, Line, Strong } from "@/ui/cards";
import { SmallButton } from "@/ui/form";
import { Button, Card, Notice, Title } from "@/ui/kit";
import { Offline, Page } from "@/ui/Page";
import { colors } from "@/ui/theme";
import { useWhileFocused } from "@/ui/useWhileFocused";

/** Les soins du jour à cocher, puis les traitements en cours, les rendez-vous et les poids. */
const HealthScreen = () => {
    const router = useRouter();
    const toDay = (date: string) => router.push({ pathname: "/calendrier", params: { jour: date.slice(0, 10) } });
    const { state, engine } = useSheet();
    const { sheet, status, offline } = state;
    const { treatments, failed, reload } = useTreatments();
    const [health, setHealth] = useState<HealthSummary | null>(null);
    const [editing, setEditing] = useState<{ treatment?: Treatment } | null>(null);
    const [message, setMessage] = useState<{ text: string; tone: "info" | "danger" } | null>(null);
    const today = houseToday();

    const loadHealth = useCallback(
        () =>
            healthService
                .get()
                .then(setHealth)
                .catch(() => undefined),
        [],
    );
    useWhileFocused(
        useCallback(() => {
            loadHealth();
        }, [loadHealth]),
    );

    const edit = async (id: number) => {
        const treatment = (treatments ?? (await reload()))?.find((item) => item.id === id);
        if (treatment) setEditing({ treatment });
        else setMessage({ text: "Ce traitement n'a pas pu être ouvert. Réessayez avec du réseau.", tone: "danger" });
    };

    const groups = groupTreatments(treatments ?? [], today);
    const slots = sheet ? careSlots(sheet) : [];

    return (
        <Page
            title="Santé"
            subtitle={sheet ? formatShortDate(sheet.date) : " "}
            onRefresh={() => Promise.all([engine.load(), reload(), loadHealth()])}
            testID="health-screen"
        >
            {sheet && offline && <Offline>Pas de réseau. Les soins se cochent une fois la connexion revenue.</Offline>}
            {message && <Notice tone={message.tone}>{message.text}</Notice>}
            {status === "loading" && !sheet && <ActivityIndicator accessibilityLabel="Chargement des soins" size="large" color={colors.sauge} />}
            {status === "error" && (
                <Card>
                    <Title>{offline ? "Pas de réseau" : "Les soins n'ont pas pu être chargés"}</Title>
                    <Button label="Réessayer" onPress={engine.load} />
                </Card>
            )}
            {sheet &&
                missedCare(sheet).map((entry) => (
                    <InfoCard key={`${entry.item.treatment_id}-${entry.item.meal_slot}`} tone="danger">
                        <Strong danger>{missedCareText(entry)}</Strong>
                    </InfoCard>
                ))}
            {sheet && slots.length === 0 && (
                <InfoCard>
                    <Line>Aucun soin à donner aujourd&apos;hui.</Line>
                </InfoCard>
            )}
            {sheet && slots.map((slot) => <CareBlock key={slot} slot={slot} items={sheet.care?.[slot] ?? []} onChanged={engine.load} onEdit={edit} />)}

            <Heading>Traitements en cours</Heading>
            {failed && (
                <InfoCard tone="danger" onPress={reload}>
                    <Strong danger>Les traitements n&apos;ont pas pu être chargés. Touchez pour réessayer.</Strong>
                </InfoCard>
            )}
            {treatments && groups.length === 0 && (
                <InfoCard>
                    <Line>Aucun traitement en cours.</Line>
                </InfoCard>
            )}
            {groups.map(({ key, first, treatments: same }) => (
                <InfoCard key={key}>
                    <Strong>
                        {first.medication}
                        {first.is_active ? "" : " (suspendu)"}
                    </Strong>
                    <Line>
                        {first.dose || "une dose"} · {mealsText(first)} · {endText(first, today)}
                    </Line>
                    <View style={styles.pets}>
                        {same.map((treatment) => (
                            <SmallButton
                                key={treatment.id}
                                icon="PencilSimple"
                                label={treatment.pet_name}
                                accessibilityLabel={`Modifier le traitement : ${treatment.pet_name}, ${treatment.medication}`}
                                onPress={() => setEditing({ treatment })}
                            />
                        ))}
                    </View>
                </InfoCard>
            ))}
            {sheet && sheet.pets.length > 0 && <Button label="Ajouter un traitement" onPress={() => setEditing({})} />}

            <Heading>Rendez-vous</Heading>
            {health && <Appointments items={health.appointments} onOpen={toDay} />}
            {health?.appointments.length === 0 && (
                <InfoCard>
                    <Line>Aucun rendez-vous de santé dans les deux semaines.</Line>
                </InfoCard>
            )}
            <Button kind="outline" label="Ouvrir le calendrier" onPress={() => router.push("/calendrier")} />
            {health && health.weights.length > 0 && (
                <>
                    <Heading>Poids</Heading>
                    <Weights items={health.weights} />
                </>
            )}

            {editing && (
                <TreatmentEditor
                    pets={sheet?.pets ?? []}
                    treatment={editing.treatment}
                    defaultSlot={sheet?.current_slot}
                    onClose={() => setEditing(null)}
                    onSaved={(text) => {
                        setMessage({ text, tone: "info" });
                        reload();
                        engine.load();
                    }}
                />
            )}
        </Page>
    );
};

const styles = StyleSheet.create({ pets: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 } });

export default HealthScreen;
