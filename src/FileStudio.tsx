import { useState } from "react";
import { Media } from "./Gallery";
import { getDB, logAudit } from "./lib/db";
import { preflight } from "./lib/safety";
import { generate } from "./lib/generate";
import { portrait, type Look } from "./lib/portrait";
import { remix } from "./lib/remix";
import { lastFrame } from "./lib/video";
import { useLibrary } from "./stores/library";
import { useSettings } from "./stores/settings";

function lighting(text: string, spicy: boolean): Look | undefined {
  if (/warm|candle|sunset/i.test(text)) return "Candlelight";
  if (/moon|night|cool|blue/i.test(text)) return "Moonlight";
  if (/gold|sunrise/i.test(text)) return "Soft gold";
  if (spicy && /neon|pink/i.test(text)) return "Neon lounge";
  if (/natural|original|hd/i.test(text)) return "Natural HD";
}

async function reference(photo: Blob) {
  const image = await createImageBitmap(photo);
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const side = Math.min(image.width, image.height);
    c.getContext("2d")!.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      512,
      512,
    );
    return await new Promise<Blob>((resolve, reject) =>
      c.toBlob(
        (b) =>
          b?.type === "image/webp"
            ? resolve(b)
            : reject(
                Error("This browser cannot encode WebP. Use a local edit."),
              ),
        "image/webp",
        0.92,
      ),
    );
  } finally {
    image.close();
  }
}

export default function FileStudio({
  file,
  prompt,
  write,
  done,
  close,
  busy,
  work,
  report,
}: {
  file: File;
  prompt: string;
  write: (t: string) => void;
  done: () => void;
  close: () => void;
  busy: boolean;
  work: (b: boolean) => void;
  report: (t: string) => void;
}) {
  const { providers, refresh } = useLibrary();
  const { spicyMode, sessionKey } = useSettings();
  const video = file.type.startsWith("video/");
  const [target, set] = useState(video ? "video" : "image");
  const [consent, agree] = useState(false);
  const personal = providers.find((p) => p.id === "horde");
  const look = lighting(prompt, spicyMode);
  const comic = /comic|manga/i.test(prompt);
  const effect =
    target === "image" && /floral|sticker/i.test(prompt)
      ? "Floral sticker"
      : target === "image" && /collage/i.test(prompt)
        ? "Fashion collage"
        : undefined;
  const animate = target === "video" && !video;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !prompt.trim()) return;
        work(true);
        report("Generating… Keep this screen open.");
        try {
          const check = await preflight(prompt);
          if (!check.ok) throw Error(check.reason);
          if (!consent) {
            await logAudit("Missing file consent", prompt);
            throw Error("Confirm consent before generating.");
          }
          if (target === "ai") {
            if (!personal || video)
              throw Error("Add a personal AI Horde key in Settings.");
            await generate(
              personal,
              sessionKey!,
              prompt.trim(),
              false,
              true,
              await reference(file),
              "image",
              report,
            );
          } else {
            const input =
              video && target === "image" ? await lastFrame(file) : file;
            if (!look && !effect && !animate)
              throw Error("Include a lighting keyword or choose one below.");
            const lit = look
              ? await portrait(
                  input,
                  look,
                  { x: 0.5, y: 0.35, radius: 0.22 },
                  1920,
                )
              : input;
            const blob = animate
              ? await remix(
                  lit,
                  comic ? "Comic video" : "Live photo",
                  spicyMode,
                  "",
                  720,
                )
              : effect
                ? await remix(lit, effect, spicyMode, "", 1080)
                : lit;
            await (
              await getDB()
            ).add("assets", {
              id: crypto.randomUUID(),
              ts: Date.now(),
              blob,
              mime: blob.type,
              kind: target === "image" ? "image" : "video",
              model: "Local edit",
              provider: "On device",
              prompt,
              spicy: spicyMode,
              tags: [effect ?? look ?? (comic ? "Comic video" : "Live photo")],
            });
            await refresh();
          }
          done();
        } catch (err) {
          report((err as Error).message);
        } finally {
          work(false);
        }
      }}
    >
      <fieldset disabled={busy} className="grid gap-3 min-w-0">
        <Media blob={file} />
        <button type="button" onClick={close}>
          Remove file
        </button>
        <label>
          Generate
          <select
            value={target}
            onChange={(e) => {
              set(e.target.value);
              agree(false);
            }}
          >
            <option value="image">
              {video ? "Last frame" : "Picture"} · $0 local
            </option>
            <option value="video">
              {video ? "Silent video" : "4-second animation"} · $0 local
            </option>
            {!video && <option value="ai">AI image edit · AI Horde key</option>}
          </select>
        </label>
        <label>
          Your prompt
          <textarea
            required
            rows={3}
            placeholder={
              target === "ai"
                ? "Describe how to change the picture"
                : "Try warm sunset or cool moonlight"
            }
            value={prompt}
            onChange={(e) => {
              write(e.target.value);
              agree(false);
            }}
          />
        </label>
        {target === "ai" ? (
          <>
            <p>
              AI Horde sends a square crop and prompt to volunteer workers. No
              sensitive or intimate content.{" "}
              {personal ? "" : "Add a free personal key in Settings first."}
            </p>
            <label>
              <input required type="checkbox" /> I agree to send this image to
              AI Horde.
            </label>
          </>
        ) : (
          <>
            <p>
              Offline keyword effects.{" "}
              {video && target === "video" ? "Up to 30 seconds, no audio." : ""}{" "}
              Choose a keyword to apply it.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                "Warm",
                "Moonlight",
                "Gold",
                "Natural",
                ...(spicyMode ? ["Neon"] : []),
                ...(animate
                  ? ["Comic"]
                  : target === "image"
                    ? ["Floral", "Collage"]
                    : []),
              ].map((word) => (
                <button
                  type="button"
                  key={word}
                  onClick={() => {
                    write(word);
                    agree(false);
                  }}
                >
                  {word}
                </button>
              ))}
            </div>
            <p>
              Preview settings · {look ?? ""}{" "}
              {animate
                ? comic
                  ? "Comic video"
                  : "Live photo"
                : (effect ?? (!look ? "Choose an effect" : ""))}
            </p>
          </>
        )}
        <label>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => agree(e.target.checked)}
          />{" "}
          This is me or a consenting adult / AI-generated. Everyone shown is
          clearly adult and consents to this use.
        </label>
        <button
          className="primary"
          disabled={busy || !prompt.trim() || (target === "ai" && !personal)}
        >
          {busy
            ? "Generating…"
            : target === "video"
              ? "Generate video"
              : "Generate picture"}
        </button>
      </fieldset>
    </form>
  );
}
