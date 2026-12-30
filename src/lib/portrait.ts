import { composeMP4 } from "./film";
export const looks = {
  "Natural HD": ["transparent", "transparent"],
  "Velvet dusk": ["#f8206666", "#29092dcd"],
  Candlelight: ["#ffc77080", "#471906b0"],
  "Neon lounge": ["#db147f99", "#1849d7aa"],
  Moonlight: ["#72caff55", "#07184dba"],
  "Soft gold": ["#f6cd7966", "#44250699"],
};
export type Look = keyof typeof looks;
export type Focus = { x: number; y: number; radius: number };

export function lights(canvas: HTMLCanvasElement, look: Look, focus: Focus) {
  const { width: w, height: h } = canvas,
    ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  const [first, last] = looks[look];
  const gradient = ctx.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, first);
  gradient.addColorStop(0.47, "transparent");
  gradient.addColorStop(1, last);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  const radius = Math.min(w, h) * focus.radius;
  const x = w * focus.x,
    y = h * focus.y;
  const mask = ctx.createRadialGradient(x, y, radius, x, y, radius * 1.7);
  mask.addColorStop(0, "black");
  mask.addColorStop(1, "transparent");
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

export async function portrait(
  file: Blob,
  look: Look,
  focus: Focus,
  limit: number,
) {
  const video = file.type.startsWith("video/");
  const src = video ? document.createElement("video") : new Image();
  const url = URL.createObjectURL(file);
  try {
    if (src instanceof HTMLVideoElement) {
      src.muted = true;
      src.playsInline = true;
      await new Promise<void>((resolve, reject) => {
        src.onloadeddata = () => resolve();
        src.onerror = () => reject(Error("Cannot read video. Try an MP4."));
        src.src = url;
      });
      if (!Number.isFinite(src.duration) || src.duration > 30)
        throw Error("Choose a clip up to 30 seconds long.");
    } else {
      src.src = url;
      await src.decode();
    }
    const [width, height] =
      src instanceof HTMLVideoElement
        ? [src.videoWidth, src.videoHeight]
        : [src.naturalWidth, src.naturalHeight];
    const scale = Math.min(1, limit / Math.max(width, height));
    const canvas = document.createElement("canvas"),
      layer = document.createElement("canvas");
    const size = (n: number) =>
      video
        ? Math.max(2, Math.round((n * scale) / 2) * 2)
        : Math.max(1, Math.round(n * scale));
    layer.width = canvas.width = size(width);
    layer.height = canvas.height = size(height);
    lights(layer, look, focus);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    function draw() {
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      ctx.drawImage(layer, 0, 0);
    }
    draw();
    if (!(src instanceof HTMLVideoElement))
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error("Try a smaller export."))),
          "image/png",
        ),
      );
    if (!canvas.captureStream || !window.MediaRecorder)
      return await composeMP4(
        file,
        await new Promise<Blob>((resolve, reject) =>
          layer.toBlob(
            (b) => (b ? resolve(b) : reject(Error("Lighting export failed."))),
            "image/png",
          ),
        ),
        canvas.width,
        canvas.height,
        "overlay",
      );
    const stream = canvas.captureStream(30);
    try {
      const recorder = new MediaRecorder(stream, {
        videoBitsPerSecond: 6000000,
      });
      const chunks: Blob[] = [];
      await src.play();
      return await new Promise<Blob>((resolve, reject) => {
        let frame = 0;
        const abort = () => {
          if (recorder.state === "recording") recorder.stop();
          reject(Error("Recording interrupted. Keep the studio visible."));
        };
        const onVisibility = () => {
          if (document.hidden) abort();
        };
        recorder.ondataavailable = (e) => {
          if (e.data.size) chunks.push(e.data);
        };
        recorder.onstop = () =>
          chunks.length
            ? resolve(new Blob(chunks, { type: recorder.mimeType }))
            : reject(Error("Empty recording"));
        recorder.onerror = abort;
        src.onerror = abort;
        function tick() {
          if (recorder.state !== "recording") return;
          draw();
          if (src instanceof HTMLVideoElement && src.ended) recorder.stop();
          else frame = requestAnimationFrame(tick);
        }
        recorder.start();
        document.addEventListener("visibilitychange", onVisibility);
        const timer = setTimeout(abort, 40000);
        const cleanup = () => {
          clearTimeout(timer);
          cancelAnimationFrame(frame);
          document.removeEventListener("visibilitychange", onVisibility);
        };
        recorder.addEventListener("stop", cleanup);
        tick();
      });
    } finally {
      stream.getTracks().forEach((t) => t.stop());
    }
  } finally {
    if (src instanceof HTMLVideoElement) src.pause();
    URL.revokeObjectURL(url);
  }
}
