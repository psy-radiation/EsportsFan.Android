import type { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useTheme } from "../theme";

export function Panel({ children }: PropsWithChildren) {
  return (
    <View className="rounded-panel border border-border bg-surface overflow-hidden">
      {children}
    </View>
  );
}
export function Button({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[48px] items-center justify-center px-4 rounded-panel bg-accent active:bg-accent-hover"
    >
      <Text className="text-body font-semibold text-on-accent">{label}</Text>
    </Pressable>
  );
}
export function Badge({ children }: PropsWithChildren) {
  return (
    <Text className="border border-border rounded px-1 text-meta font-semibold text-muted-text">
      {children}
    </Text>
  );
}
export function Loading({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View className="flex-row justify-center gap-2 p-4">
      <ActivityIndicator color={colors.accent} />
      <Text accessibilityLiveRegion="polite" className="text-body text-text">
        {message}
      </Text>
    </View>
  );
}
export function Empty({
  message,
  children,
}: PropsWithChildren<{ message: string }>) {
  return (
    <View className="p-4 gap-3">
      <Text
        accessibilityLiveRegion="polite"
        className="text-body text-muted-text"
      >
        {message}
      </Text>
      {children}
    </View>
  );
}
export function Failure({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <View className="p-4 gap-3">
      <Text accessibilityRole="alert" className="text-body text-danger">
        {message}
      </Text>
      <Button label="Retry" onPress={retry} />
    </View>
  );
}
