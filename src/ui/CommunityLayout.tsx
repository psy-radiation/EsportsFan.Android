import type { PropsWithChildren } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme";
import { Button, Empty, Failure, Loading, Panel } from "./common";

export function CommunityLayout({
  inTab,
  refresh,
  refreshing,
  children,
}: PropsWithChildren<{
  inTab?: boolean;
  refresh?: () => void;
  refreshing?: boolean;
}>) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      style={{ flex: 1 }}
      edges={inTab ? ["left", "right"] : ["left", "right", "bottom"]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 10,
          gap: 10,
          width: "100%",
          maxWidth: 720,
          alignSelf: "center",
        }}
        refreshControl={
          refresh ? (
            <RefreshControl
              onRefresh={refresh}
              refreshing={!!refreshing}
              colors={[colors.accent]}
              progressBackgroundColor={colors.surface}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function CommunityPanel({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  return (
    <Panel>
      <Text
        accessibilityRole="header"
        className="text-text font-bold px-3 pt-3 pb-2"
      >
        {title}
      </Text>
      {children}
    </Panel>
  );
}
export function PageFooter({
  status,
  error,
  empty,
  hasMore,
  retry,
  more,
}: {
  status: string;
  error?: string;
  empty?: string;
  hasMore: boolean;
  retry: () => void;
  more: () => void;
}) {
  if (error) return <Failure message={error} retry={retry} />;
  if (status === "loading" || status === "more")
    return (
      <Loading message={status === "more" ? "Loading more…" : "Loading…"} />
    );
  if (empty && status === "ready") return <Empty message={empty} />;
  if (hasMore && status === "ready")
    return (
      <View className="p-3">
        <Button label="Load more" onPress={more} />
      </View>
    );
  return null;
}
