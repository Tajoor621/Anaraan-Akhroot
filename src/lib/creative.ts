import { renderMP4 } from "./film.ts";
/** Original, on-device templates. These are deterministic graphics, not neural inference. */
export const templates = [
  {
    id: "botanical",
    name: "Botanical sticker",
    kind: "image",
    colors: ["#183d30", "#f9c97e", "#de8f8e"],
  },
  {
    id: "bloom",
    name: "Pressed flowers",
    kind: "image",
    colors: ["#f8e6ce", "#9b584e", "#547761"],
  },
  {
    id: "fashion",
    name: "Fashion editorial",
    kind: "image",
    colors: ["#17202b", "#e7c79d", "#a26565"],
  },
  {
    id: "scrapbook",
    name: "Paper collage",
    kind: "image",
    colors: ["#e1c7a4", "#804e3f", "#68827a"],
  },
  {
    id: "comic",
    name: "Comic halftone",
    kind: "image",
    colors: ["#f6db74", "#2b243b", "#dc5b4e"],
  },
  {
    id: "poster",
    name: "Minimal poster",
    kind: "image",
    colors: ["#152936", "#d1b37a", "#5e8e8b"],
  },
  {
    id: "noir",
    name: "Silver noir",
    kind: "image",
    colors: ["#14151b", "#ece4d6", "#7a7f92"],
  },
  {
    id: "gold",
    name: "Golden hour",
    kind: "image",
    colors: ["#4b211e", "#efc27b", "#b56d49"],
  },
  {
    id: "neon",
    name: "Neon chrome",
    kind: "image",
    colors: ["#17162e", "#8ce9e4", "#bd77fc"],
  },
  {
    id: "abstract",
    name: "Abstract atelier",
    kind: "image",
    colors: ["#1d2831", "#ebc289", "#b66d82"],
  },
  {
    id: "clean",
    name: "Clean photo edit",
    kind: "image",
    colors: ["#263139", "#eeeeeb", "#88a3af"],
  },
  {
    id: "comic-motion",
    name: "Comic motion",
    kind: "video",
    colors: ["#242436", "#ffdc78", "#f47059"],
  },
  {
    id: "cinema",
    name: "Cinematic push-in",
    kind: "video",
    colors: ["#16252a", "#eac597", "#82756d"],
  },
  {
    id: "light-leak",
    name: "Light leak film",
    kind: "video",
    colors: ["#45263c", "#efb771", "#bd7899"],
  },
  {
    id: "bloom-motion",
    name: "Botanical motion",
    kind: "video",
    colors: ["#213d33", "#e5b673", "#dd9d9d"],
  },
  {
    id: "morph",
    name: "Two-photo morph",
    kind: "morph",
    colors: ["#173540", "#e5c093", "#956b94"],
  },
  {
    id: "wipe",
    name: "Diagonal reveal",
    kind: "morph",
    colors: ["#283341", "#f1b78e", "#8a9fc0"],
  },
  {
    id: "dissolve",
    name: "Soft dissolve",
    kind: "morph",
    colors: ["#442f45", "#f0cda5", "#a68ca8"],
  },
] as const;
export type Template = (typeof templates)[number];
export type EditSettings = {
  ratio: "1:1" | "9:16" | "16:9" | "4:5";
  width: number;
  brightness: number;
  contrast: number;
  saturation: number;
  rotation: number;
  flip: boolean;
  caption: string;
  seconds: number;
  amount: number;
  seed: number;
};
export const defaults: EditSettings = {
  ratio: "1:1",
  width: 720,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  rotation: 0,
  flip: false,
  caption: "",
  seconds: 4,
  amount: 0.5,
  seed: 1,
};
export function dimensions(ratio: EditSettings["ratio"], width: number) {
  const [a, b] = ratio.split(":").map(Number);
  const w = Math.max(
    2,
    Math.round(Math.min(1080, Math.max(240, width)) / 2) * 2,
  );
  return [w, Math.round((w * b) / a / 2) * 2] as const;
}
export function hashText(text: string, seed: number) {
  let value = seed >>> 0;
  for (const c of text) {
    value ^= c.codePointAt(0)!;
    value = Math.imul(value, 16777619) >>> 0;
  }
  return value || 1;
}
function random(seed: number) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}
export function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}
type Photo = ImageBitmap | HTMLVideoElement;
async function bitmap(blob: Blob) {
  if (
    !/^image\/(png|jpeg|webp|gif|avif)(;|$)/i.test(blob.type) ||
    blob.size > 35 * 1024 * 1024
  )
    throw Error("Choose a supported picture under 35 MB.");
  const b = await createImageBitmap(blob);
  if (!b.width || !b.height || b.width * b.height > 48_000_000) {
    b.close();
    throw Error("Choose a picture under 48 megapixels.");
  }
  return b;
}
function photo(
  ctx: CanvasRenderingContext2D,
  p: Photo,
  w: number,
  h: number,
  s: EditSettings,
  zoom = 1,
  shift = 0,
) {
  ctx.save();
  const odd = s.rotation % 180 !== 0;
  const rw = odd ? h : w,
    rh = odd ? w : h;
  const pw = p instanceof HTMLVideoElement ? p.videoWidth : p.width,
    ph = p instanceof HTMLVideoElement ? p.videoHeight : p.height;
  const scale = Math.max(rw / pw, rh / ph) * zoom;
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.translate(w / 2 + shift, h / 2);
  ctx.rotate((s.rotation * Math.PI) / 180);
  ctx.scale(s.flip ? -1 : 1, 1);
  ctx.filter = `brightness(${s.brightness}%) contrast(${s.contrast}%) saturate(${s.saturation}%)`;
  ctx.drawImage(
    p,
    (-pw * scale) / 2,
    (-ph * scale) / 2,
    pw * scale,
    ph * scale,
  );
  ctx.restore();
}
function flower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  a: string,
  b: string,
) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.ellipse(r * 0.7, 0, r * 0.62, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = b;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function graphic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: Template,
  s: EditSettings,
  time: number,
) {
  const rand = random(hashText(s.caption, t.id.length + s.seed)),
    [a, b, c] = t.colors,
    m = Math.min(w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, a);
  g.addColorStop(1, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = (0.04 + rand() * 0.27) * m;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rand() - 0.5) * Math.PI + time * 0.2);
    ctx.globalAlpha = 0.15 + rand() * 0.4;
    ctx.fillStyle = i % 2 ? b : c;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
