import { useState } from "react";
import { Media } from "./Gallery";
import { effects, remix, type Effect } from "./lib/remix";
import { getDB, logAudit } from "./lib/db";
import { preflight } from "./lib/safety";
import { useLibrary } from "./stores/library";
import { useSettings } from "./stores/settings";

export default function Remix({
  initial,
  done,
}: {
  initial?: Blob;
  done: () => void;
}) {
  const spicy = useSettings((s) => s.spicyMode);
  const [photo, set] = useState(initial),
    [effect, choose] = useState<Effect>("Live photo"),
    [accepted, agree] = useState(false),
    [busy, work] = useState(false),
    [error, say] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!photo || busy) return;
        const data = new FormData(e.currentTarget),
          caption = String(data.get("caption")).trim();
        work(true);
        say("");
        try {
          const check = await preflight(caption, photo);
          if (!check.ok) throw Error(check.reason);
          if (!accepted) {
            await logAudit("Missing upload consent", caption);
            throw Error("Confirm consent to continue.");
          }
          if (!/^image\/(jpeg|png|webp)$/.test(photo.type))
            throw Error("Choose JPEG, PNG or WebP.");
          const blob = await remix(
            photo,
            effect,
            spicy,
            caption,
            Number(data.get("resolution")),
          );
          await (
            await getDB()
          ).add("assets", {
            id: crypto.randomUUID(),
            blob,
            kind: blob.type.startsWith("video") ? "video" : "image",
            mime: blob.type,
            provider: "On device",
            model: effect,
            prompt: caption || effect,
            ts: Date.now(),
            tags: [effect, spicy ? "After dark" : "Golden hour"],
            spicy,
          });
          await useLibrary.getState().refresh();
          done();
        } catch (err) {
          say((err as Error).message);
        } finally {
          work(false);
        }
      }}
    >
      <h2>{spicy ? "After dark" : "Golden hour"} · $0</h2>
      <p>
        Offline photo effects · No API key or upload. Videos run for four
        seconds. Keep the app visible.
      </p>
      <fieldset disabled={busy} className="grid gap-4 min-w-0">
        <label>
          Source photo
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              set(e.target.files?.[0]);
              agree(false);
              say("");
            }}
          />
        </label>
        {photo && <Media blob={photo} />}
        <label>
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => agree(e.target.checked)}
          />{" "}
          This is me or a consenting adult / AI-generated. All people are
          clearly adults and consent to this use.
        </label>
        <div className="grid grid-cols-2 gap-2">
          {effects.map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={effect === name}
              onClick={() => choose(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <label>
          Caption
          <input
            name="caption"
            maxLength={40}
            placeholder={spicy ? "Midnight rendezvous" : "Golden hour"}
          />
        </label>
        <label>
          Output width
          <select name="resolution">
            <option value="720">720 px</option>
            <option value="432">432 px · smaller file</option>
          </select>
        </label>
        <button disabled={!photo} className="primary">
          {busy ? "Rendering on your phone…" : "Save to Gallery"}
        </button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
