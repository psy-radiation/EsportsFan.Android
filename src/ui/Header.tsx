import { useAuth } from "@/AuthProvider";
import { Pressable, View, Text } from "react-native";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme, nextMode } from "../theme";

export function ThemeButton() {
  const { mode, colors, toggle } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Switch to " + nextMode(mode) + " theme"}
      onPress={toggle}
      className="w-[48px] h-[48px] justify-center items-center"
    >
      <Ionicons
        name={mode === "dark" ? "sunny-outline" : "moon-outline"}
        size={22}
        color={colors.text}
      />
    </Pressable>
  );
}
export function Header() {
  const { state } = useAuth();
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ backgroundColor: colors.surface }}
    >
      <View className="flex-row items-center border-b border-border px-3 py-1">
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Esports Fan home"
          onPress={() => router.navigate("/")}
          className="min-h-[48px] justify-center"
        >
          <Image
            source={require("../../assets/ef-logo.png")}
            contentFit="contain"
            style={{ width: 81, height: 40 }}
          />
        </Pressable>
        <View className="flex-1" />
        <ThemeButton />
        <Pressable
          accessibilityRole="link"
          onPress={() =>
            state.status === "guest"
              ? router.push("/sign-in")
              : router.navigate("/profile")
          }
          className="min-h-[48px] px-2 justify-center"
        >
          <Text className="text-body font-semibold text-link">
            {state.status === "guest" ? "Sign in" : "Account"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
