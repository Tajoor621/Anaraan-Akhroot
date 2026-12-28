import Portrait from "./Portrait";
import { portrait, type Look } from "./lib/portrait";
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
  const [hd, toggle] = useState(true),
    [look, select] = useState<Look>(spicy ? "Velvet dusk" : "Candlelight"),
    [focus, setFocus] = useState({ x: 0.5, y: 0.35, radius: 0.23 });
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
          caption = String(data.get("caption") ?? "").trim();
        work(true);
        say("");
        try {
          const check = await preflight(caption, photo);
          if (!check.ok) throw Error(check.reason);
          if (!accepted) {
            await logAudit("Missing upload consent");
            throw Error("Confirm consent to continue.");
          }
          if (
            !(hd && /^video\/(mp4|webm|quicktime)(;|$)/.test(photo.type)) &&
            !/^image\/(jpeg|png|webp)$/.test(photo.type)
          )
            throw Error("Choose JPEG, PNG, WebP or a supported HD video.");
          const blob = hd
            ? await portrait(photo, look, focus, Number(data.get("limit")))
            : await remix(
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
            model: hd ? look : effect,
            prompt: hd ? look : caption || effect,
            ts: Date.now(),
            tags: [hd ? look : effect, spicy ? "After dark" : "Golden hour"],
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
      <p>Local rendering · No key or upload. Keep the app visible.</p>
      <fieldset disabled={busy} className="grid gap-4 min-w-0">
        <label>
          {hd ? "Source photo or video" : "Source photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
            onChange={(e) => {
              const file = e.target.files?.[0];
              set(file);
              setFocus({ x: 0.5, y: 0.35, radius: 0.23 });
              if (file?.type.startsWith("video/")) toggle(true);
              agree(false);
              say("");
            }}
          />
        </label>
        {!hd && photo && <Media blob={photo} />}
        <label>
          <input
            type="checkbox"
            required
            checked={accepted}
            onChange={(e) => agree(e.target.checked)}
          />{" "}
          This is me or a consenting adult / AI-generated. All people are
          clearly adults and consent to this use.
        </label>
        <button type="button" aria-pressed={hd} onClick={() => toggle(true)}>
          HD portrait · Protect face
        </button>
        {hd && (
          <Portrait
            file={photo}
            look={look}
            select={select}
            focus={focus}
            setFocus={setFocus}
            spicy={spicy}
          />
        )}
        {!photo?.type.startsWith("video/") && (
          <>
            <p>Creative effects · stylized crops and four-second clips</p>
            <div className="grid grid-cols-2 gap-2">
              {effects.map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={!hd && effect === name}
                  onClick={() => {
                    toggle(false);
                    choose(name);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
        {!hd && (
          <>
            {" "}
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
          </>
        )}{" "}
        <button disabled={!photo || !accepted} className="primary">
          {busy ? "Rendering on your phone…" : "Save to Gallery"}
        </button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
