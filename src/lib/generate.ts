import { maySend } from "./policy";
import { useSettings } from "../stores/settings";
import type { GenerationOptions } from "./catalog";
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
  opts?: GenerationOptions,
) {
  const synthetic =
    !!source &&
    useLibrary
      .getState()
      .assets.some((a) => a.synthetic === true && a.blob === source);
  if (
    !maySend(
      provider.id,
      useSettings.getState().zeroCost !== false,
      !!source,
      synthetic,
    )
  ) {
    await logAudit("restricted-input");
    throw Error(
      "Paid route disabled or unverified reference. Uploads are local only.",
    );
  }
  const check = await preflight([prompt, opts?.negative].join(" "));
  if (!check.ok) throw Error(check.reason);
  if (!consent) {
    await logAudit("Missing consent");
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
  let refImageBlob = extend ? await lastFrame(source!) : source;
  if (refImageBlob && !/^image\/(jpeg|png|webp)$/.test(refImageBlob.type))
    throw Error("Choose JPEG, PNG or WebP");
  if (refImageBlob && capability === "i2i") {
    const img = await createImageBitmap(refImageBlob),
      c = document.createElement("canvas");
    c.width = c.height = opts?.size ?? 512;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    img.close();
    refImageBlob = await new Promise<Blob>((res, rej) =>
      c.toBlob(
        (b) =>
          b?.type === "image/webp"
            ? res(b)
            : rej(Error("WebP encoding unavailable")),
        "image/webp",
      ),
    );
  }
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
          {
            prompt,
            spicy,
            capability,
            refImageBlob,
            seed: opts?.seed,
            width: opts?.size,
            height: opts?.size,
            negativePrompt: opts?.negative,
            params: { model: opts?.model },
          },
          token,
        );
    const queued =
      adapter.id.startsWith("horde") ||
      ["fal", "replicate"].includes(adapter.id);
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
          model: opts?.model ?? capability,
          seed: opts?.seed,
          sourceId: useLibrary.getState().assets.find((a) => a.blob === source)
            ?.id,
        },
      });
      await useLibrary.getState().refresh();
    }
    for (let i = 0; i < 300; i++) {
      const result = await retryPoll(() => adapter.poll(jobId, token));
      if (result.state === "failed") {
        const db = await getDB();
        const job = await db.get("jobs", jobId);
        if (job) {
          await db.put("jobs", {
            ...job,
            state: "failed",
            error: "Provider failed",
          });
          await useLibrary.getState().refresh();
        }
        throw Error("Provider failed. Check content rules and credits.");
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
          await useLibrary.getState().refresh();
          if (adapter.id.startsWith("horde")) return "queued";
        }
        await wait(Math.min(30000, 4000 * 2 ** Math.floor(i / 5)));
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
          model: resume?.pending?.model ?? opts?.model ?? capability,
          seed: resume?.pending?.seed ?? opts?.seed,
          synthetic: !resume || resume.pending?.seed !== undefined,
        };
        if (queued && !tags.length) {
          await db.collect(jobId, asset);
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

async function retryPoll<T>(call: () => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      if (
        attempt >= 3 ||
        !(error instanceof TypeError || /429|50[0234]/.test(String(error)))
      )
        throw error;
      await wait(1500 * 2 ** attempt);
    }
  }
}
