import { remix } from "./remix";
import { getDB, type Asset, type Job, type ProviderKey, logAudit } from "./db";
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
export async function generate(
  provider: ProviderKey | { id: string; label: string; keyCiphertext?: never },
  key: CryptoKey,
  prompt: string,
  spicy: boolean,
  consent: boolean,
  source?: Blob,
  output: "image" | "clip" | "ai-video" = "image",
  report?: (message: string) => void,
  resume?: Job,
) {
  const check = await preflight(prompt);
  if (!check.ok) throw Error(check.reason);
  if (!consent) {
    await logAudit("Missing consent", prompt);
    throw Error("Confirm adulthood and consent before generating.");
  }
  const adapter = getProvider(provider.id)!;
  const capability = source
    ? provider.id === "horde"
      ? "i2i"
      : "i2v"
    : output === "ai-video"
      ? "t2v"
      : "t2i";
  if (!adapter.capabilities.includes(capability))
    throw Error("Select a compatible key");
  const extend = capability === "i2v" && source?.type.startsWith("video/");
  const refImageBlob = extend ? await lastFrame(source!) : source;
  if (refImageBlob && !/^image\/(jpeg|png|webp)$/.test(refImageBlob.type))
    throw Error("Choose JPEG, PNG or WebP");
  const free =
    adapter.id === "pollinations-free" || adapter.id === "horde-guest";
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
    const { jobId } = resume
      ? { jobId: resume.id }
      : await adapter.submit(
          { prompt, spicy, capability, refImageBlob },
          token,
        );
    const queued = adapter.id.startsWith("horde");
    if (queued && !resume) {
      const db = await getDB();
      await db.put("jobs", {
        id: jobId,
        providerId: adapter.id,
        state: "queued",
        requestHash: jobId,
        createdAt: Date.now(),
        progress: 0,
        pending: { prompt, spicy, clip: output === "clip", model: capability },
      });
      await useLibrary.getState().refresh();
    }
    for (let i = 0; i < 300; i++) {
      const result = await adapter.poll(jobId, token);
      if (result.state === "failed")
        throw Error("Provider failed. Check content rules and credits.");
      if (result.state !== "done") {
        if (result.message) report?.(result.message);
        if (queued) {
          const db = await getDB();
          const existing = await db.get("jobs", jobId);
          if (existing)
            await db.put("jobs", { ...existing, error: result.message });
          await useLibrary.getState().refresh();
          throw Error("Queued in AI Horde. Check progress in Generate.");
        }
        await wait(4000);
        continue;
      }
      let blob = result.assetBlob;
      if (!blob) {
        const url = result.assetUrl!;
        if (!/^(https:\/\/|data:image\/)/.test(url))
          throw Error("Invalid media URL");
        const response = await fetch(url, {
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
          provider: provider.id,
          model: resume?.pending?.model ?? capability,
        };
        if (queued && blob.type.startsWith("image/")) {
          const tx = db.transaction(["jobs", "assets"], "readwrite");
          if (!(await tx.objectStore("jobs").get(jobId)))
            throw Error("Job already collected or removed.");
          await tx.objectStore("assets").add(asset);
          await tx.objectStore("jobs").delete(jobId);
          await tx.done;
        } else await db.add("assets", asset);
        await useLibrary.getState().refresh();
      };
      await save(blob, []);
      if (output === "clip" && !source) {
        try {
          const video = await remix(blob, "Live photo", spicy, "", 720);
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
