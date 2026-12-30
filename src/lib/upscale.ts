import { tiles, feather, clamp, tone } from "./math";
import { lights, type Look, type Focus } from "./portrait";
import * as ort from "onnxruntime-web/webgpu";
export type Controls = {
  scale: number;
  exposure: number;
  warmth: number;
  contrast: number;
  sharp: number;
  denoise: number;
  dehaze: number;
  focus: Focus;
  look: Look;
  neural: boolean;
};
export class NeuralUnavailable extends Error {}
let model: ort.InferenceSession | undefined;
async function load(cpu = false) {
  ort.env.wasm.numThreads = 1;
  const url = import.meta.env.BASE_URL + "models/general.onnx";
  if (!cpu && "gpu" in navigator) {
    try {
      return await ort.InferenceSession.create(url, {
        executionProviders: ["webgpu"],
      });
    } catch {
      /* WASM for unsupported devices */
    }
  }
  return ort.InferenceSession.create(url, { executionProviders: ["wasm"] });
}
function surface(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("Insufficient canvas memory");
  ctx.imageSmoothingQuality = "high";
  return ctx;
}
async function infer(tile: ImageData, ctx: CanvasRenderingContext2D) {
  const n = 96 * 96,
    data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) data[k * n + i] = tile.data[i * 4 + k] / 255;
  const input = new ort.Tensor("float32", data, [1, 3, 96, 96]);
  let out: ort.InferenceSession.ReturnType | undefined;
  try {
    model ??= await load();
    try {
      out = await model.run({ input });
    } catch {
      const old = model;
      model = undefined;
      await old.release().catch(() => {});
      model = await load(true);
      out = await model.run({ input });
    }
    const result = out.output.data as Float32Array;
    const img = ctx.createImageData(384, 384);
    for (let i = 0; i < 384 * 384; i++) {
      for (let k = 0; k < 3; k++)
        img.data[i * 4 + k] = result[k * 384 * 384 + i] * 255;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return ctx.canvas;
  } finally {
    input.dispose();
    out?.output?.dispose();
  }
}
export async function enhancePhoto(
  file: Blob,
  o: Controls,
  progress: (f: number) => void,
) {
  const image = await createImageBitmap(file);
  const buffers: HTMLCanvasElement[] = [];
  function allocate(w: number, h: number) {
    const ctx = surface(w, h);
    buffers.push(ctx.canvas);
    return ctx;
  }
  try {
    const s = o.scale,
      w = image.width * s,
      h = image.height * s;
    if (w * h > 16000000 || Math.max(w, h) > 8192)
      throw Error(
        "Output exceeds the mobile canvas limit. Choose a smaller scale or crop the source.",
      );
    const dst = allocate(w, h),
      all = tiles(image.width, image.height);
    const src = allocate(96, 96),
      base = allocate(96 * s, 96 * s),
      detail = o.neural ? allocate(96 * s, 96 * s) : undefined,
      scratch = o.neural ? allocate(384, 384) : undefined;
    let finished = 0;
    for (const tile of all) {
      const { x, y } = tile;
      src.clearRect(0, 0, 96, 96);
      src.drawImage(image, 8 - x, 8 - y);
      // Extend the outside border so convolutions do not see a black seam.
      const right = x + 88 - image.width,
        bottom = y + 88 - image.height;
      if (!x) src.drawImage(src.canvas, 8, 0, 1, 96, 0, 0, 8, 96);
      if (right > 0)
        src.drawImage(
          src.canvas,
          95 - right,
          0,
          1,
          96,
          96 - right,
          0,
          right,
          96,
        );
      if (!y) src.drawImage(src.canvas, 0, 8, 96, 1, 0, 0, 96, 8);
      if (bottom > 0)
        src.drawImage(
          src.canvas,
          0,
          95 - bottom,
          96,
          1,
          0,
          96 - bottom,
          96,
          bottom,
        );
      const size = 96 * s,
        tw = tile.w * s,
        th = tile.h * s;
      base.clearRect(0, 0, size, size);
      base.drawImage(src.canvas, 0, 0, size, size);
      const raw = base.getImageData(0, 0, size, size).data;
      let enhanced;
      if (detail && scratch) {
        try {
          await infer(src.getImageData(0, 0, 96, 96), scratch);
        } catch (error) {
          throw new NeuralUnavailable("AI inference unavailable", {
            cause: error,
          });
        }
        detail.drawImage(scratch.canvas, 0, 0, size, size);
        enhanced = detail.getImageData(0, 0, size, size).data;
      }
      const output = dst.getImageData(x * s, y * s, tw, th),
        pixels = output.data;
      for (let j = 0; j < th; j++)
        for (let i = 0; i < tw; i++) {
          const pos = 4 * ((j + 8 * s) * size + i + 8 * s),
            p = 4 * (j * tw + i);
          const alpha = feather(i, x, s) * feather(j, y, s);
          const r =
            Math.hypot(x * s + i - w * o.focus.x, y * s + j - h * o.focus.y) /
            Math.min(w, h);
          const amount = clamp((r - o.focus.radius) * 12, 0, 1);
          for (let k = 0; k < 3; k++) {
            const z = pos + k,
              v = raw[z],
              a = 4 * size;
            const avg = (raw[z - 4] + raw[z + 4] + raw[z - a] + raw[z + a]) / 4;
            const correction = enhanced ? clamp(enhanced[z] - v, -12, 12) : 0;
            const processed =
              tone(v, avg, o.exposure, o.dehaze, o.sharp, o.denoise) +
              o.warmth * (1 - k) +
              correction +
              (v -
                (raw[z - a * s] +
                  raw[z + a * s] +
                  raw[z - 4 * s] +
                  raw[z + 4 * s]) /
                  4) *
                o.contrast;
            pixels[p + k] =
              pixels[p + k] * (1 - alpha) +
              (v + (processed - v) * amount) * alpha;
          }
          pixels[p + 3] = raw[pos + 3];
        }
      dst.putImageData(output, x * s, y * s);
      progress(++finished / all.length);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (o.look !== "Natural HD") {
      const layer = allocate(w, h);
      lights(layer.canvas, o.look, o.focus);
      dst.drawImage(layer.canvas, 0, 0);
    }
    return await new Promise<Blob>((resolve, reject) =>
      dst.canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Unable to encode image"))),
        "image/png",
      ),
    );
  } finally {
    image.close();
    for (const canvas of buffers) canvas.width = canvas.height = 0;
  }
}
