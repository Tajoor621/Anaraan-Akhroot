import { useState } from "react";
import { Media } from "./Gallery";
import Portrait from "./Portrait";
import { enhancePhoto, NeuralUnavailable, type Controls } from "./lib/upscale";
import { film } from "./lib/film";
import { getDB, type Asset } from "./lib/db";
import { useLibrary } from "./stores/library";
import { useSettings } from "./stores/settings";

const defaults: Controls = {
  scale: 1,
  sharp: 0.3,
  contrast: 0.15,
  denoise: 0.45,
  exposure: 0,
  warmth: 0,
  dehaze: 0.02,
  look: "Natural HD",
  focus: { x: 0.5, y: 0.35, radius: 0.18 },
  neural: false,
};
const presets: Record<string, Partial<Controls>> = {
  "Portrait clean": {},
  "Low-light": { denoise: 0.8, exposure: 0.6 },
  "Upscale 2×": { scale: 2, neural: true },
  "Upscale 4×": { scale: 4, neural: true },
  "Upscale 8×": { scale: 8, neural: true },
  "Restore old photo": { denoise: 0.75, contrast: 0.4, sharp: 0.5, warmth: 5 },
  Full: {
    scale: 2,
    sharp: 0.45,
    denoise: 0.6,
    contrast: 0.4,
    dehaze: 0.08,
    neural: true,
  },
};
export default function Enhance({
  initial,
  done,
}: {
  initial?: Blob;
  done: () => void;
}) {
  const [file, set] = useState(initial),
    [o, update] = useState(defaults),
    [preset, select] = useState("Portrait clean");
  const [v, video] = useState({
    edge: 1920,
    denoise: true,
    stabilize: false,
    fps60: false,
  });
  const [busy, work] = useState(false),
    [msg, say] = useState(""),
    [result, show] = useState<Asset>(),
    [split, slide] = useState(50),
    [consent, agree] = useState(false);
  const isVideo = file?.type.startsWith("video/");
  const spicy = useSettings((s) => s.spicyMode);
  function patch(change: Partial<Controls>) {
    update({ ...o, ...change });
  }
  async function run() {
    if (!file || busy || !consent) return;
    work(true);
    say("Preparing local processor…");
    const start = performance.now();
    const lock = await navigator.wakeLock
      ?.request("screen")
      .catch(() => undefined);
    const progress = (n: number) =>
      say(
        Math.round(n * 100) +
          "% · " +
          (n > 0
            ? Math.ceil(((performance.now() - start) * (1 - n)) / n / 1000) +
              "s remaining"
            : "Starting"),
      );
    try {
      let actual = o;
      let blob: Blob;
      if (isVideo) blob = await film(file, v, progress);
      else {
        try {
          blob = await enhancePhoto(file, o, progress);
        } catch (error) {
          if (!(error instanceof NeuralUnavailable)) throw error;
          actual = { ...o, neural: false };
          say("AI model unavailable. Applying local restoration…");
          blob = await enhancePhoto(file, actual, progress);
        }
      }
      const model = isVideo
        ? "Local video"
        : actual.neural
          ? "Real-ESRGAN general x4v3"
          : "Local restoration";
      show({
        id: crypto.randomUUID(),
        blob,
        kind: isVideo ? "video" : "image",
        mime: blob.type,
        provider: "On device",
        model,
        prompt: isVideo ? "Video clean" : preset,
        ts: Date.now(),
        tags: ["Enhanced"],
        spicy: false,
        provenance: {
          model,
          version: "1.0",
          settings: isVideo ? { ...v } : { ...actual },
        },
      });
      say(
        "Preview ready. " +
          (isVideo || !o.neural
            ? "The original is unchanged."
            : actual.neural
              ? "Real-ESRGAN applied. The original is unchanged."
              : "Local restoration applied without Real-ESRGAN. To retry AI enhancement, reconnect, reload the studio and try again."),
      );
    } catch (e) {
      if (
        e instanceof Error &&
        /importing a module|dynamic.*import|module script|failed to fetch/i.test(
          e.message,
        )
      ) {
        say(
          "The local processor is missing. Reconnect, then choose Settings → Check for updates & reload. Your original is unchanged.",
        );
        return;
      }
      say(
        e instanceof Error
          ? e.message
          : "Local processing failed. Try a lower scale.",
      );
    } finally {
      work(false);
      await lock?.release();
    }
  }
  return (
    <section>
      <p>Enhance v2 · $0 · Files stay on this device.</p>
      {result && file ? (
        <>
          <div style={{ position: "relative" }}>
            <Media blob={file} />
            <div
              style={{
                position: "absolute",
                inset: 0,
                clipPath: "inset(0 0 0 " + split + "%)",
              }}
            >
              <Media blob={result.blob} />
            </div>
          </div>
          <label>
            Before / after
            <input
              type="range"
              value={split}
              onChange={(e) => slide(Number(e.target.value))}
            />
          </label>
          <button
            onClick={() => {
              show(undefined);
              say("");
            }}
          >
            Undo
          </button>
          <button
            className="primary"
            onClick={async () => {
              try {
                await (await getDB()).add("assets", result);
                await useLibrary.getState().refresh();
                done();
              } catch {
                say("Save failed. Check device storage.");
              }
            }}
          >
            Save new asset
          </button>
        </>
      ) : (
        <fieldset className="grid gap-4 min-w-0" disabled={busy}>
          <label>
            Choose picture or video
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => {
                set(e.target.files?.[0]);
                agree(false);
                say("");
              }}
            />
          </label>
          {isVideo && file ? (
            <>
              <Media blob={file} />
              <h2>Video clean</h2>
              <p>
                Silent · 30 seconds maximum · 6 Mbps. Advanced filters may take
                several minutes.
              </p>
              <select
                value={v.edge}
                onChange={(e) => video({ ...v, edge: Number(e.target.value) })}
              >
                <option value={1920}>1080p</option>
                <option
                  disabled={navigator.hardwareConcurrency < 4}
                  value={3840}
                >
                  4K
                </option>
              </select>
              {(["denoise", "fps60", "stabilize"] as const).map((n, i) => (
                <label key={n}>
                  <input
                    type="checkbox"
                    checked={v[n]}
                    onChange={(e) => video({ ...v, [n]: e.target.checked })}
                  />
                  {
                    ["Temporal denoise", "Interpolate to 60 fps", "Stabilize"][
                      i
                    ]
                  }
                </label>
              ))}
            </>
          ) : (
            <>
              <select
                aria-label="Photo preset"
                value={preset}
                onChange={(e) => {
                  select(e.target.value);
                  update({ ...defaults, ...presets[e.target.value] });
                }}
              >
                {Object.keys(presets).map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <Portrait
                enhance
                file={file}
                focus={o.focus}
                setFocus={(focus) => patch({ focus })}
                look={o.look}
                select={(look) => patch({ look })}
                spicy={spicy}
              />
              <label>
                Scale
                <select
                  aria-label="Scale"
                  value={o.scale}
                  onChange={(e) => patch({ scale: Number(e.target.value) })}
                >
                  {[1, 2, 4, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={o.neural}
                  onChange={(e) => patch({ neural: e.target.checked })}
                />{" "}
                Real-ESRGAN · bounded detail outside protected area
              </label>
              <details>
                <summary>Tone & restoration</summary>
                {(
                  [
                    "denoise",
                    "sharp",
                    "contrast",
                    "dehaze",
                    "exposure",
                    "warmth",
                  ] as const
                ).map((name, i) => (
                  <label key={name}>
                    {
                      [
                        "Denoise / compression",
                        "Sharpen / deblur",
                        "Local contrast",
                        "Dehaze",
                        "Exposure",
                        "White balance",
                      ][i]
                    }{" "}
                    · {o[name]}
                    <input
                      type="range"
                      min={i === 5 ? -40 : i === 4 ? -2 : 0}
                      max={i === 5 ? 40 : i === 4 ? 2 : 1}
                      step={i === 5 ? 1 : 0.01}
                      value={o[name]}
                      onChange={(e) =>
                        patch({ [name]: Number(e.target.value) })
                      }
                    />
                  </label>
                ))}
              </details>
            </>
          )}
          <label>
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => agree(e.target.checked)}
            />{" "}
            I have permission to enhance this file. Everyone shown is a
            consenting adult.
          </label>
          <button
            className="primary"
            disabled={!file || !consent}
            onClick={run}
          >
            Enhance on device
          </button>
        </fieldset>
      )}
      <p role="status">{msg}</p>
    </section>
  );
}
