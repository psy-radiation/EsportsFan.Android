import { router } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { community } from "@/data/mobileCommunity";
import type { HistoryMatch, MemberProfile } from "@/data/community";
import { games } from "@/data/models";
import { useCommunityPage } from "@/useCommunityPage";
import { CommunityAvatar } from "./CommunityAvatar";
import { CommunityLayout, CommunityPanel, PageFooter } from "./CommunityLayout";
import { Logo } from "./Logo";
import { winRate } from "./winRate";
import { Badge } from "./common";

const memberKey = (profile: MemberProfile) => profile.memberId;
const matchKey = (match: HistoryMatch) => match.source + "/" + match.matchId;
function gameName(key: string) {
  if (key === "football") return "Football";
  return Object.hasOwn(games, key) ? games[key as keyof typeof games] : key;
}
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const timestamp = (value: string) => date.format(new Date(value));

function Statistics({ stats }: { stats: MemberProfile["stats"] }) {
  const [tierOne, setTierOne] = useState(false);
  const summary = tierOne ? stats.tierOneOverall : stats;
  const breakdown = tierOne ? stats.tierOne : stats.all;
  const lines = [
    ["Winner", breakdown.winner],
    ["Exact score", breakdown.exactScore],
    ["Totals", breakdown.totals],
    ["Map winner", breakdown.mapWinner],
  ] as const;
  return (
    <CommunityPanel title="Prediction stats">
      <View className="gap-2 px-3 pb-3">
        <View className="flex-row flex-wrap gap-2">
          {(["All", "Top tier + football"] as const).map((label, index) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: tierOne === (index === 1) }}
              onPress={() => setTierOne(index === 1)}
              className={
                tierOne === (index === 1)
                  ? "min-h-[48px] justify-center rounded-panel bg-accent px-2"
                  : "min-h-[48px] justify-center rounded-panel bg-background px-2"
              }
            >
              <Text
                className={
                  tierOne === (index === 1)
                    ? "text-on-accent font-semibold"
                    : "text-text"
                }
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text className="text-text text-body font-semibold">
          {!tierOne ? stats.total + " picks · " : ""}
          {summary.correct || summary.incorrect
            ? summary.correct + " correct · " + summary.incorrect + " incorrect"
            : "No settled wins or losses"}
        </Text>
        {lines.map(([label, count]) => {
          if (!count) return null;
          const rate = winRate(count);
          return (
            <View
              key={label}
              className="flex-row flex-wrap items-baseline gap-x-2 border-t border-border pt-2"
            >
              <Text className="text-text">{label}</Text>
              <Text
                className="ml-auto max-w-full text-right text-meta text-muted-text tabular-nums"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                <Text className={rate.color}>{rate.label}</Text>
                {"  "}
                {count.correct} correct · {count.incorrect} incorrect
              </Text>
            </View>
          );
        })}
      </View>
    </CommunityPanel>
  );
}

