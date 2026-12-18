import * as SecureStore from "expo-secure-store";
import { fetch } from "expo/fetch";
import { createSession } from "./auth";

import { apiUrl } from "./config";
const key = "esports-fan.mobile-session";
export const session = createSession(
  apiUrl,
  {
    read: () => SecureStore.getItemAsync(key),
    write: (value) => SecureStore.setItemAsync(key, value),
    clear: () => SecureStore.deleteItemAsync(key),
  },
  fetch,
);
