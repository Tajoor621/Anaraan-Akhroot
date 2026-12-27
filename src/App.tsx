import { pollinationsProvider } from "./lib/providers/pollinations";
import Remix from "./Remix";
import { useEffect, useState } from "react";
import AgeGate, { wipe } from "./AgeGate";
import ProviderSetup from "./ProviderSetup";
import { useSettings } from "./stores/settings";
import { useLibrary } from "./stores/library";
import { useCharacters } from "./stores/characters";
import Chat from "./Chat";
import Gallery, { Media } from "./Gallery";
import { generate } from "./lib/generate";
import { getProvider } from "./lib/providers/registry";

export default function App() {
  const s = useSettings();
  const [failed, set] = useState(false);
  useEffect(() => {
    s.load().catch(() => set(true));
  }, [s.load]);
  return (
    <>
      <main>
        {failed ? (
          "Local storage unavailable. Enable browser storage and reload."
        ) : !s.loaded ? (
          "Opening…"
        ) : !s.adultAttested || !s.sessionKey ? (
          <AgeGate />
        ) : (
          <Studio />
        )}
        <footer>
          Report or request takedown ·{" "}
          <a href="mailto:reports@example.invalid">reports@example.invalid</a>{" "}
          (placeholder)
        </footer>
      </main>
    </>
  );
}

function Studio() {
  const s = useSettings(),
    { providers, refresh } = useLibrary();
  const [local, showLocal] = useState(false);
  const [tab, open] = useState("Generate"),
    [video, mode] = useState(false),
    [source, set] = useState<Blob>(),
    [prompt, write] = useState(""),
    [id, choose] = useState(""),
    [consent, agree] = useState(false),
    [busy, work] = useState(false),
    [status, say] = useState("");
  function draft(text: string, motion: boolean, blob?: Blob) {
    showLocal(false);
    open("Generate");
    write(text);
    mode(motion);
    set(blob);
    agree(false);
    say("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    void refresh();
    void useCharacters.getState().load();
    if (location.search.includes("unsupported"))
      say("Share a JPEG, PNG or WebP image.");
    if (location.search.includes("shared") && "caches" in window)
      void (async () => {
        const inbox = await caches.open("spicyforge-inbox");
        const res = await inbox.match("./incoming");
        if (res) {
          draft("", true, await res.blob());
          await inbox.delete("./incoming");
        }
        history.replaceState(null, "", location.pathname);
      })();
  }, [refresh]);
  const saved = providers.filter((p) =>
    getProvider(p.id)?.capabilities.includes(video ? "i2v" : "t2i"),
  );
  const options = video ? saved : [...saved, pollinationsProvider];
  const provider = options.find((p) => p.id === id) ?? options[0];
  return (
    <>
      <header>
        <h2>
          <span className="gold">Spicy</span>Forge
        </h2>
        <small>SPICY {s.spicyMode ? "ON" : "OFF"}</small>
      </header>
      <h1>{tab}</h1>
      {status && <p role="status">{status}</p>}
      {tab === "Generate" && (
        <section>
          <div className="row">
            <button
              aria-pressed={!local && !video}
              onClick={() => draft(prompt, false)}
            >
              Image
            </button>
            <button
              aria-pressed={!local && video}
              onClick={() => draft(prompt, true)}
            >
              Photo → Video
            </button>
            <button
              aria-pressed={local}
              onClick={() => {
                showLocal(true);
                say("");
              }}
            >
              Remix · $0
            </button>
          </div>
          {local ? (
            <Remix
              initial={source}
              done={() => {
                say("Saved to Gallery");
                open("Gallery");
              }}
            />
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!provider || busy) return;
                work(true);
                say("Generating… Keep this window open.");
                try {
                  await generate(
                    provider,
                    s.sessionKey!,
                    prompt.trim(),
                    s.spicyMode,
                    consent,
                    source,
                  );
                  say("Saved to Gallery");
                  open("Gallery");
                } catch (error) {
                  say(
                    error instanceof TypeError
                      ? "Connection failed. Check internet and provider browser access (CORS)."
                      : (error as Error).message,
                  );
                } finally {
                  work(false);
                  agree(false);
                }
              }}
            >
              {video && (
                <>
                  {source && <Media blob={source} />}
                  <label>
                    {source?.type.startsWith("video")
                      ? "Extend from the last frame · silent"
                      : "Source photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        set(e.target.files?.[0]);
                        agree(false);
                      }}
                    />
                  </label>
                </>
              )}
              <label>
                {video ? "Motion prompt" : "Your prompt"}
                <textarea
                  required
                  rows={5}
                  placeholder={
                    video
                      ? "Describe the movement and camera…"
                      : "Describe your subject, lighting and style…"
                  }
                  value={prompt}
                  onChange={(e) => {
                    write(e.target.value);
                    agree(false);
                  }}
                />
              </label>
              {provider ? (
                <label>
                  Provider
                  <select
                    value={provider.id}
                    onChange={(e) => {
                      choose(e.target.value);
                      agree(false);
                    }}
                  >
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <button type="button" onClick={() => open("Settings")}>
                  Add {video ? "a fal.ai or Replicate" : "a provider"} key →
                </button>
              )}
              {provider === pollinationsProvider && (
                <>
                  <p>
                    Free online generation · 768 × 768. Pollinations receives
                    your prompt in the URL and may log it. Avoid private
                    details. Safe filtering requested even in Spicy mode. Adult
                    content and availability are not guaranteed.
                  </p>
                  <label>
                    <input required type="checkbox" key="classic-terms" /> I
                    accept the{" "}
                    <a
                      href={pollinationsProvider.tosUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Pollinations terms ↗
                    </a>
                  </label>
                </>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => agree(e.target.checked)}
                />
                {video
                  ? " This is me or a consenting adult / AI-generated. "
                  : ""}
                All people are clearly adults and consent to this use. My model
                permits this request.
              </label>
              {provider !== pollinationsProvider && (
                <p>
                  {s.spicyMode ? "Spicy enabled" : "Standard mode"} · Provider
                  rules apply. Sending uses your credits.
                </p>
              )}
              <button
                className="primary"
                disabled={
                  !provider || busy || !prompt.trim() || (video && !source)
                }
              >
                {busy
                  ? "Generating…"
                  : source?.type.startsWith("video")
                    ? "Extend video"
                    : video
                      ? "Animate photo"
                      : "Generate image"}
              </button>
            </form>
          )}
        </section>
      )}
      {tab === "Chat" && <Chat route={draft} />}
      {tab === "Gallery" && (
        <Gallery
          remix={(blob) => {
            draft("", true, blob);
            showLocal(true);
          }}
          useSource={(blob) => draft("", true, blob)}
        />
      )}
      {tab === "Settings" && (
        <section>
          <label>
            <input
              type="checkbox"
              checked={s.spicyMode}
              onChange={(e) => s.setSpicyMode(e.target.checked)}
            />{" "}
            Spicy mode
          </label>
          <ProviderSetup />
          <p>
            Local WebGPU generation is coming later. Connect a provider to
            generate now.
          </p>
          <button disabled={busy} onClick={() => location.reload()}>
            Lock vault
          </button>
          <button disabled={busy} onClick={wipe}>
            Erase all data
          </button>
        </section>
      )}
      <nav>
        {["Generate", "Chat", "Gallery", "Settings"].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              open(name);
              window.scrollTo(0, 0);
            }}
          >
            {name}
          </button>
        ))}
      </nav>
    </>
  );
}
