import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";
import { useAuth } from "@/AuthProvider";
import { community } from "@/data/mobileCommunity";
import type { CommunityMember, FriendState } from "@/data/community";
import { useCommunityPage } from "@/useCommunityPage";
import { AccountPanel, SessionNotice } from "@/ui/AccountPanel";
import { CommunityAvatar } from "@/ui/CommunityAvatar";
import {
  CommunityLayout,
  CommunityPanel,
  PageFooter,
} from "@/ui/CommunityLayout";
import { Button } from "@/ui/common";

const lists = [
  ["incoming", "Incoming requests", "No incoming requests."],
  ["outgoing", "Sent requests", "No sent requests."],
  ["friends", "Friends", "No friends yet."],
] as const;
const identity = (member: CommunityMember) => member.memberId;

function Directory() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<FriendState>("friends");
  const [validation, setValidation] = useState("");
  const fetchPage = useCallback(
    async (offset: number, signal: AbortSignal) => {
      if (query)
        return { items: await community.search(query, signal), next: null };
      const page = await community.friends(group, offset, signal);
      return { items: page.items, next: page.nextOffset };
    },
    [group, query],
  );
  const list = useCommunityPage(
    query ? "search:" + query : group,
    0,
    fetchPage,
    identity,
  );
  const current = lists.find((entry) => entry[0] === group)!;

  function submit() {
    const text = draft.trim();
    if (/[\u0000-\u001f\u007f-\u009f]/.test(text)) {
      setValidation("Use a display name without control characters.");
      return;
    }
    setValidation("");
    Keyboard.dismiss();
    if (text === query) void list.refresh();
    else setQuery(text);
  }
  return (
    <CommunityLayout
      inTab
      refreshing={list.status === "refreshing"}
      refresh={list.refresh}
    >
      <CommunityPanel title="Find people">
        <View className="p-3 pt-0 gap-2">
          <TextInput
            accessibilityLabel="Search by display name"
            value={draft}
            onChangeText={setDraft}
            maxLength={40}
            returnKeyType="search"
            onSubmitEditing={submit}
            className="min-h-[48px] border border-control-border rounded-panel px-3 text-body text-text"
          />
          {validation && (
            <Text accessibilityRole="alert" className="text-danger">
              {validation}
            </Text>
          )}
          <View className="flex-row items-center gap-3">
            <Button label="Search" onPress={submit} />
            {draft || query ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setDraft("");
                  setQuery("");
                  setValidation("");
                  Keyboard.dismiss();
                }}
                className="min-h-[48px] justify-center px-2"
              >
                <Text className="text-link font-semibold">Clear search</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </CommunityPanel>
      <CommunityPanel title={query ? "Search results" : current[1]}>
        {!query && (
          <View className="flex-row flex-wrap gap-1 px-2 pb-2">
            {lists.map(([key, label]) => (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: group === key }}
                onPress={() => setGroup(key)}
                className={
                  group === key
                    ? "min-h-[48px] justify-center rounded-panel bg-accent px-2"
                    : "min-h-[48px] justify-center rounded-panel bg-background px-2"
                }
              >
                <Text
                  className={
                    group === key ? "text-on-accent font-semibold" : "text-text"
                  }
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {list.page?.items.map((member) => (
          <Pressable
            key={member.memberId}
            accessibilityRole="link"
            accessibilityHint="Open member profile"
            onPress={() =>
              router.push({
                pathname: "/members/[id]",
                params: { id: member.memberId },
              })
            }
            className="min-h-[48px] flex-row gap-3 items-center border-t border-border px-3 py-2"
          >
            <CommunityAvatar
              name={member.displayName}
              path={member.avatarUrl}
            />
            <Text className="text-body font-semibold text-text flex-1">
              {member.displayName}
            </Text>
          </Pressable>
        ))}
        <PageFooter
          status={list.status}
          error={list.error}
          empty={
            list.page?.items.length === 0
              ? query
                ? "No matching members."
                : current[2]
              : undefined
          }
          hasMore={list.page?.next != null}
          retry={list.retry}
          more={list.more}
        />
      </CommunityPanel>
    </CommunityLayout>
  );
}
export default function People() {
  const { state } = useAuth();
  if (state.status === "member")
    return <Directory key={state.session.user.id} />;
  return (
    <AccountPanel title="People" inTab>
      {state.status === "guest" ? (
        <>
          <Text className="text-body text-muted-text">
            Sign in to find members and see your friends.
          </Text>
          <Button
            label="Sign in"
            onPress={() =>
              router.push({
                pathname: "/sign-in",
                params: { returnCommunity: "1" },
              })
            }
          />
        </>
      ) : (
        <SessionNotice />
      )}
    </AccountPanel>
  );
}
