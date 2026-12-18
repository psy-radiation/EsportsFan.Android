import type { PropsWithChildren } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/AuthProvider";
import { Button, Failure, Loading, Panel } from "./common";

export function AccountPanel({
  children,
  title,
  inTab,
}: PropsWithChildren<{ title: string; inTab?: boolean }>) {
  return (
    <SafeAreaView
      edges={inTab ? ["left", "right"] : ["left", "right", "bottom"]}
      style={{ flex: 1 }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 12,
          width: "100%",
          maxWidth: 480,
          alignSelf: "center",
        }}
      >
        <Panel>
          <View className="gap-3 p-4">
            <Text
              accessibilityRole="header"
              className="text-lg font-bold text-text"
            >
              {title}
            </Text>
            {children}
          </View>
        </Panel>
      </ScrollView>
    </SafeAreaView>
  );
}

export function SessionNotice() {
  const { state, restore, signOut } = useAuth();
  if (state.status === "checking")
    return <Loading message="Checking account…" />;
  if (state.status === "clearError")
    return (
      <Failure message="Could not remove the saved session." retry={signOut} />
    );
  if (state.status === "restoreError") {
    return (
      <>
        <Failure
          message="Could not verify your session. Check your connection and try again."
          retry={restore}
        />
        <Button label="Clear saved session" onPress={signOut} />
      </>
    );
  }
  return null;
}
