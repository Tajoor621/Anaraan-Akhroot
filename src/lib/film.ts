import { FFmpeg } from "@ffmpeg/ffmpeg";
import { frameSize } from "./math";
import {
  Input,
  BlobSource,
  ALL_FORMATS,
  CanvasSink,
  CanvasSource,
  Output,
  Mp4OutputFormat,
  BufferTarget,
  canEncodeVideo,
} from "mediabunny";
export type Film = {
  edge: number;
  denoise: boolean;
  fps60: boolean;
  stabilize: boolean;
};
async function withCodec(task: (ff: FFmpeg) => Promise<Blob>) {
  const ff = new FFmpeg();
  const base = new URL(import.meta.env.BASE_URL + "runtime/", location.origin);
  const parts = await Promise.all(
    [0, 1].map(async (n) => {
      const res = await fetch(base + "part" + n + ".bin");
      if (!res.ok) throw Error("Reconnect to install the local media codec.");
      return res.arrayBuffer();
    }),
  );
  const wasmURL = URL.createObjectURL(
    new Blob(parts, { type: "application/wasm" }),
  );
  try {
    await ff.load({ coreURL: base + "ffmpeg-core.js", wasmURL });
    return await task(ff);
  } finally {
    ff.terminate();
    URL.revokeObjectURL(wasmURL);
  }
}

// Safari can silently return PNG when canvas WebP export is unsupported.
export function encodeWebP(png: Blob) {
  return withCodec(async (ff) => {
    await ff.writeFile("in.png", new Uint8Array(await png.arrayBuffer()));
    const status = await ff.exec([
      "-i",
      "in.png",
      "-frames:v",
      "1",
      "-c:v",
      "libwebp",
      "-quality",
      "92",
      "ref.webp",
    ]);
    if (status)
      throw Error("Could not convert the synthetic reference to WebP.");
    const data = await ff.readFile("ref.webp");
    if (
      typeof data === "string" ||
      String.fromCharCode(...data.slice(8, 12)) !== "WEBP"
    )
      throw Error("Invalid WebP reference.");
    return new Blob([new Uint8Array(data)], { type: "image/webp" });
  });
}
async function fallback(
  file: Blob,
  w: number,
  h: number,
  o: Film,
  progress: (n: number) => void,
) {
  return withCodec(async (ff) => {
    await ff.writeFile("in", new Uint8Array(await file.arrayBuffer()));
    ff.on("progress", (e) => progress(Math.min(0.99, Math.max(0, e.progress))));
    const vf = [
      o.denoise ? "hqdn3d=2:2:4:4" : "",
      o.stabilize ? "deshake" : "",
      o.fps60 ? "minterpolate=fps=60:mi_mode=blend" : "",
      "scale=" + w + ":" + h + ":flags=lanczos",
    ]
      .filter(Boolean)
      .join(",");
    const code = await ff.exec([
      "-i",
      "in",
      "-an",
      "-t",
      "30",
      "-frames:v",
      "1800",
      "-vf",
      vf,
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-b:v",
      "6M",
      "out.mp4",
    ]);
    if (code)
      throw Error("Video filter unavailable. Try 1080p without stabilization.");
    const bytes = (await ff.readFile("out.mp4")) as Uint8Array;
    return new Blob([new Uint8Array(bytes)], { type: "video/mp4" });
  });
}
export async function film(file: Blob, o: Film, progress: (n: number) => void) {
  if (file.size > 180 * 1024 * 1024) throw Error("Choose a clip under 180 MB");
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw Error("No video track");
    const duration = await input.computeDuration();
    if (!Number.isFinite(duration) || duration > 30.05)
      throw Error("Choose up to 30 seconds");
    const [width, height] = frameSize(
      track.displayWidth,
      track.displayHeight,
      o.edge,
    );
    const bitrate = 6000000;
    if (
      o.stabilize ||
      o.fps60 ||
      !window.VideoEncoder ||
      !(await canEncodeVideo("avc", { width, height, bitrate })) ||
      !(await track.canDecode())
    )
      return await fallback(file, width, height, o, progress);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    const sink = new CanvasSink(track, { poolSize: 2 });
    const target = new BufferTarget(),
      output = new Output({ format: new Mp4OutputFormat(), target });
    const encoder = new CanvasSource(canvas, { codec: "avc", bitrate });
    output.addVideoTrack(encoder);
    await output.start();
    let start: number | undefined;
    let frames = 0;
    for await (const frame of sink.canvases()) {
      if (++frames > 1800) throw Error("Maximum 1,800 frames per clip");
      if (document.hidden)
        await new Promise<void>((resolve) =>
          document.addEventListener("visibilitychange", () => resolve(), {
            once: true,
          }),
        );
      start ??= frame.timestamp;
      const t = frame.timestamp - start;
      ctx.globalAlpha = t && o.denoise ? 0.87 : 1;
      ctx.drawImage(frame.canvas, 0, 0, width, height);
      await encoder.add(t, frame.duration);
      progress(Math.min(1, (t + frame.duration) / duration));
    }
    await output.finalize();
    return new Blob([target.buffer!], { type: "video/mp4" });
  } finally {
    input.dispose();
  }
}
