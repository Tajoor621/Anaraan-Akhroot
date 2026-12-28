export function tiles(w: number, h: number) {
  const list = [];
  for (let y = 0; y < h; y += 72)
    for (let x = 0; x < w; x += 72)
      list.push({ x, y, w: Math.min(80, w - x), h: Math.min(80, h - y) });
  return list;
}
export const feather = (i: number, origin: number, scale: number) =>
  origin === 0 ? 1 : Math.min(1, (i + 0.5) / (8 * scale));
export const clamp = (n: number, min = 0, max = 255) =>
  Math.min(max, Math.max(min, n));
export function tone(
  value: number,
  avg: number,
  exposure: number,
  contrast: number,
  sharp: number,
  denoise: number,
) {
  const high = value - avg;
  const detail = high * (sharp - (Math.abs(high) < 22 ? denoise : 0));
  return clamp(((value + detail) * 2 ** exposure - 128) * (1 + contrast) + 128);
}
export const frameSize = (w: number, h: number, edge: number) => {
  const ratio = Math.min(
    edge / Math.max(w, h),
    (edge * 9) / 16 / Math.min(w, h),
  );
  return [w, h].map((n) => Math.max(2, Math.round((n * ratio) / 2) * 2));
};
