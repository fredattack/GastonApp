import { useRouter } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { SITE_URL } from "@/api/client";
import { RegisterForm } from "@/auth/RegisterForm";
import { Body, Brand, Button, Card, Screen, Title } from "@/ui/kit";
import { useGoHome } from "@/ui/useGoHome";

const RegisterScreen = () => {
    const router = useRouter();
    const goHome = useGoHome();

    return (
        <Screen testID="register-screen">
            <Card>
                <Brand />
                <Title>Créer votre foyer</Title>
                <Body muted>Repas, soins, rendez-vous, réserves : toute la maison voit ce qu&apos;il y a à faire et ce qui est déjà fait.</Body>
                <RegisterForm submitLabel="Créer mon foyer" onDone={goHome} />
                <Button kind="link" label="J'ai déjà un compte" onPress={() => router.replace("/connexion")} />
                <Button kind="link" label="Conditions d'utilisation" onPress={() => openBrowserAsync(`${SITE_URL}/cgu`)} />
                <Button kind="link" label="Confidentialité" onPress={() => openBrowserAsync(`${SITE_URL}/privacy`)} />
            </Card>
        </Screen>
    );
};

export default RegisterScreen;
