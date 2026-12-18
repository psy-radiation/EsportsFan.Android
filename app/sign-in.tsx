import { useCallback, useRef, useState, type ComponentRef } from "react";
import {
  Redirect,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { Text, TextInput } from "react-native";
import { useAuth } from "@/AuthProvider";
import { ApiError } from "@/data/http";
import { useTheme } from "@/theme";
import { AccountPanel, SessionNotice } from "@/ui/AccountPanel";
import { Button, Loading } from "@/ui/common";

function loginError(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400: {
        const fields = error.problem?.errors;
        const messages = Object.values(fields ?? {})
          .flat()
          .filter((message) => typeof message === "string");
        return messages.join(" ") || "Check your email and password.";
      }
      case 401:
        return "Sign-in failed. Check your email and password, or try signing in on the website.";
      case 403:
        return "This account cannot sign in to the app.";
      case 413:
        return "The sign-in request is too large.";
      case 429:
        return "Too many attempts. Wait a moment and try again.";
      case 503:
        return "Mobile sign-in is unavailable. Try again later.";
    }
  }
  return "Could not complete sign-in. Check your connection and try again.";
}

export default function SignIn() {
  const { state, signIn } = useAuth();
  const { matchId, matchSource, returnCommunity } = useLocalSearchParams<{
    matchId?: string;
    matchSource?: string;
    returnCommunity?: string;
  }>();
  const { colors } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const inputStyle =
    "min-h-[48px] rounded-panel border border-control-border bg-surface px-3 text-body text-text focus:border-focus";

  async function submit() {
    if (pending.current) return;
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+$/.test(address)) {
      setMessage("Enter the email address you use to sign in.");
      return;
    }
    if (!password) {
      setMessage("Enter your password.");
      return;
    }
    pending.current = true;
    setLoading(true);
    setMessage("");
    try {
      await signIn({ email: address, password });
      setPassword("");
    } catch (error) {
      setMessage(loginError(error));
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }

  const returnToMatch = !!matchId && /^\d+$/.test(matchId);
  useFocusEffect(
    useCallback(() => {
      if (state.status === "member" && returnCommunity === "1") {
        if (router.canGoBack()) router.back();
        else router.replace("/people");
      } else if (state.status === "member" && returnToMatch && matchId) {
        router.dismissTo({
          pathname: "/matches/[id]",
          params: {
            id: matchId,
            ...(matchSource === "football" ? { source: "football" } : {}),
          },
        });
      }
    }, [state.status, returnToMatch, matchId, matchSource, returnCommunity]),
  );

  if (state.status === "member")
    return returnToMatch || returnCommunity === "1" ? null : (
      <Redirect href="/profile" />
    );

  return (
    <AccountPanel title="Sign in to Esports Fan">
      {state.status === "guest" ? (
        <>
          <Text className="text-body font-semibold text-text">Email</Text>
          <TextInput
            accessibilityLabel="Email"
            className={inputStyle}
            value={email}
            onChangeText={setEmail}
            editable={!loading}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            keyboardType="email-address"
            returnKeyType="next"
            onSubmitEditing={() => passwordInput.current?.focus()}
            selectionColor={colors.focus}
          />
          <Text className="text-body font-semibold text-text">Password</Text>
          <TextInput
            ref={passwordInput}
            accessibilityLabel="Password"
            className={inputStyle}
            value={password}
            onChangeText={setPassword}
            editable={!loading}
            secureTextEntry
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={submit}
            selectionColor={colors.focus}
          />
          {!!message && (
            <Text accessibilityRole="alert" className="text-body text-danger">
              {message}
            </Text>
          )}
          {loading ? (
            <Loading message="Signing in…" />
          ) : (
            <Button label="Sign in" onPress={submit} />
          )}
        </>
      ) : (
        <SessionNotice />
      )}
    </AccountPanel>
  );
}
