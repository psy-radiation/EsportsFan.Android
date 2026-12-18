import "../global.css";
import { AuthProvider } from "@/AuthProvider";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "@/theme";
import { ThemeButton } from "@/ui/Header";

function Navigation() {
  const { mode, colors } = useTheme();
  return (
    <>
      <StatusBar style={mode === "light" ? "dark" : "light"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
          headerRight: () => <ThemeButton />,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="matches/[id]"
          options={{ title: "Match details" }}
        />
        <Stack.Screen
          name="members/[id]"
          options={{ title: "Member profile" }}
        />
        <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
      </Stack>
    </>
  );
}
export default function Layout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <Navigation />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
