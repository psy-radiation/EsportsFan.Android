import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Panel, Empty } from "./common";
export function Placeholder({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1 }}>
      <ScrollView className="p-3">
        <Panel>
          <Text
            accessibilityRole="header"
            className="text-text font-bold text-lg px-4 pt-4"
          >
            {title}
          </Text>
          <Empty message={message} />
        </Panel>
      </ScrollView>
    </SafeAreaView>
  );
}
