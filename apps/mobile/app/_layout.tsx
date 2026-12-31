import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, useFonts } from "@expo-google-fonts/nunito";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "@/auth/AuthContext";
import { PushProvider } from "@/push/PushProvider";
import { SheetProvider } from "@/sheet/SheetProvider";
import { colors } from "@/ui/theme";

SplashScreen.preventAutoHideAsync();

const Navigation = () => {
    const { user, loading } = useAuth();
    const [fontsLoaded, fontError] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold });
    const ready = !loading && (fontsLoaded || !!fontError);

    useEffect(() => {
        if (ready) SplashScreen.hideAsync();
    }, [ready]);

    if (!ready) return null;

    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Protected guard={!!user}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="bienvenue" />
                <Stack.Screen name="animal/nouveau" />
                <Stack.Screen name="animal/[id]" />
                <Stack.Screen name="notifications" />
                <Stack.Screen name="assistant" />
                <Stack.Screen name="calendrier" />
                <Stack.Screen name="reserves" />
                <Stack.Screen name="historique" />
                <Stack.Screen name="affichage" />
                <Stack.Screen name="absence" />
                {/* Sur iPad, seul l'écran natif peut cacher la barre d'état : <StatusBar hidden /> n'y suffit pas. */}
                <Stack.Screen name="mur" options={{ statusBarHidden: true }} />
                <Stack.Screen name="abonnement" />
            </Stack.Protected>
            <Stack.Protected guard={!user}>
                <Stack.Screen name="connexion" />
                <Stack.Screen name="inscription" />
                <Stack.Screen name="mot-de-passe-oublie" />
            </Stack.Protected>
            <Stack.Screen name="rejoindre/index" />
            <Stack.Screen name="rejoindre/[token]" />
        </Stack>
    );
};

const RootLayout = () => (
    <AuthProvider>
        <SheetProvider>
            <PushProvider>
                <StatusBar style="dark" />
                <Navigation />
            </PushProvider>
        </SheetProvider>
    </AuthProvider>
);

export default RootLayout;