function draw(
  ctx: CanvasRenderingContext2D,
  t: Template,
  s: EditSettings,
  a?: Photo,
  b?: Photo,
  time = 0,
) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height,
    m = Math.min(w, h),
    [bg, accent, alt] = t.colors;
  ctx.globalAlpha = 1;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const p = smooth(time);
  if (t.kind === "morph" && a && b) {
    if (t.id === "wipe") {
      photo(ctx, a, w, h, s);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * p * 1.25, 0);
      ctx.lineTo(w * p * 1.25 - w * 0.25, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      photo(ctx, b, w, h, s);
      ctx.restore();
    } else if (t.id === "dissolve") {
      photo(ctx, a, w, h, s);
      ctx.globalAlpha = p;
      photo(ctx, b, w, h, s);
      ctx.globalAlpha = 1;
    } else {
      // Geometric zoom and opposing image deformation plus eased crossfade; no face swap.
      const strength = Math.sin(Math.PI * p) * 0.13;
      const layer = document.createElement("canvas");
      layer.width = w;
      layer.height = h;
      const lc = layer.getContext("2d")!;
      const bands = 32;
      const warp = (im: Photo, direction: number, alpha: number) => {
        photo(lc, im, w, h, s, 1 + strength * 2);
        ctx.globalAlpha = alpha;
        for (let i = 0; i < bands; i++) {
          const y = Math.floor((i * h) / bands),
            end = Math.floor(((i + 1) * h) / bands);
          const shift =
            direction * w * strength * Math.sin((i / bands) * Math.PI * 2);
          ctx.drawImage(
            layer,
            0,
            y,
            w,
            end - y,
            shift - w * strength,
            y,
            w * (1 + 2 * strength),
            end - y,
          );
        }
        ctx.globalAlpha = 1;
      };
      warp(a, 1, 1);
      warp(b, -1, p);
    }
  } else if (a) {
    if (t.id === "fashion" || t.id === "scrapbook") {
      ctx.fillStyle = accent;
      ctx.fillRect(w * 0.055, h * 0.05, w * 0.89, h * 0.9);
      ctx.save();
      ctx.translate(w * 0.1, h * 0.1);
      ctx.rotate(-0.035);
      ctx.fillStyle = "#fff4df";
      ctx.fillRect(-8, -8, w * 0.7 + 16, h * 0.65 + 16);
      photo(ctx, a, w * 0.7, h * 0.65, s);
      ctx.restore();
      ctx.save();
      ctx.translate(w * 0.48, h * 0.56);
      ctx.rotate(0.12);
      ctx.fillStyle = "#fff4df";
      ctx.fillRect(-8, -8, w * 0.42 + 16, h * 0.36 + 16);
      photo(ctx, a, w * 0.42, h * 0.36, s, 1.55);
      ctx.restore();
    } else if (
      t.id === "botanical" ||
      t.id === "bloom" ||
      t.id === "bloom-motion"
    ) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.42, 0, 0, Math.PI * 2);
      ctx.clip();
      photo(ctx, a, w, h, s, 1 + 0.045 * Math.sin(time * Math.PI));
      ctx.restore();
    } else {
      const setting = {
        ...s,
        saturation:
          t.id === "noir"
            ? 0
            : t.id.includes("comic")
              ? Math.min(170, s.saturation + 40)
              : s.saturation,
        contrast: t.id.includes("comic")
          ? Math.min(180, s.contrast + 35)
          : s.contrast,
      };
      photo(ctx, a, w, h, setting, t.kind === "video" ? 1 + 0.12 * p : 1);
    }
  } else graphic(ctx, w, h, t, s, time);
  if (t.id === "botanical" || t.id === "bloom" || t.id === "bloom-motion") {
    const rand = random(s.seed || 1);
    for (let i = 0; i < 16; i++) {
      const ang = (i * Math.PI * 2) / 16;
      flower(
        ctx,
        w / 2 + Math.cos(ang) * w * 0.42,
        h / 2 + Math.sin(ang) * h * 0.42,
        m * (0.036 + rand() * 0.025),
        i % 2 ? accent : alt,
        bg,
      );
    }
  }
  if (t.id.includes("comic")) {
    const img = ctx.getImageData(0, 0, w, h),
      d = img.data;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const l = (d[i] + 2 * d[i + 1] + d[i + 2]) / 4;
        const edge =
          x + 1 < w
            ? Math.abs(l - (d[i + 4] + 2 * d[i + 5] + d[i + 6]) / 4)
            : 0;
        for (let k = 0; k < 3; k++)
          d[i + k] =
            edge > 42 ||
            ((x % 8) - 4) ** 2 + ((y % 8) - 4) ** 2 < (170 - l) / 28
              ? 25
              : Math.round(d[i + k] / 51) * 51;
      }
    ctx.putImageData(img, 0, 0);
  }
  if (["gold", "neon", "light-leak"].includes(t.id)) {
    const g = ctx.createRadialGradient(
      w * (0.22 + time * 0.5),
      h * 0.15,
      0,
      w * 0.3,
      h * 0.15,
      m,
    );
    g.addColorStop(0, accent + "77");
    g.addColorStop(1, alt + "00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (t.id === "poster" || t.id === "abstract") {
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, m * 0.006);
    ctx.strokeRect(m * 0.045, m * 0.045, w - m * 0.09, h - m * 0.09);
  }
  if (s.caption.trim()) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(m * 0.056)}px system-ui`;
    ctx.fillStyle = "#10151cdd";
    ctx.fillRect(w * 0.06, h * 0.84, w * 0.88, h * 0.11);
    ctx.fillStyle = "#fff5e8";
    ctx.fillText(s.caption.trim().slice(0, 80), w / 2, h * 0.895, w * 0.82);
  }
}
function png(c: HTMLCanvasElement) {
  return new Promise<Blob>((res, rej) =>
    c.toBlob(
      (b) => (b ? res(b) : rej(Error("Image export failed."))),
      "image/png",
    ),
  );
}
function record(
  c: HTMLCanvasElement,
  seconds: number,
  render: (t: number) => void,
  progress?: (percent: number) => void,
) {
  return new Promise<Blob>((resolve, reject) => {
    if (!c.captureStream || !window.MediaRecorder) {
      reject(Error("Video recording unavailable in this browser."));
      return;
    }
    const stream = c.captureStream(24);
    let r: MediaRecorder;
    try {
      const mimeType = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/mp4",
      ].find((x) => MediaRecorder.isTypeSupported(x));
      r = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 3_500_000,
      });
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      reject(e);
      return;
    }
    const chunks: Blob[] = [];
    let raf = 0,
      timer = 0,
      failed = false;
    const cleanup = () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
      stream.getTracks().forEach((t) => t.stop());
    };
    const fail = (e: unknown) => {
      if (failed) return;
      failed = true;
      if (r.state !== "inactive") r.stop();
      cleanup();
      reject(e);
    };
    const visible = () => {
      if (document.hidden)
        fail(Error("Keep the studio visible until recording finishes."));
    };
    r.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    r.onerror = () => fail(Error("Video recording failed."));
    r.onstop = () => {
      cleanup();
      if (!failed) {
        if (chunks.length) resolve(new Blob(chunks, { type: r.mimeType }));
        else reject(Error("Empty recording."));
      }
    };
    document.addEventListener("visibilitychange", visible);
    try {
      render(0);
      r.start();
      const start = performance.now();
      timer = window.setTimeout(
        () => fail(Error("Video recording timed out.")),
        seconds * 1000 + 8000,
      );
      const tick = () => {
        if (r.state !== "recording") return;
        try {
          const t = Math.min(1, (performance.now() - start) / (seconds * 1000));
          render(t);
          progress?.(Math.round(t * 100));
          if (t >= 1) r.stop();
          else raf = requestAnimationFrame(tick);
        } catch (e) {
          fail(e);
        }
      };
      raf = requestAnimationFrame(tick);
    } catch (e) {
      fail(e);
    }
  });
}
export async function renderTemplate(
  t: Template,
  s: EditSettings,
  first?: Blob,
  second?: Blob,
  preview = false,
  progress?: (p: number) => void,
) {
  if (t.kind === "morph" && (!first || !second))
    throw Error("Choose both photos.");
  const c = document.createElement("canvas"),
    [w, h] = dimensions(s.ratio, preview ? 360 : s.width);
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", {
    willReadFrequently: t.id.includes("comic"),
  });
  if (!ctx) throw Error("Canvas unavailable.");
  let a: Photo | undefined, b: Photo | undefined, videoUrl: string | undefined;
  try {
    if (first?.type.startsWith("video/")) {
      if (t.kind !== "video" || first.size > 80 * 1024 * 1024)
        throw Error("Choose a motion template and a video under 80 MB.");
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      a = v;
      videoUrl = URL.createObjectURL(first);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(Error("Video loading timed out.")),
          15000,
        );
        v.onloadeddata = () => {
          clearTimeout(timer);
          resolve();
        };
        v.onerror = () => {
          clearTimeout(timer);
          reject(Error("Unsupported video format."));
        };
        v.src = videoUrl!;
      });
      if (!Number.isFinite(v.duration) || v.duration < 0.1 || v.duration > 30)
        throw Error("Choose a video from 0.1 to 30 seconds.");
    } else if (first) a = await bitmap(first);
    if (second && t.kind === "morph") b = await bitmap(second);
    if (preview || t.kind === "image") {
      draw(ctx, t, s, a, b, t.kind === "morph" ? s.amount : 0);
      return await png(c);
    }
    const seconds = Math.max(2, Math.min(10, s.seconds));
    if (!window.MediaRecorder || !c.captureStream)
      return await renderMP4(
        c,
        seconds,
        async (time) => {
          const video = a;
          if (video instanceof HTMLVideoElement) {
            const at =
              Math.min(seconds - 1 / 24, time * seconds) % video.duration;
            if (Math.abs(video.currentTime - at) > 0.001)
              await new Promise<void>((resolve, reject) => {
                const timeout = setTimeout(
                  () => reject(Error("Video seek timed out.")),
                  10000,
                );
                video.onseeked = () => {
                  clearTimeout(timeout);
                  resolve();
                };
                video.currentTime = at;
              });
          }
          draw(ctx, t, s, a, b, time);
        },
        progress,
      );
    if (a instanceof HTMLVideoElement) {
      a.loop = true;
      await a.play();
    }
    return await record(
      c,
      seconds,
      (time) => draw(ctx, t, s, a, b, time),
      progress,
    );
  } finally {
    if (a instanceof HTMLVideoElement) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    } else a?.close();
    if (b instanceof ImageBitmap) b.close();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }
}
