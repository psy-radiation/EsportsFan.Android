import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { loadAvatar } from "@/data/mobileCommunity";

export function CommunityAvatar({
  path,
  name,
  size = 36,
}: {
  path: string | null;
  name: string;
  size?: number;
}) {
  const [image, setImage] = useState<{ path: string; uri: string }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    loadAvatar(path, controller.signal)
      .then((uri) => {
        if (uri && !controller.signal.aborted) setImage({ path, uri });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [path]);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toUpperCase() ?? "")
      .join("") || "?";
  return (
    <View
      accessible={false}
      style={{ width: size, height: size }}
      className="rounded-full overflow-hidden border border-border bg-background items-center justify-center"
    >
      {image && image.path === path ? (
        <Image
          source={{ uri: image.uri }}
          style={{ width: size, height: size }}
          cachePolicy="none"
          contentFit="cover"
          onError={() => setImage(undefined)}
        />
      ) : (
        <Text className="text-body text-text font-bold">{initials}</Text>
      )}
    </View>
  );
}
