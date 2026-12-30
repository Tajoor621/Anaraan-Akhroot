import { composeMP4 } from "./film";
async function withVideo<T>(
  blob: Blob,
  run: (video: HTMLVideoElement) => Promise<T>,
) {
  const v = document.createElement("video");
  v.muted = v.playsInline = true;
  v.src = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(Error("Unsupported video format"));
    });
    return await run(v);
  } finally {
    v.pause();
    URL.revokeObjectURL(v.src);
  }
}
function canvas(v: HTMLVideoElement) {
  const c = document.createElement("canvas");
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  return c;
}
export const lastFrame = (blob: Blob) =>
  withVideo(blob, async (v) => {
    // MediaRecorder WebM can omit the duration until the first seek past EOF.
    const seek = (time: number) =>
      new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(Error("Frame seek timed out")),
          10000,
        );
        v.onseeked = () => {
          clearTimeout(timer);
          resolve();
        };
        v.onerror = () => {
          clearTimeout(timer);
          reject(Error("Frame unavailable"));
        };
        v.currentTime = time;
      });
    if (!Number.isFinite(v.duration)) await seek(1e7);
    const end = Number.isFinite(v.duration) ? v.duration : v.currentTime;
    if (!Number.isFinite(end) || end >= 1e7)
      throw Error("Video duration unavailable");
    await seek(Math.max(0, end - 0.05));
    const c = canvas(v);
    c.getContext("2d")!.drawImage(v, 0, 0);
    return new Promise<Blob>((resolve, reject) =>
      c.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Frame unavailable"))),
        "image/jpeg",
        0.95,
      ),
    );
  });
export const stitch = (first: Blob, second: Blob) =>
  withVideo(first, (a) =>
    withVideo(second, async (b) => {
      const c = canvas(
          a.videoWidth * a.videoHeight >= b.videoWidth * b.videoHeight ? a : b,
        ),
        ctx = c.getContext("2d")!;
      if (!c.captureStream || !window.MediaRecorder)
        return composeMP4(first, second, c.width, c.height, "extend");
      const stream = c.captureStream(30);
      const recorder = new MediaRecorder(stream, {
        videoBitsPerSecond: 6000000,
      });
      const chunks: Blob[] = [];
      const recorded = new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onerror = () => reject(Error("Recording failed"));
        recorder.onstop = () =>
          resolve(new Blob(chunks, { type: recorder.mimeType }));
      });
      try {
        recorder.start();
        for (const v of [a, b]) {
          await v.play();
          await new Promise<void>((resolve, reject) => {
            function draw() {
              if (v.error || document.hidden)
                return reject(Error("Keep the app open during stitching"));
              const scale = Math.min(
                c.width / v.videoWidth,
                c.height / v.videoHeight,
              );
              const w = v.videoWidth * scale,
                h = v.videoHeight * scale;
              ctx.fillStyle = "black";
              ctx.fillRect(0, 0, c.width, c.height);
              ctx.drawImage(v, (c.width - w) / 2, (c.height - h) / 2, w, h);
              if (v.ended) resolve();
              else requestAnimationFrame(draw);
            }
            draw();
          });
        }
        recorder.stop();
        return await recorded;
      } finally {
        stream.getTracks().forEach((t) => t.stop());
      }
    }),
  );
