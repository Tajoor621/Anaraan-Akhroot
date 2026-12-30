import { FFmpeg } from "@ffmpeg/ffmpeg";
import { frameSize } from "./math.ts";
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

// Render by timestamp when a WebView lacks canvas.captureStream/MediaRecorder.
// Keep frames in the worker's virtual filesystem only until the MP4 is muxed.
export function renderMP4(
  canvas: HTMLCanvasElement,
  seconds: number,
  draw: (fraction: number) => void | Promise<void>,
  progress?: (percent: number) => void,
) {
  return withCodec(async (ff) => {
    const fps = 24;
    const frames = Math.round(seconds * fps);
    let bytes = 0;
    for (let i = 0; i < frames; i++) {
      await draw(i / (frames - 1));
      const jpeg = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error("Frame export failed."))),
          "image/jpeg",
          0.92,
        ),
      );
      bytes += jpeg.size;
      if (bytes > 96 * 1024 * 1024)
        throw Error(
          "Recording memory limit reached. Choose a shorter clip or lower resolution.",
        );
      await ff.writeFile(
        "f" + i + ".jpg",
        new Uint8Array(await jpeg.arrayBuffer()),
      );
      progress?.(Math.round((70 * (i + 1)) / frames));
    }
    ff.on("progress", (e) =>
      progress?.(70 + Math.round(Math.min(1, Math.max(0, e.progress)) * 29)),
    );
    const status = await ff.exec([
      "-framerate",
      String(fps),
      "-i",
      "f%d.jpg",
      "-an",
      "-vf",
      "pad=ceil(iw/2)*2:ceil(ih/2)*2",
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-b:v",
      "6M",
      "-movflags",
      "+faststart",
      "clip.mp4",
    ]);
    if (status)
      throw Error("Local MP4 encoding failed. Try a smaller recording size.");
    const data = await ff.readFile("clip.mp4");
    if (typeof data === "string" || !data.length)
      throw Error("Empty recording.");
    progress?.(100);
    return new Blob([new Uint8Array(data)], { type: "video/mp4" });
  });
}

// Silent portrait overlays and letterboxed extensions share the bundled codec.
export function composeMP4(
  source: Blob,
  second: Blob,
  width: number,
  height: number,
  mode: "extend" | "overlay",
) {
  if (source.size + second.size > 180 * 1024 * 1024)
    throw Error("Choose clips under 180 MB combined.");
  return withCodec(async (ff) => {
    const w = Math.ceil(width / 2) * 2,
      h = Math.ceil(height / 2) * 2;
    const fit = `scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=24,format=yuv420p,setpts=PTS-STARTPTS`;
    const graph =
      mode === "extend"
        ? `[0:v]${fit}[a];[1:v]${fit}[b];[a][b]concat=n=2:v=1:a=0[out]`
        : `[0:v]scale=${w}:${h}[base];[base][1:v]overlay=0:0[out]`;
    await ff.writeFile("first", new Uint8Array(await source.arrayBuffer()));
    await ff.writeFile("second", new Uint8Array(await second.arrayBuffer()));
    const code = await ff.exec([
      "-i",
      "first",
      "-i",
      "second",
      "-filter_complex",
      graph,
      "-map",
      "[out]",
      "-an",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-b:v",
      "6M",
      "out.mp4",
    ]);
    if (code) throw Error("Local video composition failed. Try shorter clips.");
    const data = await ff.readFile("out.mp4");
    if (typeof data === "string" || !data.length) throw Error("Empty video.");
    return new Blob([new Uint8Array(data)], { type: "video/mp4" });
  });
}
