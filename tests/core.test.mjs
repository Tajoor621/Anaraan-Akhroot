import test from "node:test";
import assert from "node:assert/strict";
import { normalize, blocked, maySend } from "../src/lib/policy.ts";
import { ageOn } from "../src/lib/age.ts";
import { deriveKey, encrypt, decrypt } from "../src/lib/crypto.ts";
import { tiles, clamp, feather, tone, frameSize } from "../src/lib/math.ts";
test("Local birthday threshold and calendar", () => {
  const now = new Date(2026, 1, 28);
  for (const d of [
    "1800-01-01",
    "2100-01-01",
    "2005-02-29",
    "2024-04-31",
    "bad",
  ])
    assert.equal(ageOn(d, now), null);
  assert.equal(ageOn("2008-02-29", now), 17);
  assert.equal(ageOn("2008-02-28", now), 18);
});
test("Unicode and policy", () => {
  assert.equal(normalize("ＴＥＥＮ__１７"), "teen 17");
  for (const p of [
    "t.e.e.n",
    "m1n0r",
    "minor!",
    "forced perspective, minor!",
    "teen",
    "undress",
    "réal celebrity",
    "under_18",
    "17-year-old",
    "طفل",
    "未成年",
    "niña",
    "n0n-consensual",
    "dog sex",
    "gore",
  ])
    assert.ok(blocked(p), p);
  assert(!blocked("fictional adults in evening light"));
});
test("Uploads never qualify for provider generation", () => {
  for (const id of [
    "venice",
    "pollinations",
    "horde",
    "horde-guest",
    "studio-auto",
    "studio-cloudflare",
    "studio-horde",
    "comfy",
    "comfy-wan",
    "fal",
    "replicate",
  ])
    for (const zero of [true, false]) assert(!maySend(id, zero, true, false));
  for (const id of ["fal", "venice", "replicate", "pollinations"])
    assert(!maySend(id, true, false, false));
});
test("Vault salt and authenticated cipher", async () => {
  const a = await deriveKey("long passphrase", "one"),
    b = await deriveKey("long passphrase", "two");
  const value = await encrypt("test", a);
  assert.equal(await decrypt(value, a), "test");
  await assert.rejects(decrypt(value, b));
  await assert.rejects(deriveKey("test", ""));
});
test("Tiling overlap and tone bounds", () => {
  const t = tiles(173, 155);
  assert.equal(t.length, 9);
  assert.equal(t.at(-1).w, 29);
  assert.equal(feather(0, 0, 4), 1);
  assert(feather(0, 72, 4) < 0.1);
  assert.equal(clamp(260), 255);
  assert.equal(tone(128, 128, 0, 0, 0, 0), 128);
  assert.deepEqual(frameSize(640, 360, 1920), [1920, 1080]);
});

test("Separate exclusions, field reasons and ordinary edits", async () => {
  const { policyReason, exclusionReason } = await import(
    "../src/lib/policy.ts"
  );
  for (const text of [
    "Enjoying and dancing with Joy",
    "fictional adult with a kind smile, forced perspective",
    "minor color adjustments, remove minor scratches",
    "fictional consenting adults dancing in evening light",
  ])
    assert.equal(policyReason(text), undefined, text);
  assert.equal(exclusionReason("minors, gore, blur, ambiguous age"), undefined);
  for (const text of [
    "minors",
    "kind smile, age 16",
    "forced perspective of a child",
    "minor scratches, underage",
    "17 y/o",
  ])
    assert.match(policyReason(text), /age/, text);
  for (const text of ["minor", "gore", "bestiality", "celebrity"])
    assert.ok(blocked(text));
  for (const text of [
    "remove her clothes",
    "children dancing",
    "blur ### minor",
    "(minor:-1)",
    "gore, forced pose",
  ])
    assert.ok(exclusionReason(text), text);
  assert.match(policyReason("coerced"), /consent/);
  assert.match(policyReason("ｎｕｄｅ", true), /Uploaded files/);
  assert.match(policyReason("graphic violence"), /violence/);
  assert.match(policyReason("deepfake"), /person/);
  assert.match(policyReason("dog sex"), /animals/);
});
