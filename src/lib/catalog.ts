import { wanName } from "./providers/wan";
import { checkpoint } from "./providers/comfy";
export const styles = [
  "",
  "Cinematic lighting",
  "Editorial photograph",
  "Oil painting",
  "Ink illustration",
  "Soft natural light",
  "Botanical product photography, floral sticker composition",
  "Fashion editorial collage, layered paper textures",
  "Graphic novel ink, halftone shading",
  "Minimal studio poster, refined typography-free composition",
  "Golden hour, warm cinematic portrait",
  "Neon chrome, vivid color and rim lighting",
];
export interface Choice {
  model: string;
  sizes: number[];
  cost: string;
  safe: string;
  negative: boolean;
  seed: boolean;
}
export function catalog(id: string, video: boolean, spicy: boolean): Choice[] {
  const choice = (
    model: string,
    sizes: number[],
    cost: string,
    safe = "Provider filtering",
    negative = false,
    seed = true,
  ) => ({ model, sizes, cost, safe, negative, seed });
  if (id === "comfy-wan")
    return [
      choice(
        wanName,
        [512, 704],
        "$0 · your GPU",
        "Synthetic sources only",
        true,
      ),
    ];
  if (id === "comfy")
    return [
      choice(
        checkpoint,
        [512, 768, 1024],
        "$0 · device",
        "Local checkpoint",
        true,
      ),
    ];
  if (id === "studio-cloudflare")
    return [
      choice("FLUX.1 Schnell", [], "$0 · studio cap", "Standard", false, false),
    ];
  if (id.startsWith("studio-"))
    return ["Juggernaut XL", "Lyriel", "stable_diffusion"].map((m) =>
      choice(
        m,
        [512, 576],
        "$0 · queue",
        spicy
          ? "Fictional adults only"
          : "Horde settings · automatic may use FLUX defaults",
      ),
    );
  if (id.startsWith("horde"))
    return [
      "Juggernaut XL",
      "Lyriel",
      "stable_diffusion",
      "Deliberate",
      "AlbedoBase XL (SDXL)",
      "AbsoluteReality",
      "Rev Animated",
      "SDXL 1.0",
    ].map((m) =>
      choice(
        m,
        id === "horde-guest" ? [512, 576] : [512, 768],
        "$0 · community credits",
        "Standard only",
        true,
      ),
    );
  if (id === "venice")
    return (
      spicy
        ? ["lustify-v8", "lustify-v7", "lustify-sdxl", "z-image-turbo"]
        : ["z-image-turbo"]
    ).map((m) =>
      choice(
        m,
        [1024, 768],
        "≈$0.01",
        spicy ? "Fictional adults only" : "Safe mode",
        true,
      ),
    );
  if (id === "pollinations-free")
    return [
      choice(
        "Classic",
        [768, 512, 1024],
        "$0 · limited availability",
        "Safe mode",
      ),
    ];
  if (id === "pollinations")
    return [
      video
        ? choice("wan-fast", [], "≈0.05 Pollen per 5s", "Safe mode")
        : choice("z-image", [1024, 768], "≈0.004 Pollen", "Safe mode"),
    ];
  if (id === "fal")
    return [
      video
        ? choice(
            "fal-ai/wan/v2.2-5b/image-to-video",
            [],
            "≈$0.15",
            "Provider filtering",
            true,
          )
        : choice(
            "fal-ai/flux/dev",
            [1024, 768],
            "≈$0.025 per billed megapixel",
          ),
    ];
  return [
    video
      ? choice("wan-video/wan-2.2-i2v-fast", [], "≈$0.05–0.145")
      : choice(
          "black-forest-labs/flux-schnell",
          [1024],
          "≈$0.0053 median · runtime billing",
        ),
  ];
}
export type GenerationOptions = {
  character?: string;
  text?: string;
  animation?: import("./remix").ClipOptions;
  durationSec?: number;
  adultQueue?: boolean;
  strength?: number;
  model: string;
  seed: number;
  size?: number;
  negative: string;
  style: string;
};
