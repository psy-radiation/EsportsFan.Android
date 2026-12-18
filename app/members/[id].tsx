import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/AuthProvider";
import { AccountPanel, SessionNotice } from "@/ui/AccountPanel";
import { CommunityProfile } from "@/ui/CommunityProfile";
import { Button } from "@/ui/common";

export default function MemberProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useAuth();
  if (state.status === "member")
    return (
      <CommunityProfile key={state.session.user.id + "/" + id} memberId={id} />
    );
  return (
    <AccountPanel title="Member profile">
      {state.status === "guest" ? (
        <Button
          label="Sign in"
          onPress={() =>
            router.push({
              pathname: "/sign-in",
              params: { returnCommunity: "1" },
            })
          }
        />
      ) : (
        <SessionNotice />
      )}
    </AccountPanel>
  );
}
