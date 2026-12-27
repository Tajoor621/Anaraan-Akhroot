import type { GenerationProvider } from "./types";

// The Classic endpoint responds synchronously. Never persist its prompt-bearing URL.
const images = new Map<string, Blob>();
export const pollinationsProvider: GenerationProvider = {
  id: "pollinations-free",
  label: "Free · Pollinations Classic (no key)",
  capabilities: ["t2i"],
  adultAllowed: "model-dependent",
  tosUrl: "https://pollinations.ai/terms",
  async submit(req) {
    const prompt = req.prompt.trim();
    if (
      req.capability !== "t2i" ||
      req.refImageBlob ||
      !prompt ||
      /^\.{1,2}$/.test(prompt)
    )
      throw Error("Enter a text prompt for Pollinations.");
    const url = new URL(
      "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt),
    );
    url.search = new URLSearchParams({
      width: String(req.width ?? 768),
      height: String(req.height ?? 768),
      seed: String(
        req.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] >>> 1,
      ),
      nologo: "true",
      private: "true",
      safe: "true",
    }).toString();
    const response = await fetch(url, {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    if ([429, 503].includes(response.status))
      throw Error(
        "Pollinations Classic is at capacity. Try again later. No paid request was made.",
      );
    if (!response.ok)
      throw Error(
        "Pollinations Classic returned HTTP " +
          response.status +
          ". Check availability and content rules.",
      );
    const blob = await response.blob();
    if (!blob.size || !/^image\/(jpeg|png|webp)(;|$)/i.test(blob.type))
      throw Error("Pollinations did not return a supported image.");
    const jobId = crypto.randomUUID();
    images.set(jobId, blob);
    return { jobId };
  },
  async poll(jobId) {
    const assetBlob = images.get(jobId);
    images.delete(jobId);
    return assetBlob
      ? { state: "done", assetBlob }
      : { state: "failed", error: "Job not found" };
  },
};
