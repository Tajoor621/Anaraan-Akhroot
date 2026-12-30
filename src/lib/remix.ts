import { renderMP4 } from "./film";
export type ClipOptions = {
  width: number;
  seconds: number;
  motion: "pulse" | "push" | "pan" | "lights";
};
export const defaultClip: ClipOptions = {
  width: 720,
  seconds: 4,
  motion: "pulse",
};
export const effects = [
  "Live photo",
  "Comic video",
  "Floral sticker",
  "Fashion collage",
] as const;
export type Effect = (typeof effects)[number];

function comic(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!,
    { width: w, height: h } = c;
  const pixels = ctx.getImageData(0, 0, w, h),
    p = pixels.data;
  const lum = (i: number) => (p[i] + 2 * p[i + 1] + p[i + 2]) / 4;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        l = lum(i);
      const edge =
        (x + 1 < w ? Math.abs(l - lum(i + 4)) : 0) +
          (y + 1 < h ? Math.abs(l - lum(i + 4 * w)) : 0) >
        37;
      const dot = ((x % 7) - 3) ** 2 + ((y % 7) - 3) ** 2 < (190 - l) / 25;
      for (let k = 0; k < 3; k++)
        p[i + k] =
          edge || dot ? 18 : Math.round((p[i + k] * 1.45 - l * 0.45) / 51) * 51;
    }
  ctx.putImageData(pixels, 0, 0);
}

export async function remix(
  blob: Blob,
  effect: Effect,
  spicy: boolean,
  caption: string,
  w: number,
  clip = defaultClip,
) {
  const sticker = effect === "Floral sticker",
    fashion = effect === "Fashion collage",
    ink = effect === "Comic video";
  const h = sticker ? w : (w * 16) / 9;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const photo = document.createElement("canvas");
  photo.width = w;
  photo.height = h;
  const pic = photo.getContext("2d")!;
  const img = new Image(),
    url = URL.createObjectURL(blob);
  try {
    img.src = url;
    await img.decode();
    const scale = Math.max(w / img.width, h / img.height);
    pic.drawImage(
      img,
      (w - img.width * scale) / 2,
      (h - img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
  } finally {
    URL.revokeObjectURL(url);
  }
  if (ink) comic(photo);
  const accent = spicy ? "#fc5274" : "#efbc58",
    dark = spicy ? "#380c20" : "#112342";
  function circle(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function frame(t: number) {
    ctx.save();
    ctx.scale(w / 720, w / 720);
    if (sticker) {
      ctx.save();
      circle(360, 360, 322, "white");
      ctx.clip();
      ctx.drawImage(photo, 0, 0, 720, 720);
      ctx.restore();
      ctx.strokeStyle = "#fff8e6";
      ctx.lineWidth = 17;
      ctx.stroke();
      for (let i = 0; i < 13; i++) {
        const a = i * 0.255 - 0.38;
        ctx.save();
        ctx.translate(360 + 302 * Math.cos(a), 360 + 302 * Math.sin(a));
        ctx.rotate(a);
        for (let j = 0; j < 7; j++) {
          ctx.rotate((2 * Math.PI) / 7);
          circle(21, 0, 16, i % 2 ? accent : "#fff2d4");
        }
        circle(0, 0, 13, "#d29536");
        ctx.restore();
      }
    } else if (fashion) {
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, 720, 1280);
      ctx.fillStyle = accent;
      ctx.fillRect(35, 110, 640, 1010);
      for (const [x, y, size, angle, zoom] of [
        [318, 543, 504, -0.11, 1],
        [516, 905, 310, 0.13, 1.55],
        [146, 1012, 205, -0.08, 2],
      ]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = "#f9eddb";
        ctx.fillRect(
          -size * 0.5 - 12,
          -size * 0.72 - 12,
          size + 24,
          size * 1.44 + 56,
        );
        const sw = w / zoom,
          sh = sw * 1.44;
        ctx.drawImage(
          photo,
          (w - sw) / 2,
          (h - sh) * 0.38,
          sw,
          sh,
          -size * 0.5,
          -size * 0.72,
          size,
          size * 1.44,
        );
        ctx.restore();
      }
    } else {
      const pulse = (1 - Math.cos(t * Math.PI * 2)) / 2;
      const ease = (1 - Math.cos(t * Math.PI)) / 2;
      const zoom =
        clip.motion === "lights"
          ? 1
          : clip.motion === "push"
            ? 1 + ease * 0.18
            : clip.motion === "pan"
              ? 1.18
              : ink
                ? 1 + 0.13 * [0, 1, 2, 1, 0][Math.floor(t * 4)]
                : 1 + 0.095 * pulse;
      ctx.drawImage(
        photo,
        (clip.motion === "pan" ? 720 * ease : 360) * (1 - zoom),
        640 * (1 - zoom),
        720 * zoom,
        1280 * zoom,
      );
      if (ink) {
        ctx.translate(360, 640);
        for (let i = 0; i < 70; i++) {
          ctx.rotate(Math.PI / 35);
          ctx.fillStyle = i % 3 ? "#fff9" : "#151219bb";
          ctx.beginPath();
          ctx.moveTo(800, -14);
          ctx.lineTo(300 + 110 * Math.sin(i * 73 + t * 12.566), 0);
          ctx.lineTo(800, 14);
          ctx.fill();
        }
        ctx.translate(-360, -640);
      } else {
        ctx.globalCompositeOperation = "screen";
        for (let i = 0; i < 34; i++) {
          const y = ((i * 0.618 + t) % 1) * 1450 - 85;
          ctx.globalAlpha = 0.17 + 0.13 * Math.sin(i + t * 6.28);
          circle(
            360 + 320 * Math.sin(i * 23) + 40 * Math.cos(t * 6.28 + i),
            y,
            5 + (i % 8) * 5,
            accent,
          );
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
    }
    if (caption) {
      ctx.font = "italic bold 54px Georgia";
      ctx.textAlign = "center";
      const y = sticker ? 526 : 1190;
      ctx.fillStyle = dark;
      ctx.fillRect(90, y - 60, 540, 86);
      ctx.fillStyle = "#fff6e6";
      ctx.fillText(caption, 360, y, 508);
    }
    ctx.restore();
  }
  frame(0);
  if (sticker || fashion)
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Export failed"))),
        "image/png",
      ),
    );
  if (!canvas.captureStream || !window.MediaRecorder)
    return renderMP4(canvas, clip.seconds, frame);
  const stream = canvas.captureStream(24);
  try {
    const recorder = new MediaRecorder(stream, { videoBitsPerSecond: 6000000 }),
      chunks: Blob[] = [];
    return await new Promise<Blob>((resolve, reject) => {
      const start = performance.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => reject(Error("Recording failed"));
      recorder.onstop = () =>
        chunks.length
          ? resolve(new Blob(chunks, { type: recorder.mimeType }))
          : reject(Error("No video recorded"));
      function draw() {
        if (recorder.state !== "recording") return;
        const t = (performance.now() - start) / (1000 * clip.seconds);
        frame(Math.min(t, 1));
        if (t >= 1) recorder.stop();
        else requestAnimationFrame(draw);
      }
      recorder.start();
      draw();
    });
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}
