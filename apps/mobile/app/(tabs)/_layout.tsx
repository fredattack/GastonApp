import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/ui/Icon";
import { colors, fonts } from "@/ui/theme";

const TabsLayout = () => {
    const { bottom } = useSafeAreaInsets();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.sauge,
                tabBarInactiveTintColor: colors.muted,
                tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, height: 60 + bottom, paddingTop: 4 },
                tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
                sceneStyle: { backgroundColor: colors.bg },
            }}
        >
            <Tabs.Screen name="index" options={{ title: "Repas", tabBarAccessibilityLabel: "Onglet Repas", tabBarIcon: ({ color }) => <Icon name="BowlFood" size={26} color={color as string} /> }} />
            <Tabs.Screen name="foyer" options={{ title: "Foyer", tabBarAccessibilityLabel: "Onglet Foyer", tabBarIcon: ({ color }) => <Icon name="UsersThree" size={26} color={color as string} /> }} />
        </Tabs>
    );
};

export default TabsLayout;
