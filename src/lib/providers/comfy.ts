import type { GenerationProvider, JobStatus } from "./types";
export const engineOrigin =
  import.meta.env?.VITE_COMFY_ORIGIN || "http://127.0.0.1:8188";
async function local(path: string, body?: BodyInit) {
  const res = await fetch(engineOrigin + "/" + path, {
    ...(body ? { method: "POST", body } : {}),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers:
      typeof body === "string" ? { "Content-Type": "application/json" } : {},
    referrerPolicy: "no-referrer",
  }).catch(() => {
    throw Error(
      "Cannot reach ComfyUI. Check the engine address, local network access and CORS.",
    );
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
  label: "ComfyUI · Your GPU",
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
      7: node("SaveImage", { images: ["6", 0], filename_prefix: "Anaraan" }),
    };
    if (req.refImageBlob) {
      const name = await upload(req.refImageBlob);
      workflow[8] = node("LoadImage", { image: name });
      workflow[4] = node("VAEEncode", { pixels: ["8", 0], vae: ["1", 2] });
    }
    return submitGraph(workflow);
  },
  poll: (id) => collectOutput(id, "7"),
};
export async function upload(blob: Blob) {
  if (!/^image\/(png|jpeg|webp)$/.test(blob.type))
    throw Error("Unsupported reference format");
  const file = new FormData();
  file.append(
    "image",
    blob,
    crypto.randomUUID() + "." + blob.type.split("/")[1],
  );
  const { name } = await (await local("upload/image", file)).json();
  if (!name) throw Error("Local reference unavailable");

  return name;
}
export async function submitGraph(prompt: object) {
  const { prompt_id } = await (
    await local("prompt", JSON.stringify({ prompt }))
  ).json();
  if (typeof prompt_id !== "string" || !prompt_id)
    throw Error("ComfyUI rejected the workflow");
  return { jobId: prompt_id };
}
export async function collectOutput(
  id: string,
  node: string,
): Promise<JobStatus> {
  const job = (await (await local("history/" + encodeURIComponent(id))).json())[
    id
  ];
  if (!job)
    return {
      state: "running",
      message: "Rendering in ComfyUI. Check again to collect.",
    };
  if (job.status?.status_str === "error")
    return {
      state: "failed",
      error: "ComfyUI execution failed. Check GPU memory and model files.",
    };
  const output = job.outputs?.[node];
  const file = output?.images?.[0] ?? output?.videos?.[0];
  if (!file?.filename)
    return {
      state: "failed",
      error: "ComfyUI returned no output. Inspect the job history.",
    };
  const { filename, subfolder = "", type = "output" } = file;
  const blob = await (
    await local("view?" + new URLSearchParams({ filename, subfolder, type }))
  ).blob();
  if (!blob.size) throw Error("Empty ComfyUI result");
  return { state: "done", assetBlob: blob };
}
export async function inspectEngine(
  loaders: Record<string, readonly [string, string]>,
  nodes: string[],
) {
  const info = await (await local("object_info")).json();
  const missing = nodes.filter((name) => !info[name]);
  for (const [name, [field, file]] of Object.entries(loaders)) {
    const input = info[name]?.input?.required?.[field];
    const options = Array.isArray(input?.[0]) ? input[0] : input?.[1]?.options;
    if (!options?.includes(file)) missing.push(file);
  }
  if (missing.length) throw Error("Missing in ComfyUI · " + missing.join(", "));
}
export const checkImage = () =>
  inspectEngine({ CheckpointLoaderSimple: ["ckpt_name", checkpoint] }, [
    "KSampler",
    "CLIPTextEncode",
    "SaveImage",
    "VAEDecode",
  ]);
