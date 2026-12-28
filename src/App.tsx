import { getDB } from "./lib/db";
import FileStudio from "./FileStudio";
import { guest } from "./lib/providers/horde";
import { useRef } from "react";
import { finishConnection } from "./lib/connect";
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
    { providers, jobs, refresh } = useLibrary();
  const [output, outputMode] = useState<"image" | "clip" | "ai-video">("image");
  const [setup, setupMode] = useState("venice");
  function addPollinations() {
    setupMode("pollinations");
    open("Settings");
    agree(false);
    window.scrollTo(0, 0);
  }
  const [revision, bump] = useState(0);
  const [file, attach] = useState<File>();
  const picker = useRef<HTMLInputElement>(null);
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
    attach(undefined);
    showLocal(false);
    open("Generate");
    write(text);
    mode(motion);
    outputMode("image");
    set(blob);
    agree(false);
    say("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    void refresh();
    finishConnection(s.sessionKey!)
      ?.then(async (saved) => {
        await refresh();
        choose("pollinations");
        write(saved.prompt);
        outputMode(saved.output);
        say(
          "Pollinations connected. Review your prompt and allowance before generating.",
        );
      })
      .catch((err) => say(err.message));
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
    getProvider(p.id)?.capabilities.includes(
      video ? "i2v" : output === "ai-video" ? "t2v" : "t2i",
    ),
  );
  const options =
    video || output === "ai-video"
      ? saved
      : [...saved, guest, pollinationsProvider];
  const provider =
    options.find((p) => p.id === id) ??
    options.find((p) => p.id === "pollinations") ??
    options[0];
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
          {jobs
            .filter(
              (j) =>
                j.pending && ["horde", "horde-guest"].includes(j.providerId),
            )
            .map((j) => (
              <article key={j.id}>
                <strong>AI Horde · {j.pending!.prompt.slice(0, 60)}</strong>
                <p>{j.error ?? "Request sent."} Queue saved on this device.</p>
                <button
                  disabled={busy}
                  onClick={async () => {
                    const account =
                      j.providerId === guest.id
                        ? guest
                        : providers.find((p) => p.id === j.providerId);
                    if (!account)
                      return say("Reconnect your AI Horde key in Settings.");
                    work(true);
                    say("Checking AI Horde…");
                    try {
                      const data = j.pending!;
                      await generate(
                        account,
                        s.sessionKey!,
                        data.prompt,
                        data.spicy,
                        true,
                        undefined,
                        data.clip ? "clip" : "image",
                        say,
                        j,
                      );
                      say("Saved to Gallery");
                      open("Gallery");
                    } catch (err) {
                      say((err as Error).message);
                    } finally {
                      work(false);
                    }
                  }}
                >
                  Check & save result
                </button>
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (
                      confirm(
                        "Forget this request locally? The remote job may continue.",
                      )
                    ) {
                      await (await getDB()).delete("jobs", j.id);
                      await refresh();
                      say("");
                    }
                  }}
                >
                  Forget request
                </button>
              </article>
            ))}
          <input
            hidden
            ref={picker}
            type="file"
            aria-label="Add picture or video"
            accept="image/*,video/*"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.target.value = "";
              if (!selected) return;
              if (!/^(image|video)\//.test(selected.type))
                return say("Choose a picture or video.");
              bump((v) => v + 1);
              attach(selected);
              say("");
              agree(false);
            }}
          />
          <button
            className="primary"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            {file ? "Change file" : "+ Add File · Picture or video"}
          </button>
          {file ? (
            <FileStudio
              key={revision}
              file={file}
              prompt={prompt}
              write={write}
              work={work}
              busy={busy}
              report={say}
              close={() => {
                attach(undefined);
                say("");
              }}
              done={() => {
                attach(undefined);
                say("Saved to Gallery");
                open("Gallery");
                window.scrollTo(0, 0);
              }}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  aria-pressed={!local && output !== "image"}
                  onClick={() => {
                    draft(prompt, false);
                    outputMode("clip");
                  }}
                >
                  Text → Video
                </button>
                <button
                  aria-pressed={!local && !video && output === "image"}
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
                        output,
                        say,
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
                  {output !== "image" && (
                    <>
                      <div className="row">
                        <button
                          type="button"
                          aria-pressed={output === "clip"}
                          onClick={() => {
                            outputMode("clip");
                            agree(false);
                          }}
                        >
                          Animated still
                        </button>
                        <button
                          type="button"
                          aria-pressed={output === "ai-video"}
                          onClick={() => {
                            outputMode("ai-video");
                            agree(false);
                          }}
                        >
                          AI video · Paid
                        </button>
                      </div>
                      {output === "clip" ? (
                        <p>
                          Generate one image, then animate it locally with a
                          four-second zoom and lights. Choose Classic for a
                          no-key attempt. Both files save to Gallery.
                        </p>
                      ) : (
                        <p>
                          Wan 2.2 Fast · 5 seconds · 480p · Silent. Requires a
                          funded Pollinations key.
                        </p>
                      )}
                    </>
                  )}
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
                  ) : output === "ai-video" ? null : (
                    <button
                      type="button"
                      onClick={() => {
                        setupMode("fal");
                        open("Settings");
                      }}
                    >
                      Add {video ? "a fal.ai or Replicate" : "a provider"} key →
                    </button>
                  )}
                  {!video &&
                    !providers.some((p) => p.id === "pollinations") && (
                      <button type="button" onClick={addPollinations}>
                        Connect Pollinations · API key →
                      </button>
                    )}
                  {provider?.id === "pollinations" && (
                    <>
                      <p>
                        {output === "ai-video"
                          ? "Paid generation"
                          : "Z-Image Turbo · 1024 × 1024 · Uses available credits, including paid balance if enabled."}{" "}
                        Prompts appear in provider URLs. Avoid sensitive
                        details. Safe filtering requested.
                      </p>
                      {output === "ai-video" && (
                        <label>
                          <input type="checkbox" required /> I authorize using
                          paid credits for this video.
                        </label>
                      )}
                    </>
                  )}
                  {provider?.id.startsWith("horde") && (
                    <>
                      <p>
                        Free volunteer queue · 512 × 512 · Standard content
                        only. Waits may exceed an hour. Never include private
                        details.{" "}
                        {provider.id === "horde-guest"
                          ? "Guest images can be shared for dataset use."
                          : ""}
                      </p>
                      <label key={provider.id}>
                        <input type="checkbox" required /> I accept{" "}
                        <a href={guest.tosUrl} target="_blank" rel="noreferrer">
                          AI Horde terms
                        </a>{" "}
                        and volunteer processing
                        {provider.id === "horde-guest"
                          ? " including dataset sharing"
                          : ""}
                        .
                      </label>
                    </>
                  )}
                  {provider === pollinationsProvider && (
                    <>
                      <p>
                        Classic may require browser verification and reject
                        requests. Connect an account above for authenticated
                        access. Pollinations receives your prompt in the URL and
                        may log it. Avoid private details. Safe filtering
                        requested even in Spicy mode. Adult content and
                        availability are not guaranteed.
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
                    All people are clearly adults and consent to this use. My
                    model permits this request.
                  </label>
                  {provider &&
                    !provider.id.startsWith("horde") &&
                    provider.id !== "pollinations" &&
                    provider !== pollinationsProvider && (
                      <p>
                        {s.spicyMode ? "Spicy enabled" : "Standard mode"} ·
                        Provider rules apply. Sending uses your credits.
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
                          : output === "clip"
                            ? "Create animated clip"
                            : output === "ai-video"
                              ? "Generate paid video"
                              : "Generate image"}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      )}
      {tab === "Chat" && (
        <Chat
          route={(text, motion) => {
            draft(text, motion && /animate this/i.test(text));
            if (motion && !/animate this/i.test(text)) outputMode("clip");
          }}
        />
      )}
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
          <p>
            AI Horde guest access is included. Choose a personal key for photo
            edits and higher queue priority.
          </p>
          <button onClick={() => setupMode("horde")}>
            Add free AI Horde key
          </button>
          <ProviderSetup
            key={setup}
            draft={JSON.stringify({ prompt, output })}
            start={setup}
            onSaved={(providerId) => {
              choose(providerId);
              agree(false);
              if (setup === "pollinations" && providerId === "pollinations") {
                open("Generate");
                say(
                  "Pollinations key saved. Review your prompt and confirm to generate.",
                );
                window.scrollTo(0, 0);
              }
            }}
          />
          <button
            disabled={busy}
            onClick={async () => {
              if (!navigator.onLine)
                return alert("Connect to the internet to check for updates.");
              try {
                const reg = await navigator.serviceWorker?.getRegistration();
                await reg?.update();
                const worker = reg?.installing;
                if (worker)
                  worker.addEventListener("statechange", () => {
                    if (worker.state === "activated") location.reload();
                  });
                else location.reload();
              } catch {
                alert("Could not check for updates. Try again later.");
              }
            }}
          >
            Check for updates & reload
          </button>
          <p>Classic can require verification. Remix works offline.</p>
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
              if (name === "Settings") setupMode("venice");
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