function ProfileSummary({
  profile,
  email,
}: {
  profile: MemberProfile;
  email?: string | null;
}) {
  const relation = profile.relationship?.state;
  return (
    <CommunityPanel title="Profile">
      <View className="gap-2 px-3 pb-3">
        <View className="flex-row items-center gap-3">
          <CommunityAvatar
            path={profile.avatarUrl}
            name={profile.displayName}
            size={48}
          />
          <View className="flex-1">
            <Text className="text-text text-lg font-bold">
              {profile.displayName}
            </Text>
            {email && email !== profile.displayName && (
              <Text className="text-meta text-muted-text">{email}</Text>
            )}
            {relation && relation !== "none" && (
              <Text className="text-meta text-muted-text">
                {relation === "friends"
                  ? "Friends"
                  : relation === "incoming"
                    ? "Friend request received"
                    : "Friend request sent"}
              </Text>
            )}
          </View>
        </View>
        {profile.favoriteGameKeys.length > 0 && (
          <View className="flex-row flex-wrap gap-2">
            {profile.favoriteGameKeys.map((key) => (
              <Badge key={key}>{gameName(key)}</Badge>
            ))}
          </View>
        )}
        {profile.favoriteTeams.length > 0 && (
          <View className="gap-2 border-t border-border pt-2">
            <Text className="text-meta text-muted-text font-semibold">
              Favorite teams
            </Text>
            {profile.favoriteTeams.map((team) => (
              <View
                key={team.gameKey + "/" + team.teamId}
                className="flex-row items-center gap-2"
              >
                <Logo
                  name={team.name ?? undefined}
                  url={
                    team.imageUrl?.startsWith("https://") ? team.imageUrl : null
                  }
                />
                <Text className="text-text text-body flex-1">
                  {team.name ?? "Team unavailable"}
                </Text>
                {team.gameKey && (
                  <Text className="text-meta text-muted-text">
                    {gameName(team.gameKey)}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}
      </View>
    </CommunityPanel>
  );
}

function SavedThought({
  title,
  thought,
}: {
  title: string;
  thought: NonNullable<HistoryMatch["note"]>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        className="min-h-[48px] flex-row items-center justify-between"
      >
        <Text className="text-link font-semibold">{title}</Text>
        <Text className="text-muted-text">{open ? "▴" : "▾"}</Text>
      </Pressable>
      {open && (
        <>
          <Text className="text-body text-text">{thought.body}</Text>
          <Text className="text-meta text-muted-text">
            {timestamp(thought.createdAtUtc)}
          </Text>
        </>
      )}
    </View>
  );
}
function HistoryCard({ match }: { match: HistoryMatch }) {
  const clickable = match.source === "esports" && match.mobileMatchAvailable;
  const header = (
    <>
      {[
        { name: match.firstTeam, image: match.firstTeamImageUrl },
        { name: match.secondTeam, image: match.secondTeamImageUrl },
      ].map((team, i) => (
        <View key={i} className="flex-row items-center gap-2">
          <Logo name={team.name ?? undefined} url={team.image} />
          <Text className="text-body text-text font-bold flex-1">
            {team.name ?? "Team unavailable"}
          </Text>
        </View>
      ))}
      <Text className="text-meta text-muted-text">
        {[
          match.gameKey && gameName(match.gameKey),
          match.competition,
          timestamp(match.activityAtUtc),
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
    </>
  );
  return (
    <View className="border-t border-border gap-2 px-3 py-2">
      {clickable ? (
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Open match details"
          className="gap-1"
          onPress={() =>
            router.push({
              pathname: "/matches/[id]",
              params: { id: String(match.matchId) },
            })
          }
        >
          {header}
        </Pressable>
      ) : (
        <View className="gap-1">{header}</View>
      )}
      {match.picks.map((pick, index) => (
        <View
          key={pick.market + "/" + pick.mapId + "/" + index}
          className="flex-row items-center gap-2"
        >
          {pick.selectionImageUrl && (
            <Logo name={pick.selection} url={pick.selectionImageUrl} />
          )}
          <Text className="text-body text-text flex-1">
            {pick.marketLabel} · {pick.selection}
          </Text>
          <Text
            className={
              pick.outcome === "correct"
                ? "text-meta text-success capitalize"
                : pick.outcome === "incorrect"
                  ? "text-meta text-prediction-loss capitalize"
                  : "text-meta text-muted-text capitalize"
            }
          >
            {pick.outcome}
          </Text>
        </View>
      ))}
      {match.note && (
        <SavedThought title="Pre-match thoughts" thought={match.note} />
      )}
      {match.reflection && (
        <SavedThought
          title="Post-match reflection"
          thought={match.reflection}
        />
      )}
    </View>
  );
}

export function CommunityProfile({
  memberId,
  inTab,
  email,
  settings,
}: {
  memberId?: string;
  inTab?: boolean;
  email?: string | null;
  settings?: ReactNode;
}) {
  const key = memberId ?? "me";
  const fetchProfile = useCallback(
    async (_: number, signal: AbortSignal) => ({
      items: [await community.profile(memberId, signal)],
      next: null,
    }),
    [memberId],
  );
  const fetchHistory = useCallback(
    async (page: number, signal: AbortSignal) => {
      const result = await community.history(memberId, page, signal);
      return { items: result.items, next: result.hasNext ? page + 1 : null };
    },
    [memberId],
  );
  const profile = useCommunityPage(key, 0, fetchProfile, memberKey);
  const history = useCommunityPage(key, 1, fetchHistory, matchKey);
  const user = profile.page?.items[0];
  return (
    <CommunityLayout
      inTab={inTab}
      refreshing={
        profile.status === "refreshing" || history.status === "refreshing"
      }
      refresh={() => {
        void profile.refresh();
        void history.refresh();
      }}
    >
      {user && (
        <>
          <ProfileSummary profile={user} email={email} />
          <Statistics stats={user.stats} />
        </>
      )}
      {(!user || profile.error) && (
        <CommunityPanel title="Profile">
          <PageFooter
            status={profile.status}
            error={profile.error}
            hasMore={false}
            retry={profile.retry}
            more={profile.more}
          />
        </CommunityPanel>
      )}
      {settings}
      <CommunityPanel title="Prediction history">
        {history.page?.items.map((match) => (
          <HistoryCard key={matchKey(match)} match={match} />
        ))}
        <PageFooter
          status={history.status}
          error={history.error}
          empty={
            history.page?.items.length === 0
              ? "No saved picks, notes, or reflections yet."
              : undefined
          }
          hasMore={history.page?.next != null}
          retry={history.retry}
          more={history.more}
        />
      </CommunityPanel>
    </CommunityLayout>
  );
}
