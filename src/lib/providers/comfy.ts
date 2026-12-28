import type { GenerationProvider } from "./types";
async function local(path: string, body?: BodyInit) {
  const res = await fetch("http://127.0.0.1:8188/" + path, {
    ...(body ? { method: "POST", body } : {}),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers:
      typeof body === "string" ? { "Content-Type": "application/json" } : {},
  });
  if (!res.ok)
    throw Error(
      "ComfyUI unavailable. Check local CORS and checkpoint settings.",
    );
  return res;
}
export const checkpoint =
  import.meta.env?.VITE_COMFY_CHECKPOINT || "sd_xl_base_1.0.safetensors";
export const comfy: GenerationProvider = {
  id: "comfy",
  label: "Local ComfyUI · This device",
  adultAllowed: "model-dependent",
  tosUrl: "https://github.com/Comfy-Org/ComfyUI",
  capabilities: ["t2i", "i2i"],
  async submit(req) {
    const node = (class_type: string, inputs: object) => ({
      class_type,
      inputs,
    });
    const workflow: Record<string, object> = {
      1: node("CheckpointLoaderSimple", { ckpt_name: checkpoint }),
      2: node("CLIPTextEncode", { clip: ["1", 1], text: req.prompt }),
      3: node("CLIPTextEncode", {
        clip: ["1", 1],
        text: ["minors, ambiguous age, real people", req.negativePrompt]
          .filter(Boolean)
          .join(", "),
      }),
      4: node("EmptyLatentImage", {
        width: req.width,
        height: req.height,
        batch_size: 1,
      }),
      5: node("KSampler", {
        model: ["1", 0],
        positive: ["2", 0],
        negative: ["3", 0],
        latent_image: ["4", 0],
        seed: req.seed ?? 0,
        steps: 20,
        cfg: 6,
        sampler_name: "euler",
        scheduler: "normal",
        denoise: req.refImageBlob ? (req.motionStrength ?? 0.5) : 1,
      }),
      6: node("VAEDecode", { samples: ["5", 0], vae: ["1", 2] }),
      7: node("SaveImage", { images: ["6", 0], filename_prefix: "Anaaar" }),
    };
    if (req.refImageBlob) {
      const file = new FormData();
      file.append("image", req.refImageBlob, crypto.randomUUID() + ".webp");
      const { name } = await (await local("upload/image", file)).json();
      if (!name) throw Error("Local reference unavailable");
      workflow[8] = node("LoadImage", { image: name });
      workflow[4] = node("VAEEncode", { pixels: ["8", 0], vae: ["1", 2] });
    }
    const { prompt_id } = await (
      await local("prompt", JSON.stringify({ prompt: workflow }))
    ).json();
    if (!prompt_id) throw Error("ComfyUI rejected the workflow");
    return { jobId: prompt_id };
  },
  async poll(id) {
    const job = (
      await (await local("history/" + encodeURIComponent(id))).json()
    )[id];
    if (!job) return { state: "running", message: "Rendering on this device" };
    const image = job.outputs?.["7"]?.images?.[0];
    if (!image) return { state: "failed" };
    const { filename, subfolder, type } = image;
    return {
      state: "done",
      assetBlob: await (
        await local(
          "view?" + new URLSearchParams({ filename, subfolder, type }),
        )
      ).blob(),
    };
  },
};
