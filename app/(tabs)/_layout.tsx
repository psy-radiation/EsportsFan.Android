import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Header } from "@/ui/Header";
import { useTheme } from "@/theme";

export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        header: () => <Header />,
        tabBarActiveTintColor: colors.link,
        tabBarInactiveTintColor: colors["muted-text"],
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Matches",
          tabBarIcon: ({ color }) => (
            <Ionicons
              name="game-controller-outline"
              color={typeof color === "string" ? color : colors.text}
              size={23}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="people"
        options={{
          title: "People",
          tabBarIcon: ({ color }) => (
            <Ionicons
              name="people-outline"
              color={typeof color === "string" ? color : colors.text}
              size={23}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => (
            <Ionicons
              name="person-circle-outline"
              color={typeof color === "string" ? color : colors.text}
              size={23}
            />
          ),
        }}
      />
    </Tabs>
  );
}
