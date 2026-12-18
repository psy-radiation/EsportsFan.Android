import { fetch } from "expo/fetch";
import { apiUrl } from "./config";
import { session } from "./session";
import { createCommunity, avatarAddress } from "./community";

export const community = createCommunity(apiUrl, fetch, session.currentToken);

export async function loadAvatar(path: string | null, signal: AbortSignal) {
  const uri = avatarAddress(apiUrl, path);
  const token = session.currentToken();
  if (!uri || !token) return null;
  const response = await fetch(uri, {
    signal,
    redirect: "error",
    credentials: "omit",
    headers: { Authorization: "Bearer " + token, Accept: "image/png" },
  });
  if (
    !response.ok ||
    response.headers.get("content-type")?.split(";")[0] !== "image/png"
  )
    return null;
  const bytes = new Uint8Array(await response.arrayBuffer());
  return "data:image/png;base64," + encodeBase64(bytes);
}

function encodeBase64(bytes: Uint8Array) {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let encoded = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i],
      b = bytes[i + 1] ?? 0,
      c = bytes[i + 2] ?? 0;
    encoded +=
      alphabet[a >> 2] +
      alphabet[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : "=") +
      (i + 2 < bytes.length ? alphabet[c & 63] : "=");
  }
  return encoded;
}
