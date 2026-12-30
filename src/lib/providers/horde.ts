import { REPOSITORY } from "../../config";
import type { GenerationProvider, JobStatus } from "./types";
import { dataURL } from "./remote";
const base = "https://aihorde.net/api/v2/generate/";
const agent = `Anaraan Akhroot Studio:1.0:github.com/${REPOSITORY}`;

async function request(path: string, body?: object, key?: string) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(45000),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    headers: {
      "Client-Agent": agent,
      ...(key ? { apikey: key, "Content-Type": "application/json" } : {}),
    },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    if (response.status === 429)
      throw Error(
        "AI Horde is busy (429). Wait before requesting another image.",
      );
    if (response.status === 401 || response.status === 403)
      throw Error(
        "AI Horde denied this request. Check your key and content rules.",
      );
    throw Error(
      "AI Horde returned HTTP " +
        response.status +
        ". Check the prompt and try later.",
    );
  }
  return response.json();
}
export function horde(personal: boolean): GenerationProvider {
  return {
    id: personal ? "horde" : "horde-guest",
    label: personal ? "AI Horde · Free personal key" : "AI Horde · $0 guest",
    capabilities: personal ? ["t2i", "i2i"] : ["t2i"],
    adultAllowed: "model-dependent",
    tosUrl: "https://aihorde.net/terms",
    async submit(req, key) {
      if (personal && (!key || key === "0000000000"))
        throw Error("Enter your personal AI Horde key in Settings.");
      if (!personal && req.refImageBlob)
        throw Error("Guest mode does not accept uploads.");
      const source = req.refImageBlob;
      const adult =
        req.params?.adultQueue === true &&
        req.spicy &&
        !source &&
        req.capability === "t2i";
      const result = await request(
        "async",
        {
          prompt:
            req.prompt +
            (req.negativePrompt ? " ### " + req.negativePrompt : ""),
          nsfw: adult,
          censor_nsfw: !adult,
          shared: !personal,
          trusted_workers: true,
          r2: true,
          models: [req.params?.model ?? "Juggernaut XL"],
          params: {
            seed: String(req.seed ?? 0),
            width: req.width ?? 512,
            height: req.height ?? 512,
            steps: 18,
            n: 1,
            ...(source
              ? { denoising_strength: req.motionStrength ?? 0.5 }
              : {}),
          },
          ...(source
            ? {
                source_processing: "img2img",
                source_image: (await dataURL(source)).split(",")[1],
              }
            : {}),
        },
        personal ? key : "0000000000",
      );
      if (!result.id) throw Error("AI Horde did not return a job ID.");
      return { jobId: result.id };
    },
    async poll(job): Promise<JobStatus> {
      const id = encodeURIComponent(job);
      const check = await request("check/" + id);
      if (check.faulted)
        return {
          state: "failed",
          error: "AI Horde could not complete this job.",
        };
      if (!check.done)
        return {
          state: check.processing > 0 ? "running" : "queued",
          message:
            "AI Horde queue · " +
            (check.queue_position ?? "pending") +
            " ahead · " +
            Math.ceil((check.wait_time || 0) / 60) +
            " min estimated. Check again later, before results expire.",
        };
      const result = await request("status/" + id);
      const item = result.generations?.[0];
      if (
        !item?.img ||
        item.censored ||
        (item.state && item.state !== "ok") ||
        item.gen_metadata?.some(
          (m: { type: string; value: string }) =>
            m.type === "censorship" || m.value === "csam",
        )
      )
        return { state: "failed", error: "AI Horde returned no usable image." };
      const assetUrl = String(item.img);
      return {
        state: "done",
        assetUrl: assetUrl.startsWith("https://")
          ? assetUrl
          : "data:image/webp;base64," + assetUrl,
      };
    },
  };
}
export const guest = horde(false);
