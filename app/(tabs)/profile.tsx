import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "@/AuthProvider";
import { useTheme } from "@/theme";
import { AccountPanel, SessionNotice } from "@/ui/AccountPanel";
import { CommunityProfile } from "@/ui/CommunityProfile";
import { Button, Panel } from "@/ui/common";

function ThemeSetting() {
  const { mode, toggle } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Dark theme"
      accessibilityState={{ checked: mode === "dark" }}
      onPress={toggle}
      className="min-h-[48px] flex-row items-center justify-between gap-2 border-t border-border"
    >
      <Text className="text-body font-semibold text-text">Theme</Text>
      <Text className="text-body text-link">
        {mode === "light" ? "Light" : "Dark"}
      </Text>
    </Pressable>
  );
}

export default function Profile() {
  const { state, signOut } = useAuth();
  if (state.status === "member") {
    const user = state.session.user;
    return (
      <CommunityProfile
        key={user.id}
        inTab
        email={user.email}
        settings={
          <Panel>
            <View className="gap-2 p-3">
              <ThemeSetting />
              <Button label="Sign out" onPress={signOut} />
            </View>
          </Panel>
        }
      />
    );
  }
  return (
    <AccountPanel title="Account" inTab>
      {state.status === "guest" ? (
        <Text className="text-body text-muted-text">
          Sign in with your Esports Fan account.
        </Text>
      ) : (
        <SessionNotice />
      )}
      <ThemeSetting />
      {state.status === "guest" && (
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
      )}
    </AccountPanel>
  );
}
