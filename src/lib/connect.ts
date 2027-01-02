import { strictFree } from "../config";
import { decrypt, encrypt } from "./crypto";
import { getDB, getSettings } from "./db";
import { pollinationsKeyProvider as provider } from "./providers/pollinations";

const redirect = new URL(import.meta.env.BASE_URL, location.origin).href;
const pending = "anaaar-akhroot.oauth";
const base64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
export async function connect(key: CryptoKey, draft: string) {
  if (strictFree) throw Error("Credit-based sign-in is disabled.");
  const verifier = base64(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  const state = crypto.randomUUID();
  sessionStorage.setItem(
    pending,
    await encrypt(
      JSON.stringify({
        verifier,
        state,
        draft,
        expires: Date.now() + 15 * 60_000,
      }),
      key,
    ),
  );
  const query = new URLSearchParams({
    response_type: "code",
    redirect_uri: redirect,
    scope: "generate",
    state,
    code_challenge: base64(new Uint8Array(digest)),
    code_challenge_method: "S256",
  });
  location.assign("https://enter.pollinations.ai/authorize?" + query);
}
export function finishConnection(key: CryptoKey) {
  const query = new URLSearchParams(location.search);
  if (!query.has("code") && !query.has("error")) return;
  history.replaceState(null, "", location.pathname);
  return exchange(query, key);
}
async function exchange(query: URLSearchParams, key: CryptoKey) {
  const saved = sessionStorage.getItem(pending);
  sessionStorage.removeItem(pending);
  if (!saved) throw Error("Connection expired. Reconnect in the same browser.");
  const { verifier, state, expires, draft } = JSON.parse(
    await decrypt(saved, key),
  );
  const code = query.get("code");
  if (!code || state !== query.get("state") || Date.now() > expires)
    throw Error("Authorization cancelled or expired. Reconnect in Settings.");
  if ((await getSettings()).zeroCost !== false)
    throw Error("Zero-cost mode blocks account authorization.");
  const response = await fetch(
    "https://enter.pollinations.ai/api/oauth/token",
    {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        redirect_uri: redirect,
        code,
        code_verifier: verifier,
      }),
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
    },
  );
  if (!response.ok)
    throw Error("Connection failed. Authorize again in Settings.");
  const { access_token } = await response.json();
  if (typeof access_token !== "string" || !access_token.startsWith("sk_"))
    throw Error("No valid generation key returned.");
  const keyCiphertext = await encrypt(access_token, key);
  await (
    await getDB()
  ).put("providers", {
    id: provider.id,
    label: provider.label,
    capability: provider.capabilities,
    tosUrl: provider.tosUrl,
    adultAllowed: false,
    endpoint: provider.id,
    keyCiphertext,
  });
  return JSON.parse(draft);
}
