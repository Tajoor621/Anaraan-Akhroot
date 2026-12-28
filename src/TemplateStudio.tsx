import { useEffect, useState } from "react";
import { Media } from "./Gallery";
import {
  defaults,
  renderTemplate,
  templates,
  type EditSettings,
  type Template,
} from "./lib/creative";
import { getDB } from "./lib/db";
import { preflight } from "./lib/safety";
import { useLibrary } from "./stores/library";

export default function TemplateStudio({
  done,
  generate,
  initial,
  onBusy,
}: {
  done: () => void;
  generate: (prompt: string) => void;
  initial?: Blob;
  onBusy: (busy: boolean) => void;
}) {
  const [active, setActive] = useState<Template>(
      initial?.type.startsWith("video/")
        ? templates.find((t) => t.id === "comic-motion")!
        : templates[0],
    ),
    [group, setGroup] = useState("all");
  const [settings, update] = useState<EditSettings>(defaults),
    [first, setFirst] = useState<Blob | undefined>(initial),
    [second, setSecond] = useState<Blob>();
  const [accepted, accept] = useState(false),
    [busy, work] = useState(false),
    [error, say] = useState(""),
    [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState<Blob>();
  const assets = useLibrary((s) => s.assets);
  const images = assets.filter(
    (a) =>
      a.kind === "image" || (active.kind === "video" && a.kind === "video"),
  );
  function set<K extends keyof EditSettings>(key: K, value: EditSettings[K]) {
    update((s) => ({ ...s, [key]: value }));
  }
  useEffect(() => {
    let live = true;
    if (active.kind === "morph" && (!first || !second)) {
      setPreview(undefined);
      return;
    }
    const timer = setTimeout(() => {
      renderTemplate(active, settings, first, second, true)
        .then((b) => {
          if (live) setPreview(b);
        })
        .catch((e) => {
          if (live) {
            setPreview(undefined);
            say(e.message);
          }
        });
    }, 180);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [active, settings, first, second]);
  function choose(t: Template) {
    setActive(t);
    if (t.kind !== "video" && first?.type.startsWith("video/"))
      setFirst(undefined);
    if (t.kind !== "morph") setSecond(undefined);
    accept(false);
    say("");
  }
  function source(blob: Blob | undefined, which: number) {
    (which === 1 ? setFirst : setSecond)(blob);
    accept(false);
    say("");
  }
  async function save() {
    if (busy) return;
    work(true);
    onBusy(true);
    say("");
    setProgress(0);
    try {
      if ((first || (active.kind === "morph" && second)) && !accepted)
        throw Error("Confirm consent for the selected photos.");
      const check = await preflight(settings.caption, first ?? second);
      if (!check.ok) throw Error(check.reason);
      const blob = await renderTemplate(
        active,
        settings,
        first,
        second,
        false,
        setProgress,
      );
      await (
        await getDB()
      ).add("assets", {
        id: crypto.randomUUID(),
        ts: Date.now(),
        blob,
        kind: blob.type.startsWith("video/") ? "video" : "image",
        mime: blob.type,
        provider: "On device",
        model: active.name,
        prompt: settings.caption || active.name,
        tags: ["Original template", active.name],
        spicy: false,
        synthetic: false,
      });
      await useLibrary.getState().refresh();
      done();
    } catch (e) {
      say((e as Error).message);
    } finally {
      work(false);
      onBusy(false);
    }
  }
  const visible = templates.filter((t) => group === "all" || t.kind === group);
  return (
    <section className="template-studio">
      <p>
        Creative templates · Free on-device rendering. Photos stay in your
        vault. AI generation is available separately.
      </p>
      <div className="grid grid-cols-4 gap-2">
        {[
          ["all", "All"],
          ["image", "Image"],
          ["video", "Motion"],
          ["morph", "Morph"],
        ].map(([id, label]) => (
          <button
            key={id}
            disabled={busy}
            aria-pressed={group === id}
            onClick={() => setGroup(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="template-grid">
        {visible.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={busy}
            aria-pressed={active.id === t.id}
            onClick={() => choose(t)}
          >
            <span
              className="template-swatch"
              style={{
                background: `linear-gradient(145deg,${t.colors[0]} 0%,${t.colors[2]} 55%,${t.colors[1]} 100%)`,
              }}
            >
              <span>
                {t.kind === "image" ? "✦" : t.kind === "video" ? "▶" : "◐"}
              </span>
            </span>
            <span>{t.name}</span>
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h2>{active.name}</h2>
        <fieldset disabled={busy} className="grid gap-3 min-w-0">
          {preview ? (
            <Media blob={preview} />
          ) : (
            <p>
              {active.kind === "morph"
                ? "Select two pictures to see the morph preview."
                : "Rendering preview…"}
            </p>
          )}
          <label>
            {active.kind === "morph"
              ? "First photo"
              : active.kind === "video"
                ? "Source photo or video (optional)"
                : "Source photo (optional)"}
            <input
              type="file"
              accept={
                "image/jpeg,image/png,image/webp,image/avif,image/gif" +
                (active.kind === "video"
                  ? ",video/mp4,video/webm,video/quicktime"
                  : "")
              }
              onChange={(e) => source(e.target.files?.[0], 1)}
            />
          </label>
          {images.length > 0 && (
            <label>
              Or choose from Gallery
              <select
                value=""
                onChange={(e) =>
                  source(images.find((a) => a.id === e.target.value)?.blob, 1)
                }
              >
                <option value="">Select media</option>
                {images.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.prompt.slice(0, 50)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {first && (
            <button type="button" onClick={() => source(undefined, 1)}>
              Remove first photo
            </button>
          )}
          {active.kind === "morph" && (
            <>
              <label>
                Second photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  onChange={(e) => source(e.target.files?.[0], 2)}
                />
              </label>
              {images.length > 0 && (
                <label>
                  Or choose second from Gallery
                  <select
                    value=""
                    onChange={(e) =>
                      source(
                        images.find((a) => a.id === e.target.value)?.blob,
                        2,
                      )
                    }
                  >
                    <option value="">Select media</option>
                    {images.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.prompt.slice(0, 50)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {second && (
                <button type="button" onClick={() => source(undefined, 2)}>
                  Remove second photo
                </button>
              )}
              <label>
                Morph preview position · {Math.round(settings.amount * 100)}%
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={settings.amount}
                  onChange={(e) => set("amount", Number(e.target.value))}
                />
              </label>
              <p>
                Geometric transition between two pictures, not face replacement.
              </p>
            </>
          )}
          <label>
            Caption / design text
            <input
              value={settings.caption}
              maxLength={80}
              onChange={(e) => {
                set("caption", e.target.value);
                accept(false);
              }}
              placeholder="Optional title"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label>
              Frame
              <select
                aria-label="Frame ratio"
                value={settings.ratio}
                onChange={(e) =>
                  set("ratio", e.target.value as EditSettings["ratio"])
                }
              >
                {["1:1", "9:16", "16:9", "4:5"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Size
              <select
                aria-label="Output width"
                value={settings.width}
                onChange={(e) => set("width", Number(e.target.value))}
              >
                {[432, 720, 1080].map((n) => (
                  <option key={n} value={n}>
                    {n} px
                  </option>
                ))}
              </select>
            </label>
          </div>
          {active.kind !== "image" && (
            <label>
              Clip length
              <select
                value={settings.seconds}
                onChange={(e) => set("seconds", Number(e.target.value))}
              >
                {[2, 4, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} seconds
                  </option>
                ))}
              </select>
            </label>
          )}
          {first && (
            <details open={active.id === "clean"}>
              <summary>Photo editor</summary>
              {(["brightness", "contrast", "saturation"] as const).map(
                (key) => (
                  <label key={key}>
                    {key[0].toUpperCase() + key.slice(1)} · {settings[key]}%
                    <input
                      type="range"
                      min="30"
                      max="170"
                      value={settings[key]}
                      onChange={(e) => set(key, Number(e.target.value))}
                    />
                  </label>
                ),
              )}
              <div className="row">
                <button
                  type="button"
                  onClick={() =>
                    set("rotation", (settings.rotation + 90) % 360)
                  }
                >
                  Rotate 90°
                </button>
                <button
                  type="button"
                  aria-pressed={settings.flip}
                  onClick={() => set("flip", !settings.flip)}
                >
                  Flip
                </button>
              </div>
            </details>
          )}
          <div className="row">
            <button
              type="button"
              onClick={() => set("seed", settings.seed + 1)}
            >
              New variation
            </button>
            <button type="button" onClick={() => update(defaults)}>
              Reset settings
            </button>
          </div>
          {(first || (active.kind === "morph" && second)) && (
            <label>
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => accept(e.target.checked)}
              />{" "}
              I have consent for all people shown and they are clearly adults.
            </label>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              (active.kind === "morph" && (!first || !second)) ||
              ((!!first || (active.kind === "morph" && !!second)) && !accepted)
            }
          >
            {busy
              ? active.kind === "image"
                ? "Rendering…"
                : `Recording… ${progress}%`
              : `Save ${active.kind === "image" ? "PNG picture" : "silent video"} to Gallery`}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              generate(
                [settings.caption, active.name, "professional visual artwork"]
                  .filter(Boolean)
                  .join(", "),
              )
            }
          >
            Use style in AI Generate
          </button>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
