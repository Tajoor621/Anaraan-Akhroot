import { upload, submitGraph, collectOutput, inspectEngine } from "./comfy.ts";
import type { GenerationProvider, GenerationRequest } from "./types";

export const wanModels = {
  UNETLoader: ["unet_name", "wan2.2_ti2v_5B_fp16.safetensors"],
  CLIPLoader: ["clip_name", "umt5_xxl_fp8_e4m3fn_scaled.safetensors"],
  VAELoader: ["vae_name", "wan2.2_vae.safetensors"],
} as const;
export const wanName = "Wan 2.2 TI2V · 5B";
export function videoGraph(req: GenerationRequest, start?: string) {
  const node = (class_type: string, inputs: object) => ({ class_type, inputs });
  const edge = req.width === 704 ? 704 : 512;
  const frames = req.durationSec === 5 ? 121 : 49;
  // Native ComfyUI Wan 2.2 5B latent supports both empty and first-frame conditioning.
  return {
    1: node("UNETLoader", {
      unet_name: wanModels.UNETLoader[1],
      weight_dtype: "default",
    }),
    2: node("CLIPLoader", {
      clip_name: wanModels.CLIPLoader[1],
      type: "wan",
      device: "default",
    }),
    3: node("VAELoader", { vae_name: wanModels.VAELoader[1] }),
    4: node("ModelSamplingSD3", { model: ["1", 0], shift: 8 }),
    5: node("CLIPTextEncode", { clip: ["2", 0], text: req.prompt }),
    6: node("CLIPTextEncode", {
      clip: ["2", 0],
      text: [
        "minors, ambiguous age, real people, flickering, static frame, artifacts",
        req.negativePrompt,
      ]
        .filter(Boolean)
        .join(", "),
    }),
    ...(start ? { 8: node("LoadImage", { image: start }) } : {}),
    9: node("Wan22ImageToVideoLatent", {
      vae: ["3", 0],
      width: edge,
      height: edge,
      length: frames,
      batch_size: 1,
      ...(start ? { start_image: ["8", 0] } : {}),
    }),
    10: node("KSampler", {
      model: ["4", 0],
      positive: ["5", 0],
      negative: ["6", 0],
      latent_image: ["9", 0],
      seed: req.seed ?? 0,
      steps: 20,
      cfg: 5,
      sampler_name: "uni_pc",
      scheduler: "simple",
      denoise: 1,
    }),
    11: node("VAEDecode", { samples: ["10", 0], vae: ["3", 0] }),
    12: node("CreateVideo", { images: ["11", 0], fps: 24 }),
    13: node("SaveVideo", {
      video: ["12", 0],
      filename_prefix: "video/Anaraan",
      format: "mp4",
      codec: "h264",
    }),
  };
}
export async function checkWan() {
  await inspectEngine(wanModels, [
    "ModelSamplingSD3",
    "CLIPTextEncode",
    "LoadImage",
    "Wan22ImageToVideoLatent",
    "KSampler",
    "VAEDecode",
    "CreateVideo",
    "SaveVideo",
  ]);
}
export const wan: GenerationProvider = {
  id: "comfy-wan",
  label: "Wan 2.2 · Your ComfyUI GPU",
  adultAllowed: "model-dependent",
  capabilities: ["t2v", "i2v"],
  tosUrl: "https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B",
  maxDurationSec: 5,
  async submit(req) {
    if (
      !this.capabilities.includes(req.capability) ||
      (req.capability === "i2v") !== Boolean(req.refImageBlob)
    )
      throw Error("Select a compatible video source.");
    await checkWan();
    const start = req.refImageBlob ? await upload(req.refImageBlob) : undefined;
    return submitGraph(videoGraph(req, start));
  },
  poll: (id) => collectOutput(id, "13"),
};
