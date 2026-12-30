import type { Household } from "@gastonapp/shared/api/household";
import type { Subscription } from "@gastonapp/shared/types/subscription";
import { subscriptionLabel } from "@gastonapp/shared/utils/subscription";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { householdService, subscriptionService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { DeleteAccount } from "@/auth/DeleteAccount";
import { useAuth } from "@/auth/AuthContext";
import { Invite } from "@/household/Invite";
import { Icon, type IconName } from "@/ui/Icon";
import { colors, fonts } from "@/ui/theme";
import { Body, Brand, Button, Card, Notice, Screen, Title } from "@/ui/kit";
import { useWhileFocused } from "@/ui/useWhileFocused";

const PLACES: { path: string; label: string; icon: IconName }[] = [
    { path: "/assistant", label: "Assistant", icon: "ChatCircleDots" },
    { path: "/calendrier", label: "Calendrier", icon: "CalendarBlank" },
    { path: "/reserves", label: "Réserves", icon: "Package" },
    { path: "/historique", label: "Historique", icon: "ClockCounterClockwise" },
    { path: "/absence", label: "En votre absence", icon: "SuitcaseRolling" },
    { path: "/mur", label: "Mode mur, sur une tablette", icon: "Monitor" },
    { path: "/affichage", label: "Affichage de la feuille", icon: "TextAa" },
    { path: "/notifications", label: "Notifications", icon: "BellRinging" },
];

/** Tout ce qui ne sert pas à chaque repas, puis le foyer et le compte. */
const HouseholdScreen = () => {
    const router = useRouter();
    const { user, logout } = useAuth();
    const [household, setHousehold] = useState<Household | null>(null);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        householdService
            .get()
            .then(setHousehold)
            .catch((err) => setError(errorText(err, "Impossible de lire le foyer pour l'instant.")));
    }, [user?.family_id]);

    useWhileFocused(
        useCallback(() => {
            subscriptionService
                .get()
                .then(setSubscription)
                .catch(() => undefined);
        }, []),
    );

    // Tant que rien n'est vendu, l'application ne parle pas d'abonnement.
    const places = subscription?.selling
        ? [...PLACES, { path: "/abonnement", label: `Abonnement : ${subscriptionLabel(subscription).toLowerCase()}`, icon: "CreditCard" as const }]
        : PLACES;

    return (
        <Screen aboveTabs testID="household-screen">
            <Brand />
            <Card>
                <Title>Bonjour {user?.name}</Title>
                <Body muted>{user?.email}</Body>
            </Card>
            <View style={styles.places}>
                {places.map(({ path, label, icon }, index) => (
                    <Pressable
                        key={path}
                        accessibilityRole="button"
                        accessibilityLabel={label}
                        onPress={() => router.push(path)}
                        style={({ pressed }) => [styles.place, index > 0 && styles.next, pressed && styles.pressed]}
                    >
                        <Icon name={icon} size={24} color={colors.sauge} />
                        <Text style={styles.label}>{label}</Text>
                        <Icon name="CaretRight" size={18} color={colors.muted} />
                    </Pressable>
                ))}
            </View>
            <Card>
                <Title>Votre foyer</Title>
                {error && <Notice tone="danger">{error}</Notice>}
                {household?.members.map((member) => (
                    <Body key={member.id}>
                        {member.name}
                        {member.is_me ? " (vous)" : ""}
                        {member.role === "master" ? ", responsable" : ""}
                    </Body>
                ))}
                <Invite />
                <Button kind="outline" label="Rejoindre un autre foyer" onPress={() => router.push("/rejoindre")} />
            </Card>
            <Card>
                <Title>Mon compte</Title>
                <Button kind="outline" label="Se déconnecter" onPress={logout} />
                <DeleteAccount paying={!!subscription?.mine && subscription.will_renew} />
            </Card>
        </Screen>
    );
};

const styles = StyleSheet.create({
    places: { borderRadius: 24, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 20 },
    place: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 8 },
    next: { borderTopWidth: 1, borderTopColor: colors.line },
    label: { flex: 1, fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25, color: colors.ink },
    pressed: { opacity: 0.6 },
});

export default HouseholdScreen;
