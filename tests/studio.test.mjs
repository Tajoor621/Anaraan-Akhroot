import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.ts";
import { nextUsage, auditEvent, dayUTC } from "../src/lib/usage.ts";
const token = "test-only-".repeat(4);
const input = {
  tier: "normal",
  task: "text2img",
  prompt: "a fictional adult in a garden",
  userId: "alice",
  consent: true,
  adultVerified: true,
};
function setup() {
  const data = new Map(),
    calls = [];
  const env = {
    RECEIPT_SECRET: "mock-only".repeat(5),
    STUDIO_USERS: JSON.stringify({ alice: token }),
    CF_DAILY: "1",
    CF_FREE_CONFIRMED: "true",
    AI: {
      run: async (model) => {
        calls.push(model);
        return { image: "YWJj" };
      },
    },
    QUOTA: {
      get: async (id) => data.get(id),
      put: async (id, value) => data.set(id, value),
    },
  };
  const request = async (body, auth = token) =>
    worker.fetch(
      new Request(
        "https://studio.test/" + (body ? "generate" : "quota?userId=alice"),
        {
          headers: {
            Authorization: "Bearer " + auth,
            "content-type": "application/json",
          },
          ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
        },
      ),
      env,
    );
  return { request, data, calls, env };
}
test("UTC day, immutable event fields and usage rollover", () => {
  const time = Date.parse("2026-01-02T23:59:59Z");
  const row = nextUsage("horde", undefined, time);
  assert.equal(nextUsage("horde", row, time).count, 2);
  assert.equal(nextUsage("horde", row, time + 1000).count, 1);
  assert.deepEqual(
    Object.keys(auditEvent("horde", "image", "blocked")).sort(),
    ["id", "provider", "result", "task", "ts"],
  );
});
test("allowlist, consent, uploaded images, paid providers and prohibited prompts fail before fetch", async (t) => {
  const { request, calls, data } = setup();
  const http = t.mock.method(globalThis, "fetch", () => {
    throw Error("Unexpected HTTP");
  });
  assert.equal((await request(input, "wrong")).status, 401);
  for (const extra of [
    { userId: "eve" },
    { consent: false },
    { adultVerified: false },
    { image: "flagged" },
    { task: "img2img" },
    { prompt: "t.e.e.n" },
    { provider: "venice" },
    { provider: "fal" },
    { provider: "replicate" },
    { provider: "pollinations" },
  ]) {
    assert.ok((await request({ ...input, ...extra })).status >= 400);
  }
  assert.equal(http.mock.callCount(), 0);
  assert.equal(calls.length + data.size, 0);
});
test("Worker KV cap, automatic fallback, queue receipt, censorship and adult isolation", async (t) => {
  const { request, calls, data } = setup();
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, o) => {
    assert.ok(url.startsWith("https://aihorde.net/api/v2/generate/"));
    if (o.body) {
      sent.push(JSON.parse(o.body));
      return Response.json({ id: "job-1" });
    }
    if (url.includes("/check/")) return Response.json({ done: true });
    return Response.json({ generations: [{ img: "YWJj", state: "censored" }] });
  });
  assert.equal((await (await request()).json()).cloudflare.remaining, 1);
  assert.equal((await (await request(input)).json()).provider, "cloudflare");
  assert.equal(data.get("quota:alice:cloudflare:" + dayUTC()), "1");
  assert.equal((await (await request()).json()).cloudflare.remaining, 0);
  assert.equal(
    (await request({ ...input, provider: "cloudflare" })).status,
    429,
  );
  assert.equal((await request(input)).status, 202);
  assert.equal(sent[0].nsfw, false);
  const fresh = setup();
  const { jobId } = await (
    await fresh.request({ ...input, tier: "adult" })
  ).json();
  assert.equal(sent[1].nsfw, true);
  assert.equal(fresh.calls.length, 0);
  assert.equal((await request({ ...input, jobId: jobId + "x" })).status, 403);
  assert.equal((await request({ ...input, jobId })).status, 422);
  assert.equal(calls.length, 1);
  assert.equal(sent.length, 2);
});

test("ComfyUI sends a synthetic reference to loopback and collects the selected workflow output", async (t) => {
  const { comfy } = await import("../src/lib/providers/comfy.ts");
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url);
    assert.equal(path.origin, "http://127.0.0.1:8188");
    seen.push(path.pathname);
    if (path.pathname === "/upload/image")
      return Response.json({ name: "reference.webp" });
    if (path.pathname === "/prompt") {
      const { prompt } = JSON.parse(options.body);
      assert.equal(prompt[5].inputs.denoise, 0.4);
      assert.equal(prompt[8].inputs.image, "reference.webp");
      assert.equal(prompt[4].class_type, "VAEEncode");
      return Response.json({ prompt_id: "abc" });
    }
    if (path.pathname === "/history/abc")
      return Response.json({
        abc: {
          outputs: {
            7: {
              images: [
                { filename: "result.png", type: "output", subfolder: "" },
              ],
            },
          },
        },
      });
    return new Response("image", { headers: { "Content-Type": "image/png" } });
  });
  const { jobId } = await comfy.submit(
    {
      prompt: "autumn garden",
      capability: "i2i",
      spicy: false,
      refImageBlob: new Blob(["fixture"], { type: "image/webp" }),
      motionStrength: 0.4,
    },
    "",
  );
  assert.equal((await comfy.poll(jobId, "")).assetBlob.type, "image/png");
  assert.deepEqual(seen, ["/upload/image", "/prompt", "/history/abc", "/view"]);
});

test("Only confirmed Workers Free, independent daily caps, no fifth member or shared invitation", async (t) => {
  const { env, request, calls } = setup();
  delete env.CF_FREE_CONFIRMED;
  env.HORDE_DAILY = "1";
  const http = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ id: "queued" }),
  );
  assert.equal((await (await request()).json()).cloudflare.total, 0);
  assert.equal(
    (await request({ ...input, provider: "cloudflare" })).status,
    429,
  );
  assert.equal((await request(input)).status, 202);
  assert.equal((await request({ ...input, tier: "adult" })).status, 429);
  assert.equal((await (await request()).json()).horde.remaining, 0);
  env.STUDIO_USERS = JSON.stringify({ alice: token, bob: token });
  assert.equal((await request()).status, 503);
  env.STUDIO_USERS = JSON.stringify({
    alice: token,
    bob: token + "2",
    c: token + "3",
    d: token + "4",
    e: token + "5",
  });
  assert.equal((await request()).status, 401);
  assert.equal(calls.length, 0);
  assert.equal(http.mock.callCount(), 1);
});
