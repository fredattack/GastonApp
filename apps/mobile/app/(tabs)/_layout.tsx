import { Tabs } from "expo-router";
import { StyleSheet, Text, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/ui/Icon";
import { colors, fonts } from "@/ui/theme";

const TABS: { name: string; title: string; icon: IconName }[] = [
    { name: "index", title: "Aujourd'hui", icon: "SunHorizon" },
    { name: "repas", title: "Repas", icon: "BowlFood" },
    { name: "sante", title: "Santé", icon: "Heartbeat" },
    { name: "animaux", title: "Animaux", icon: "PawPrint" },
    { name: "foyer", title: "Plus", icon: "DotsThreeCircle" },
];

const TabsLayout = () => {
    const { bottom } = useSafeAreaInsets();
    const narrow = useWindowDimensions().width < 380;
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.sauge,
                tabBarInactiveTintColor: colors.muted,
                tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, height: 60 + bottom, paddingTop: 4 },
                tabBarItemStyle: { paddingHorizontal: 0 },
                // Sous l'icône aussi sur tablette.
                tabBarLabelPosition: "below-icon",
                sceneStyle: { backgroundColor: colors.bg },
            }}
        >
            {TABS.map(({ name, title, icon }) => (
                <Tabs.Screen
                    key={name}
                    name={name}
                    options={{
                        title,
                        tabBarAccessibilityLabel: `Onglet ${title}`,
                        tabBarIcon: ({ color }) => <Icon name={icon} size={26} color={color as string} />,
                        // Cinq onglets sur 360 px : le texte garde sa taille, comme dans les barres d'iOS, pour rester lisible en entier.
                        tabBarLabel: ({ color }) => (
                            <Text allowFontScaling={false} numberOfLines={1} style={[styles.label, narrow && styles.narrow, { color }]}>
                                {title}
                            </Text>
                        ),
                    }}
                />
            ))}
        </Tabs>
    );
};

const styles = StyleSheet.create({
    label: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18, textAlign: "center" },
    narrow: { fontSize: 11 },
});

export default TabsLayout;
