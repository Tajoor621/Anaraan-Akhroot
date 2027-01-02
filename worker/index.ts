import { blocked } from "../src/lib/policy.ts";
import { dayUTC } from "../src/lib/usage.ts";

type Env = {
  STUDIO_USERS: string;
  RECEIPT_SECRET: string;
  AI_HORDE_API_KEY?: string;
  CF_DAILY?: string;
  CF_FREE_CONFIRMED?: string;
  HORDE_DAILY?: string;
  AI?: { run: (model: string, data: object) => Promise<{ image: string }> };
  QUOTA: {
    get: (key: string) => Promise<string | null>;
    put: (
      key: string,
      value: string,
      options: { expirationTtl: number },
    ) => Promise<void>;
  };
};
type Tier = "normal" | "adult";
type Input = {
  task: string;
  provider?: string;
  tier: Tier;
  prompt: string;
  model?: string;
  seed?: number;
  size?: number;
  consent?: boolean;
  adultVerified?: boolean;
  userId: string;
  image?: unknown;
  jobId?: string;
};
type QuotaInfo = {
  total: number | null;
  used: number;
  remaining: number | null;
};
type GenerateResult = {
  imageBase64?: string;
  jobId?: string;
  wait?: number;
  mime?: string;
};
export interface ProviderAdapter {
  id: string;
  tier: Tier;
  isAvailable(userId: string): Promise<boolean>;
  generate(req: Input): Promise<GenerateResult>;
  getQuota(userId: string): Promise<QuotaInfo>;
}
function reply(data: object, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
const fail = (error: string, status = 400) => reply({ error }, status);
const api = "https://aihorde.net/api/v2/generate/";
async function horde(path: string, body?: object, key?: string) {
  const r = await fetch(api + path, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Client-Agent": "Anaaar-Akhroot:1:github.com/Tajoor621/Anaraan-Akhroot",
      ...(body
        ? { "Content-Type": "application/json", apikey: key || "0000000000" }
        : {}),
    },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) throw Error("provider unavailable");
  return r.json() as Promise<any>;
}
// Bind opaque queue receipts to the member, without storing prompts or images.
async function sign(secret: string, payload: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return Array.from(
    new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
async function run(req: Request, env: Env) {
  const url = new URL(req.url),
    path = url.pathname.replace(/^\/studio(?=\/)/, "");
  if (!env.RECEIPT_SECRET || env.RECEIPT_SECRET.length < 32)
    return fail("studio_not_configured", 503);
  const users = JSON.parse(env.STUDIO_USERS || "{}") as Record<string, string>;
  if (new Set(Object.values(users)).size !== Object.keys(users).length)
    return fail("duplicate_invitation", 503);
  const auth = req.headers.get("Authorization");
  const user = Object.keys(users).find(
    (u) =>
      /^[a-zA-Z0-9_-]{1,40}$/.test(u) &&
      typeof users[u] === "string" &&
      users[u].length >= 32 &&
      auth === "Bearer " + users[u],
  );
  if (!user || Object.keys(users).length > 4) return fail("unauthorized", 401);
  const date = dayUTC();
  // Member reservations, not estimates of the account-wide Neuron balance.
  const limit = Number(env.CF_DAILY || 0);
  const queueLimit =
    env.HORDE_DAILY === undefined ? null : Number(env.HORDE_DAILY);
  if (
    queueLimit !== null &&
    (!Number.isSafeInteger(queueLimit) || queueLimit < 0)
  )
    return fail("invalid_daily_limit", 503);
  const cf =
    env.CF_FREE_CONFIRMED === "true" &&
    env.AI &&
    Number.isSafeInteger(limit) &&
    limit > 0
      ? limit
      : 0;
  const key = (id: string) => ["quota", user, id, date].join(":");
  async function quota(id: string): Promise<QuotaInfo> {
    const total = id === "cloudflare" ? cf : queueLimit;
    const used = Number((await env.QUOTA.get(key(id))) || 0);
    if (!Number.isSafeInteger(used) || used < 0) throw Error("invalid ledger");
    return {
      total,
      used,
      remaining: total === null ? null : Math.max(0, total - used),
    };
  }
  if (path === "/quota" && req.method === "GET") {
    if (url.searchParams.get("userId") !== user) return fail("forbidden", 403);
    return reply({
      dateUTC: date,
      cloudflare: await quota("cloudflare"),
      horde: await quota("horde"),
      hf: null,
      perchance: null,
    });
  }
  if (path !== "/generate" || req.method !== "POST")
    return fail("not_found", 404);
  if (!req.headers.get("Content-Type")?.startsWith("application/json"))
    return fail("json_required");
  const text = await req.text();
  if (text.length > 8192) return fail("too_large", 413);
  let b: Input;
  try {
    b = JSON.parse(text);
  } catch {
    return fail("invalid_json");
  }
  if (!b || b.userId !== user || b.consent !== true || b.adultVerified !== true)
    return fail("consent_required", 403);
  if (b.image !== undefined || b.task !== "text2img")
    return fail("local_only", 403);
  if (b.tier !== "normal" && b.tier !== "adult") return fail("invalid_tier");
  if (b.jobId) {
    const [id, tier, expiry, signature] = String(b.jobId).split(".");
    if (
      !/^[a-zA-Z0-9-]{1,80}$/.test(id) ||
      !["adult", "normal"].includes(tier) ||
      !(+expiry > Date.now()) ||
      signature !==
        (await sign(env.RECEIPT_SECRET, [user, id, tier, expiry].join(".")))
    )
      return fail("invalid_job", 403);
    const check = await horde("check/" + id);
    if (check.faulted) return fail("provider_failed", 502);
    if (!check.done)
      return reply(
        { provider: "horde", tier, jobId: b.jobId, wait: check.wait_time },
        202,
      );
    const item = (await horde("status/" + id)).generations?.[0];
    if (
      !item?.img ||
      item.censored ||
      item.state !== "ok" ||
      item.gen_metadata?.some(
        (m: any) => m.type === "censorship" || m.value === "csam",
      ) ||
      !/^[a-zA-Z0-9+/]+=*$/.test(item.img)
    )
      return fail("result_withheld", 422);
    return reply({
      provider: "horde",
      tier,
      imageBase64: item.img,
      mime: "image/webp",
      quotaRemaining: null,
    });
  }
  if (
    typeof b.prompt !== "string" ||
    !b.prompt.trim() ||
    b.prompt.length > 1500 ||
    blocked(b.prompt)
  )
    return fail("blocked", 403);
  if (b.provider && !["auto", "horde", "cloudflare"].includes(b.provider))
    return fail("provider_disabled");
  const adult = b.tier === "adult";
  const adapters: ProviderAdapter[] = [
    {
      id: "cloudflare",
      tier: "normal",
      isAvailable: async () => !adult && cf > 0,
      getQuota: () => quota("cloudflare"),
      generate: async () => {
        const result = await env.AI!.run(
          "@cf/black-forest-labs/flux-1-schnell",
          { prompt: b.prompt, steps: 4 },
        );
        if (!result.image) throw Error("no image");
        return { imageBase64: result.image, mime: "image/jpeg" };
      },
    },
    {
      id: "horde",
      tier: b.tier,
      isAvailable: async () => true,
      getQuota: () => quota("horde"),
      generate: async () => {
        const size = b.size === 576 ? 576 : 512;
        const model = ["Juggernaut XL", "Lyriel", "stable_diffusion"].includes(
          b.model || "",
        )
          ? b.model
          : "Juggernaut XL";
        const { id } = await horde(
          "async",
          {
            prompt: b.prompt,
            nsfw: adult,
            censor_nsfw: !adult,
            trusted_workers: true,
            shared: !env.AI_HORDE_API_KEY,
            r2: false,
            models: [model],
            params: {
              width: size,
              height: size,
              n: 1,
              steps: 18,
              seed: String(Number(b.seed) >>> 0),
            },
          },
          env.AI_HORDE_API_KEY,
        );
        if (!id || !/^[a-zA-Z0-9-]{1,80}$/.test(id)) throw Error("no job");
        const ticket = [id, b.tier, Date.now() + 3600000].join(".");
        return {
          jobId:
            ticket +
            "." +
            (await sign(env.RECEIPT_SECRET, user + "." + ticket)),
        };
      },
    },
  ];
  for (const p of adapters) {
    if (b.provider && b.provider !== "auto" && b.provider !== p.id) continue;
    if (!(await p.isAvailable(user))) continue;
    const q = await p.getQuota(user);
    if (q.remaining === 0) continue;
    // Reserve before the provider call. KV is eventually consistent, not an atomic billing fence.
    await env.QUOTA.put(key(p.id), String(q.used + 1), {
      expirationTtl: 172800,
    });
    let result: GenerateResult;
    try {
      result = await p.generate(b);
    } catch (error) {
      // Only a provider capacity error can trigger fallback. Never resend a refusal.
      if (
        p.id === "cloudflare" &&
        (!b.provider || b.provider === "auto") &&
        error instanceof Error &&
        /\b(429|quota exceeded|daily limit exceeded)\b/i.test(error.message)
      )
        continue;
      throw error;
    }
    return reply(
      {
        ...result,
        tier: b.tier,
        provider: p.id,
        quotaRemaining: q.remaining === null ? null : q.remaining - 1,
      },
      result.jobId ? 202 : 200,
    );
  }
  return fail("quota_exhausted", 429);
}
export default {
  async fetch(req: Request, env: Env) {
    try {
      return await run(req, env);
    } catch {
      return fail("studio_unavailable", 503);
    }
  },
};
