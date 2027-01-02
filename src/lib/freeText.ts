import { decrypt } from "./crypto";
import {
  countUsage,
  getSettings,
  logAudit,
  verified,
  type ProviderKey,
} from "./db";
import { preflight } from "./safety";
import { managed } from "./studio";
import { dayUTC } from "./usage";
import { useSettings } from "../stores/settings";

export const freeText = {
  id: "openrouter-free",
  label: "OpenRouter · Free prompt helper",
  capabilities: ["chat"],
  tosUrl: "https://openrouter.ai/terms",
  adultAllowed: false,
};
export type Allowance = { date: string; remaining: number; limit: number };

async function request(token: string, body?: object) {
  const res = await fetch(
    "https://openrouter.ai/api/v1/" + (body ? "chat/completions" : "key"),
    {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: "Bearer " + token,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    },
  );
  if (!res.ok)
    throw Error(
      res.status === 401
        ? "Replace the OpenRouter key in Settings."
        : res.status === 429
          ? "Free prompt limit reached. Try later."
          : "Free prompt service unavailable. No paid retry.",
    );
  return res.json();
}

export async function runHelper(
  account: ProviderKey,
  update: (a: Allowance) => void,
  prompt?: string,
) {
  const key = useSettings.getState().sessionKey;
  if (
    !key ||
    managed ||
    account.id !== freeText.id ||
    !verified(await getSettings())
  )
    throw Error("Unlock your verified vault.");
  if (prompt !== undefined) {
    if (!prompt.trim() || prompt.length > 1500)
      throw Error("Use a prompt of 1–1,500 characters.");
    const check = await preflight(
      prompt,
      undefined,
      freeText.id,
      "prompt-help",
    );
    if (!check.ok) throw Error(check.reason);
  }
  const token = await decrypt(account.keyCiphertext, key);
  const { data } = await request(token);
  if (key !== useSettings.getState().sessionKey)
    throw Error("Unlock your vault.");
  const q = data?.free_model_daily_requests;
  if (
    data?.is_free_tier !== true ||
    !Number.isSafeInteger(q?.limit) ||
    !Number.isSafeInteger(q?.remaining) ||
    q.remaining < 0 ||
    q.limit < q.remaining
  )
    throw Error("A free account with a verifiable daily balance is required.");
  const allowance = { date: dayUTC(), limit: q.limit, remaining: q.remaining };
  update(allowance);
  if (prompt === undefined) return;
  if (!q.remaining) throw Error("No free requests left. Resets at 00:00 UTC.");
  if (key !== useSettings.getState().sessionKey)
    throw Error("Unlock your vault.");
  await logAudit("prompt-help", freeText.id, "allowed");
  const result = await request(token, {
    model: "openrouter/free",
    max_tokens: 250,
    provider: { max_price: { prompt: 0, completion: 0, request: 0, image: 0 } },
    messages: [
      {
        role: "system",
        content:
          "Rewrite this as one concise, non-explicit visual prompt for a fictional scene. Keep people clearly adult. Refine light, composition and camera details. Return only the revised prompt.",
      },
      { role: "user", content: prompt },
    ],
  });
  if (key !== useSettings.getState().sessionKey)
    throw Error("Unlock your vault.");
  update({ ...allowance, remaining: q.remaining - 1 });
  await countUsage(freeText.id);
  const text = result?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim() || text.length > 1500)
    throw Error("No usable draft returned.");
  const check = await preflight(text, undefined, freeText.id, "prompt-result");
  if (!check.ok)
    throw Error(
      "The returned draft failed the local safety check. Your prompt is unchanged.",
    );
  return text.trim();
}
