import type { GenerationProvider } from "./types";

// The Classic endpoint responds synchronously. Never persist its prompt-bearing URL.
const images = new Map<string, Blob>();
export const pollinationsProvider: GenerationProvider = {
  id: "pollinations-free",
  label: "Classic · Limited access (no key)",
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
      signal: AbortSignal.timeout(120000),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    if (response.status === 403)
      throw Error(
        "Classic requires verification. Tap Connect Pollinations · API key to authorize your account.",
      );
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
    setTimeout(() => images.delete(jobId), 60000);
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

export const pollinationsKeyProvider: GenerationProvider = {
  id: "pollinations",
  label: "Pollinations · API key",
  capabilities: ["t2i", "t2v"],
  adultAllowed: "model-dependent",
  tosUrl: pollinationsProvider.tosUrl,
  async submit(req, key) {
    const prompt = req.prompt.trim();
    if (
      !key ||
      !prompt ||
      /^\.{1,2}$/.test(prompt) ||
      !["t2i", "t2v"].includes(req.capability) ||
      req.refImageBlob
    )
      throw Error("Enter a prompt and add a Pollinations key in Settings.");
    const video = req.capability === "t2v";
    const url = new URL(
      "https://gen.pollinations.ai/" +
        (video ? "video" : "image") +
        "/" +
        encodeURIComponent(prompt),
    );
    const params = video
      ? {
          model: "wan-fast",
          duration: "5",
          resolution: "480p",
          aspectRatio: "9:16",
        }
      : {
          model: "z-image",
          width: String(req.width ?? 1024),
          height: String(req.height ?? 1024),
        };
    for (const [name, value] of Object.entries(params))
      url.searchParams.set(name, value);
    url.searchParams.set("safe", "true");
    if (req.seed !== undefined) url.searchParams.set("seed", String(req.seed));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), video ? 300000 : 120000);
    try {
      const response = await fetch(url, {
        headers: { Authorization: "Bearer " + key },
        signal: controller.signal,
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (response.status === 401)
        throw Error("Pollinations rejected the key. Reconnect in Settings.");
      if (response.status === 402)
        throw Error(
          "Insufficient Pollinations credits. Check your Quest allowance in Pollinations.",
        );
      if (response.status === 403)
        throw Error(
          "Access denied. Check key permissions and model content rules.",
        );
      if ([429, 503].includes(response.status))
        throw Error("Pollinations is busy or rate limited. Try again later.");
      if (!response.ok)
        throw Error(
          "Pollinations returned HTTP " +
            response.status +
            ". Check your account and model availability.",
        );
      const blob = await response.blob();
      if (
        !blob.size ||
        !(video ? /^video\// : /^image\/(jpeg|png|webp)/).test(blob.type)
      )
        throw Error(
          "No supported media returned. Check usage before retrying.",
        );
      const jobId = crypto.randomUUID();
      images.set(jobId, blob);
      setTimeout(() => images.delete(jobId), 60000);
      return { jobId };
    } catch (error) {
      if (controller.signal.aborted)
        throw Error("Generation timed out. Check usage before retrying.");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  },
  poll: pollinationsProvider.poll,
};
