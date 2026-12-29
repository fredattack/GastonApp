import type { Household } from "@gastonapp/shared/api/household";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { householdService } from "@/api/client";
import { errorText } from "@/api/errorText";
import { DeleteAccount } from "@/auth/DeleteAccount";
import { useAuth } from "@/auth/AuthContext";
import { Body, Brand, Button, Card, Notice, Screen, Title } from "@/ui/kit";

const HouseholdScreen = () => {
    const router = useRouter();
    const { user, logout } = useAuth();
    const [household, setHousehold] = useState<Household | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        householdService
            .get()
            .then(setHousehold)
            .catch((err) => setError(errorText(err, "Impossible de lire le foyer pour l'instant.")));
    }, [user?.family_id]);

    return (
        <Screen testID="household-screen">
            <Brand />
            <Card>
                <Title>Bonjour {user?.name}</Title>
                <Body muted>{user?.email}</Body>
            </Card>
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
                <Button kind="outline" label="Rejoindre un autre foyer" onPress={() => router.push("/rejoindre")} />
            </Card>
            <Card>
                <Title>Notifications</Title>
                <Body muted>Repas pas encore cochés, soins et rappels.</Body>
                <Button kind="outline" label="Régler les notifications" onPress={() => router.push("/notifications")} />
            </Card>
            <Card>
                <Title>Mon compte</Title>
                <Button kind="outline" label="Se déconnecter" onPress={logout} />
                <DeleteAccount />
            </Card>
        </Screen>
    );
};

export default HouseholdScreen;
