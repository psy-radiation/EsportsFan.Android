import { Image } from "expo-image";
import { useState } from "react";
import { Text, View } from "react-native";

export function Logo({
  name,
  url,
  size = 24,
  fallback,
}: {
  name?: string;
  url?: string | null;
  size?: number;
  fallback?: string;
}) {
  const [failed, setFailed] = useState<string>();
  const style = { width: size, height: size };
  if (url && url !== failed)
    return (
      <Image
        source={{ uri: url }}
        recyclingKey={url}
        style={style}
        contentFit="contain"
        onError={() => setFailed(url)}
      />
    );
  return (
    <View
      style={style}
      className="rounded bg-background items-center justify-center"
    >
      <Text accessible={false} className="text-muted-text font-bold">
        {fallback || (Array.from(name ?? "")[0]?.toUpperCase() ?? "?")}
      </Text>
    </View>
  );
}
