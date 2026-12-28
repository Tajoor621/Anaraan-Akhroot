import { useEffect, useRef, useState } from "react";
import { lights, looks, type Focus, type Look } from "./lib/portrait";
export default function Portrait({
  file,
  focus,
  setFocus,
  look,
  select,
  enhance = false,
  spicy,
}: {
  file?: Blob;
  focus: Focus;
  setFocus: (v: Focus) => void;
  look: Look;
  select: (v: Look) => void;
  enhance?: boolean;
  spicy: boolean;
}) {
  const [url, set] = useState(""),
    [ratio, aspect] = useState(1);
  const layer = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  useEffect(() => {
    if (layer.current) lights(layer.current, look, focus);
  }, [focus, look, ratio, url]);
  const video = file?.type.startsWith("video/");
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(looks) as Look[])
          .filter(
            (name) => spicy || !["Velvet dusk", "Neon lounge"].includes(name),
          )
          .map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === look}
              onClick={() => select(name)}
            >
              {name}
            </button>
          ))}
      </div>
      {file && url && (
        <div
          style={{
            position: "relative",
            width: "100%",
            maxWidth: Math.min(480, 420 * ratio),
            margin: "auto",
            aspectRatio: ratio,
            overflow: "hidden",
            borderRadius: 14,
          }}
        >
          {video ? (
            <video
              src={url}
              muted
              playsInline
              autoPlay
              loop
              onLoadedMetadata={(e) =>
                aspect(e.currentTarget.videoWidth / e.currentTarget.videoHeight)
              }
              style={{ maxHeight: "none" }}
            />
          ) : (
            <img
              src={url}
              alt="Portrait preview"
              style={{ maxHeight: "none" }}
              onLoad={(e) =>
                aspect(
                  e.currentTarget.naturalWidth / e.currentTarget.naturalHeight,
                )
              }
            />
          )}
          <canvas
            ref={layer}
            width={Math.round(800 * Math.min(1, ratio))}
            height={Math.round(800 * Math.min(1, 1 / ratio))}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
            }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setFocus({
                ...focus,
                x: (e.clientX - r.left) / r.width,
                y: (e.clientY - r.top) / r.height,
              });
            }}
          />
          <div
            style={{
              pointerEvents: "none",
              position: "absolute",
              left: focus.x * 100 + "%",
              top: focus.y * 100 + "%",
              width: focus.radius * 200 * Math.min(1, 1 / ratio) + "%",
              aspectRatio: 1,
              borderRadius: "50%",
              border: "1px dashed white",
              transform: "translate(-50%,-50%)",
            }}
          />
        </div>
      )}
      <p>
        Tap the face to keep lighting outside the circle. The circle stays fixed
        and won’t appear in the export. Natural HD applies no tint.
      </p>
      <label>
        Protected radius · {Math.round(focus.radius * 100)}%
        <input
          type="range"
          min="8"
          max="50"
          value={Math.round(focus.radius * 100)}
          onChange={(e) =>
            setFocus({ ...focus, radius: Number(e.target.value) / 100 })
          }
        />
      </label>
      {!enhance && (
        <>
          <label>
            Maximum long edge
            <select name="limit">
              <option value="1920">1920 px · Full HD</option>
              {!video && <option value="3840">3840 px · Ultra HD</option>}
              <option value="1280">1280 px · HD</option>
            </select>
          </label>
          <p>
            Original framing, no artificial enlargement.{" "}
            {video
              ? "Silent video · up to 30 seconds. Keep this tab open."
              : "Lossless PNG output."}
          </p>
        </>
      )}
    </>
  );
}
