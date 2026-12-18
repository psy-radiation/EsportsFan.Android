# Esports Fan for Android

Expo SDK 58 · React Native 0.88 · strict TypeScript · Expo Router · NativeWind 4

Run `npm ci` on a fresh checkout, then `npm start`. Use [Expo Go for Android SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58) on the same network. Development was checked with Node 24.15.0 and npm 11.12.1.

Matches loads the public esports feed. Matches groups in-progress, upcoming and postponed fixtures. Results shows finished and canceled fixtures. Football displays a placeholder pending mobile API support. Open Filters to select a game and minimum tier. Tap a row for match details, pull down to refresh, and use Back to return to the list.

Sign in with the email and password from your Esports Fan account. Profile shows your account summary, theme and sign-out. People supports display-name search, relationship lists and read-only member profiles. Profile includes server stats and grouped prediction history. See the [handoff plan](../EsportsFan/docs/android-handoff/08-android-implementation-plan.md) in the sibling website project for boundaries and next steps.

## API origin

The app defaults to https://esports-fan.org. Copy .env.example to .env.local and set EXPO_PUBLIC_API_URL to the HTTPS origin for a local Web backend, then reload Expo Go. Android must be able to reach the host and trust its certificate. Changing origins clears the saved session. Expo public variables are included in the bundle, so the URL is the only value needed here.

## Checks

- `node --test *.test.cjs`
- `npx tsc --noEmit`
- `npx expo-doctor`
- `npx expo install --check`
- `npx expo export --platform android`

For device acceptance, check large fonts, system bars, Back, tab state, theme restoration after a cold start and TalkBack labels.







