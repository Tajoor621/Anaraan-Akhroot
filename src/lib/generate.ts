import { strictFree } from "../config";
import { encodeWebP } from "./film";
import { managed } from "./studio";
import { freeProvider, maySend } from "./policy";
import { useSettings } from "../stores/settings";
import type { GenerationOptions } from "./catalog";
import { defaultClip, remix } from "./remix";
import {
  countUsage,
  verified,
  getSettings,
  getDB,
  type Asset,
  type Job,
  type ProviderKey,
  logAudit,
} from "./db";
import { decrypt } from "./crypto";
import { getProvider } from "./providers/registry";
import { preflight } from "./safety";
import { lastFrame, stitch } from "./video";
import { useLibrary } from "../stores/library";

function wait(delay: number) {
  return new Promise<void>((resolve) => {
    function resume() {
      if (document.hidden) return;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      resolve();
    }
    const timer = setTimeout(resume, delay);
    document.addEventListener("visibilitychange", resume);
  });
}
export const localMotion = {
  id: "local-motion",
  label: "On device · $0 · Silent zoom",
};
export async function generate(
  provider: ProviderKey | { id: string; label: string; keyCiphertext?: never },
  key: CryptoKey,
  prompt: string,
  spicy: boolean,
  consent: boolean,
  sourceId?: string,
  output: "image" | "clip" | "ai-video" = "image",
  report?: (message: string) => void,
  resume?: Job,
  opts?: GenerationOptions,
  watchQueue = false,
) {
  if (
    !verified(await getSettings()) ||
    key !== useSettings.getState().sessionKey
  )
    throw Error("Unlock your verified vault first.");
  const task = sourceId ? "reference" : output;
  const studio = provider.id.startsWith("studio-");
  if (
    provider.id !== localMotion.id &&
    (studio !== managed || (managed && sourceId))
  ) {
    await logAudit(task, provider.id);
    throw Error("This route is disabled in your studio.");
  }
  const ref = sourceId
    ? await (await getDB()).get("assets", sourceId)
    : undefined;
  const source = ref?.blob;
  const offline = provider.id === localMotion.id;
  const zero =
    strictFree ||
    useSettings.getState().zeroCost !== false ||
    (await getSettings()).zeroCost !== false;
  if (
    offline
      ? !ref?.synthetic || !source
      : !maySend(
          provider.id,
          zero,
          sourceId !== undefined,
          ref?.synthetic === true && !!source,
        )
  ) {
    await logAudit(task, provider.id);
    throw Error(
      "Paid route disabled or unverified reference. Uploads are local only.",
    );
  }
  const check = await preflight(
    prompt,
    undefined,
    provider.id,
    task,
    offline ? undefined : opts,
  );
  if (!check.ok) throw Error(check.reason);
  if (!consent) {
    await logAudit(task, provider.id);
    throw Error("Confirm adulthood and consent before generating.");
  }
  if (!resume) await logAudit(task, provider.id, "allowed");
  const animation =
    resume?.pending?.animation ?? opts?.animation ?? defaultClip;
  if (offline && source) {
    const extend = source.type.startsWith("video/");
    const still = extend ? await lastFrame(source) : source;
    const clip = await remix(
      still,
      "Live photo",
      spicy,
      prompt,
      animation.width,
      animation,
    );
    const blob = extend ? await stitch(source, clip) : clip;
    await (
      await getDB()
    ).add("assets", {
      id: crypto.randomUUID(),
      ts: Date.now(),
      kind: "video",
      mime: blob.type,
      blob,
      prompt: prompt || "Silent zoom",
      tags: ["Local animation", ...(extend ? ["extended"] : [])],
      provider: provider.id,
      model: "Live photo",
      spicy,
      synthetic: true,
    });
    await countUsage(provider.id);
    await useLibrary.getState().refresh();
    return;
  }
  const adapter = getProvider(provider.id);
  if (!adapter)
    throw Error("Unknown generation provider. Select another route.");
  const capability = source
    ? ["horde", "comfy"].includes(provider.id)
      ? "i2i"
      : "i2v"
    : output === "ai-video"
      ? "t2v"
      : "t2i";
  if (!adapter.capabilities.includes(capability))
    throw Error("Select a compatible key");
  const extend = capability === "i2v" && source?.type.startsWith("video/");
  let refImageBlob = extend ? await lastFrame(source!) : source;
  if (refImageBlob && !/^image\/(jpeg|png|webp)$/.test(refImageBlob.type))
    throw Error("Choose JPEG, PNG or WebP");
  if (!resume && refImageBlob && capability === "i2i") {
    const img = await createImageBitmap(refImageBlob),
      c = document.createElement("canvas");
    c.width = c.height = opts?.size ?? 512;
    const side = Math.min(img.width, img.height);
    c.getContext("2d")!.drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      c.width,
      c.height,
    );
    img.close();
    const format = provider.id === "comfy" ? "image/png" : "image/webp";
    const encoded = await new Promise<Blob>((res, rej) =>
      c.toBlob(
        (b) =>
          b?.type === format ||
          (format === "image/webp" && b?.type === "image/png")
            ? res(b)
            : rej(Error("Reference encoding unavailable")),
        format,
      ),
    );
    c.width = c.height = 0;
    refImageBlob =
      encoded.type === format ? encoded : await encodeWebP(encoded);
  }
  const free =
    studio ||
    adapter.id === "comfy-wan" ||
    adapter.id === "comfy" ||
    adapter.id === "pollinations-free" ||
    adapter.id === "horde-guest";
  if (!free && !provider.keyCiphertext)
    throw Error("Add a provider key first.");
  const token = free ? "" : await decrypt(provider.keyCiphertext!, key);
  let lock: WakeLockSentinel | undefined;
  let active = true;
  async function wake() {
    if (!document.hidden && navigator.wakeLock) {
      const next = await navigator.wakeLock
        .request("screen")
        .catch(() => undefined);
      if (active) lock = next;
      else await next?.release();
    }
  }
  document.addEventListener("visibilitychange", wake);
  void wake();
  try {
    async function ensureEnabled() {
      if (
        !freeProvider(provider.id) &&
        (strictFree ||
          useSettings.getState().zeroCost !== false ||
          (await getSettings()).zeroCost !== false)
      )
        throw Error("Zero-cost mode is enabled. Paid requests paused.");
    }
    await ensureEnabled();
    const { jobId } = resume
      ? { jobId: resume.id }
      : await adapter.submit(
          {
            prompt,
            spicy,
            capability,
            refImageBlob,
            seed: opts?.seed,
            width: opts?.size,
            height: opts?.size,
            negativePrompt: opts?.negative,
            durationSec: opts?.durationSec,
            motionStrength: opts?.strength,
            params: {
              model: opts?.model,
              adultQueue: opts?.adultQueue === true && !source && spicy,
            },
          },
          token,
        );
    const queued =
      (studio && jobId.includes(".")) ||
      adapter.id.startsWith("horde") ||
      ["comfy-wan", "comfy", "fal", "replicate"].includes(adapter.id);
    if (queued && !resume) {
      const db = await getDB();
      await db.put("jobs", {
        id: jobId,
        providerId: adapter.id,
        state: "queued",
        requestHash: jobId,
        createdAt: Date.now(),
        progress: 0,
        pending: {
          prompt,
          spicy,
          clip: output === "clip",
          animation: output === "clip" ? animation : undefined,
          output,
          model: opts?.model ?? capability,
          seed: opts?.seed,
          sourceId,
        },
      });
      await useLibrary.getState().refreshJobs();
    }
    const watchUntil = watchQueue ? Date.now() + 120000 : 0;
    for (let i = 0; i < 300; i++) {
      const result = await retryPoll(async () => {
        await ensureEnabled();
        return adapter.poll(jobId, token);
      });
      if (result.state === "failed") {
        const db = await getDB();
        const job = await db.get("jobs", jobId);
        if (job) {
          await db.put("jobs", {
            ...job,
            state: "failed",
            error: result.error || "Provider failed",
          });
          await useLibrary.getState().refreshJobs();
        }
        throw Error(
          result.error || "Provider failed. Check content rules and credits.",
        );
      }
      if (result.state !== "done") {
        if (result.message) report?.(result.message);
        if (queued) {
          const db = await getDB();
          const existing = await db.get("jobs", jobId);
          if (existing)
            await db.put("jobs", {
              ...existing,
              state: result.state,
              error: result.message,
            });
          await useLibrary.getState().refreshJobs();
          if (
            (studio ||
              adapter.id.startsWith("comfy") ||
              adapter.id.startsWith("horde")) &&
            (!watchQueue || Date.now() >= watchUntil)
          )
            return "queued";
          if (watchQueue && Date.now() >= watchUntil) return "queued";
        }
        await wait(Math.min(30000, 4000 * 2 ** Math.floor(i / 5)));
        continue;
      }
      let blob = result.assetBlob;
      if (!blob) {
        const url = result.assetUrl!;
        if (!/^(https:\/\/|data:image\/)/.test(url))
          throw Error("Invalid media URL");
        await ensureEnabled();
        const response = await fetch(url, {
          signal: AbortSignal.timeout(120000),
          cache: "no-store",
          credentials: "omit",
        });
        if (!response.ok) throw Error("Media download failed");
        blob = await response.blob();
      }
      const kind =
        capability === "i2v" || capability === "t2v" ? "video" : "image";
      if (!blob.size || !blob.type.startsWith(kind + "/"))
        throw Error("Unexpected media type");
      const db = await getDB();
      const save = async (blob: Blob, tags: string[]) => {
        const asset: Asset = {
          id: crypto.randomUUID(),
          ts: Date.now(),
          blob,
          tags,
          kind: blob.type.startsWith("video/") ? "video" : "image",
          mime: blob.type,
          prompt,
          spicy,
          provider: result.provider ?? provider.id,
          model:
            result.provider === "cloudflare"
              ? "FLUX.1 Schnell"
              : (resume?.pending?.model ?? opts?.model ?? capability),
          seed:
            result.provider === "cloudflare"
              ? undefined
              : (resume?.pending?.seed ?? opts?.seed),
          synthetic: !resume || resume.pending?.seed !== undefined,
        };
        if (queued && !tags.length) {
          await db.collect(jobId, asset);
        } else await db.add("assets", asset);
        await useLibrary.getState().refresh();
      };
      await save(blob, []);
      await countUsage(result.provider ?? provider.id);
      if (output === "clip" && !source) {
        try {
          const video = await remix(
            blob,
            "Live photo",
            spicy,
            "",
            animation.width,
            animation,
          );
          await save(video, ["Live photo", "Local animation"]);
        } catch {
          throw Error(
            "Image saved to Gallery. Local clip recording failed. Keep this tab visible and retry from Remix.",
          );
        }
      }
      if (extend) {
        try {
          await save(await stitch(source!, blob), ["extended"]);
        } catch {
          throw Error(
            "New clip saved separately. Stitching failed on this device.",
          );
        }
      }
      return;
    }
    throw Error("Polling timed out. Check your provider before retrying.");
  } finally {
    active = false;
    document.removeEventListener("visibilitychange", wake);
    await lock?.release();
  }
}

async function retryPoll<T>(call: () => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      if (
        attempt >= 3 ||
        !(
          error instanceof TypeError ||
          (error instanceof DOMException && error.name === "TimeoutError") ||
          /429|50[0234]/.test(String(error))
        )
      )
        throw error;
      await wait(1500 * 2 ** attempt);
    }
  }
}
