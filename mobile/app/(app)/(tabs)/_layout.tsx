import { Tabs } from "expo-router";
import { View } from "react-native";
import { useTheme } from "@/theme";
import { BackgroundTexture } from "@/ui";

// Native tab bar hidden: the PWA bottom bar and drawer are custom components (later stage).
// The tab screens are transparent: the theme background and its dot texture (ADR 032) are drawn here once.
export default function TabsLayout() {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackgroundTexture />
      <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: "transparent" } }} tabBar={() => null}>
        <Tabs.Screen name="home" />
        <Tabs.Screen name="trainings" />
        <Tabs.Screen name="exercises" />
        <Tabs.Screen name="stats" />
        <Tabs.Screen name="plans" />
        <Tabs.Screen name="settings" />
      </Tabs>
    </View>
  );
}
