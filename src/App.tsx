import PromptHelper from "./PromptHelper";
import { freeText } from "./lib/freeText";
import ClipControls from "./ClipControls";
import { defaultClip } from "./lib/remix";
import EngineCheck from "./EngineCheck";
import { wan } from "./lib/providers/wan";
import WorkflowPicker from "./WorkflowPicker";
import QueueStatus from "./QueueStatus";
import TemplateStudio from "./TemplateStudio";
import { comfy } from "./lib/providers/comfy";
import Capacity from "./Capacity";
import { managed, routes } from "./lib/studio";
import Enhance from "./Enhance";
import Storage from "./Storage";
import { strictFree, CHAT_ENABLED, CONTACT_EMAIL, REPOSITORY } from "./config";
import { catalog, styles } from "./lib/catalog";
import { freeProvider } from "./lib/policy";
import { backup, saveSettings } from "./lib/db";
import { getDB, type Job } from "./lib/db";
import FileStudio from "./FileStudio";
import { guest } from "./lib/providers/horde";

import { finishConnection } from "./lib/connect";
import { pollinationsProvider } from "./lib/providers/pollinations";
import Remix from "./Remix";
import { useEffect, useEffectEvent, useState, useRef } from "react";
import AgeGate, { wipe } from "./AgeGate";
import ProviderSetup from "./ProviderSetup";
import { useSettings } from "./stores/settings";
import { useLibrary } from "./stores/library";
import { useCharacters } from "./stores/characters";
import Chat from "./Chat";
import Gallery, { Media } from "./Gallery";
import { generate, localMotion } from "./lib/generate";
import { getProvider } from "./lib/providers/registry";

function Contact() {
  return CONTACT_EMAIL ? (
    <a href={"mailto:" + CONTACT_EMAIL}>
      Reports & takedowns · {CONTACT_EMAIL}
    </a>
  ) : (
    <a href={`https://github.com/${REPOSITORY}/issues`} rel="noreferrer">
      Report an issue · Do not post private media
    </a>
  );
}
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
        ) : !s.adultVerified || !s.sessionKey ? (
          <AgeGate />
        ) : (
          <Studio />
        )}
        <footer>
          <Contact />
        </footer>
      </main>
    </>
  );
}

function Studio() {
  const s = useSettings(),
    { providers, jobs, refresh } = useLibrary();
  const [input, enhance] = useState<Blob>();
  const [charId, character] = useState(""),
    [negative, exclude] = useState(""),
    [seed, fix] = useState(""),
    [style, apply] = useState(""),
    [model, pickModel] = useState(""),
    [resolution, resize] = useState(0),
    [batch, count] = useState(1);
  const chars = useCharacters();
  const selected = chars.list.find((c) => c.id === charId);
  const assets = useLibrary((s) => s.assets);
  const allowed = (id: string) =>
    managed
      ? routes.some((r) => r.id === id)
      : s.zeroCost === false || freeProvider(id);
  const [output, outputMode] = useState<"image" | "clip" | "ai-video">("image");
  const [animation, setAnimation] = useState(defaultClip);
  const [seconds, setSeconds] = useState(2);
  const [strength, setStrength] = useState(0.5);
  const [photo, photoMode] = useState(false);
  const [adultQueue, adultMode] = useState(false);
  const [filePrompt, editFile] = useState("");
  const [morph, setMorph] = useState("");
  const [setup, setupMode] = useState(strictFree ? "horde" : "venice");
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
  const [tab, open] = useState(
      location.search.includes("templates")
        ? "Templates"
        : location.search.includes("gallery")
          ? "Gallery"
          : "Generate",
    ),
    [video, mode] = useState(false),
    [sourceId, setSourceId] = useState<string>(),
    [prompt, write] = useState(""),
    [caption, setCaption] = useState(""),
    [id, choose] = useState(""),
    [consent, agree] = useState(false),
    [busy, work] = useState(false),
    [status, say] = useState("");
  const policyNotice = status.includes("blocked by the local safety policy");
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (policyNotice) notice.current?.scrollIntoView({ block: "center" });
  }, [policyNotice, status]);
  const source = assets.find((a) => a.id === sourceId)?.blob;
  function draft(text: string, motion: boolean, blob?: Blob) {
    attach(undefined);
    photoMode(false);
    adultMode(false);
    showLocal(false);
    open("Generate");
    write(text);
    setMorph("");
    setCaption("");
    mode(motion);
    outputMode("image");
    setSourceId(blob && assets.find((a) => a.blob === blob)?.id);
    agree(false);
    say("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    void refresh();
    if (!managed && !strictFree)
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
        const inbox = await caches.open("anaaar-akhroot-inbox");
        const res = await inbox.match("./incoming");
        if (res) {
          enhance(await res.blob());
          open("Enhance");
          await inbox.delete("./incoming");
        }
        history.replaceState(null, "", location.pathname);
      })();
  }, [refresh, s.sessionKey]);
  const helper = providers.find((p) => p.id === freeText.id);
  const saved = providers.filter(
    (p) =>
      allowed(p.id) &&
      getProvider(p.id)?.capabilities.includes(
        video ? "i2v" : output === "ai-video" ? "t2v" : "t2i",
      ),
  );
  const photoOptions = managed
    ? []
    : [...saved.filter((p) => p.id === "horde"), comfy];
  const options = photo
    ? photoOptions
    : video
      ? [...saved, localMotion, ...(managed ? [] : [wan])]
      : output === "ai-video"
        ? managed
          ? []
          : [...saved, wan]
        : managed
          ? routes.filter((r) => !s.spicyMode || r.adultAllowed)
          : [...saved, guest, pollinationsProvider, comfy];
  const provider =
    options.find((p) => p.id === id) ??
    options.find((p) => p.id === "pollinations") ??
    options[0];
  const gpuVideo = provider?.id === wan.id;
  const offline = provider === localMotion;
  const models = catalog(
    provider?.id ?? "",
    video || output === "ai-video",
    s.spicyMode,
  );
  const spec = models.find((m) => m.model === model) ?? models[0];
  const size = spec.sizes.includes(resolution) ? resolution : spec.sizes[0];
  const reference = assets.find(
    (a) => a.synthetic && a.kind === "image" && a.id === selected?.avatarBlobId,
  );
  const canRestyle = assets.some((a) => a.synthetic && a.kind === "image");
  const hordeAdultAvailable =
    s.spicyMode &&
    !photo &&
    !video &&
    !reference &&
    !morph &&
    provider?.id.startsWith("horde");
  const [autoJob, autoSave] = useState("");
  const checkSaved = useEffectEvent(() => {
    if (!navigator.onLine || document.hidden || busy || tab !== "Generate")
      return;
    const job = jobs.find(
      (j) =>
        j.id === autoJob &&
        !!j.pending &&
        j.state !== "failed" &&
        freeProvider(j.providerId) &&
        allowed(j.providerId),
    );
    if (!job) return autoSave("");
    void collectJob(job);
  });
  useEffect(() => {
    if (!autoJob || busy || tab !== "Generate") return;
    const timer = window.setInterval(() => checkSaved(), 15000);
    const resume = () => {
      if (!document.hidden) checkSaved();
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [autoJob, busy, tab]);
  async function collectJob(j: Job, watch = false) {
    const account =
      [...routes, comfy, wan].find((r) => r.id === j.providerId) ??
      (j.providerId === guest.id
        ? guest
        : providers.find((p) => p.id === j.providerId));
    if (!account || !j.pending) {
      autoSave("");
      return say("Reconnect the provider key in Settings.");
    }
    work(true);
    say(watch ? "Watching queue for up to two minutes…" : "Checking queue…");
    try {
      const data = j.pending;
      const resumed = await generate(
        account,
        s.sessionKey!,
        data.prompt,
        data.spicy,
        true,
        data.sourceId,
        data.output ?? (data.clip ? "clip" : "image"),
        say,
        j,
        undefined,
        watch,
      );
      if (resumed === "queued")
        return say("Still queued. Your job is saved; check again later.");
      autoSave("");
      say("Saved to Gallery");
      open("Gallery");
    } catch (err) {
      autoSave("");
      say((err as Error).message);
    } finally {
      work(false);
    }
  }
  return (
    <>
      <header>
        <h2 className="brand-title">
          <img src={import.meta.env.BASE_URL + "icons/icon-192.png"} alt="" />
          <span>
            <span className="gold">Anaraan</span> Akhroot <em>Studio</em>
          </span>
        </h2>
        <small>SPICY {s.spicyMode ? "ON" : "OFF"}</small>
      </header>
      {tab !== "Generate" ? (
        <h1>{tab}</h1>
      ) : (
        <div className="studio-heading">
          <h1>Create</h1>
          <span>
            {managed || s.zeroCost !== false ? "$0 mode" : "BYOK enabled"}
          </span>
        </div>
      )}
      {status && (
        <p ref={notice} role={policyNotice ? "alert" : "status"}>
          {status}
        </p>
      )}
      {tab === "Generate" && (
        <section
          onChange={() => {
            if (policyNotice) say("");
          }}
        >
          <WorkflowPicker
            busy={busy}
            active={
              local || output !== "image"
                ? undefined
                : video
                  ? "video"
                  : photo
                    ? "photo"
                    : "text"
            }
            onPick={(task) => {
              if (task === "enhance") {
                enhance(file);
                open("Enhance");
                say("");
                window.scrollTo(0, 0);
                return;
              }
              draft(prompt, task === "video");
              if (task === "photo") {
                photoMode(true);
                choose(photoOptions[0]?.id ?? "");
              }
              if (task === "text" && photo) choose("");
              if (task === "video") choose(localMotion.id);
            }}
          />
          <div className="tool-links">
            <button
              disabled={busy}
              aria-pressed={output !== "image" && !local}
              onClick={() => {
                draft(prompt, false);
                outputMode("clip");
              }}
            >
              Text → Video
            </button>
            <button
              disabled={busy}
              aria-pressed={local}
              onClick={() => {
                draft(prompt, false);
                showLocal(true);
              }}
            >
              Remix · $0
            </button>
            {!photo && !video && (
              <button disabled={busy} onClick={() => picker.current?.click()}>
                + Add file
              </button>
            )}
          </div>
          <Capacity />
          {jobs
            .filter((j) => j.pending && allowed(j.providerId))
            .map((j) => (
              <article key={j.id}>
                <strong>
                  {j.state} · {j.providerId} · {j.pending!.prompt.slice(0, 60)}
                </strong>
                <p>{j.error ?? "Request sent."} Queue saved on this device.</p>
                {freeProvider(j.providerId) && j.state !== "failed" && (
                  <button
                    disabled={busy}
                    aria-pressed={autoJob === j.id}
                    onClick={() => autoSave(autoJob === j.id ? "" : j.id)}
                  >
                    {autoJob === j.id
                      ? "Stop auto-save"
                      : "Auto-save when ready"}
                  </button>
                )}
                {autoJob === j.id && (
                  <p>
                    Checking every 15 seconds while Generate is open. Keep this
                    tab visible.
                  </p>
                )}
                <button disabled={busy} onClick={() => void collectJob(j)}>
                  Check & save result
                </button>
                <button
                  disabled={busy}
                  onClick={() => void collectJob(j, true)}
                >
                  Watch queue · 2 minutes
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
              editFile("");
              if (!video) photoMode(true);
              showLocal(false);
              outputMode("image");
              say("");
              agree(false);
            }}
          />
          {(photo || video) && (
            <button
              className="file-button"
              disabled={busy}
              onClick={() => picker.current?.click()}
            >
              {file
                ? "Change file"
                : video
                  ? "+ Add file · Animate on device"
                  : photo
                    ? "+ Add file · Edit on device"
                    : "+ Add file · Picture or video"}
            </button>
          )}
          {file ? (
            <FileStudio
              key={revision}
              file={file}
              initialTarget={
                video
                  ? "video"
                  : photo && !file.type.startsWith("video/")
                    ? "image"
                    : undefined
              }
              prompt={filePrompt}
              write={editFile}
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
              {photo && (
                <article className="photo-help">
                  <h2>Restyle a photo</h2>
                  <p>
                    Add a file for private lighting and color edits.{" "}
                    {managed
                      ? "Use Templates for local morphing."
                      : canRestyle
                        ? "For AI edits, choose a synthetic Gallery image below. ComfyUI needs a local installation."
                        : "Generate a synthetic image first to enable AI restyling."}
                  </p>
                  {!managed && !canRestyle && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        draft(prompt, false);
                        choose("");
                      }}
                    >
                      Create a source photo
                    </button>
                  )}
                  {!managed && !saved.some((p) => p.id === "horde") && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        setupMode("horde");
                        open("Settings");
                        window.scrollTo(0, 0);
                      }}
                    >
                      Connect free AI Horde key
                    </button>
                  )}
                </article>
              )}
              {photo && (managed || !canRestyle) ? null : local ? (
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
                    if (!provider || busy || (photo && !morph && !reference))
                      return;
                    work(true);
                    say("Generating… Keep this window open.");
                    try {
                      const base = seed
                        ? Number(seed)
                        : crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
                      const description = offline
                        ? caption.trim()
                        : [selected?.systemPrompt, prompt.trim(), style]
                            .filter(Boolean)
                            .join(", ");
                      let pending = 0;
                      for (let i = 0; i < (offline ? 1 : batch); i++) {
                        say(
                          offline
                            ? "Recording on device…"
                            : "Running variant " + (i + 1) + " / " + batch,
                        );
                        const state = await generate(
                          provider,
                          s.sessionKey!,
                          description,
                          s.spicyMode,
                          consent,
                          sourceId ??
                            (["horde", "comfy"].includes(provider.id) &&
                            output === "image"
                              ? morph || reference?.id
                              : undefined),
                          output,
                          say,
                          undefined,
                          {
                            animation,
                            character: selected?.systemPrompt,
                            text: prompt.trim(),
                            adultQueue: !!hordeAdultAvailable && adultQueue,
                            durationSec: gpuVideo ? seconds : undefined,
                            strength,
                            model: spec.model,
                            seed: (base + i) % 2147483648,
                            size,
                            negative: spec.negative ? negative : "",
                            style,
                          },
                          provider.id === guest.id && batch > 1,
                        );
                        if (state === "queued") {
                          pending++;
                          if (provider.id === guest.id && i + 1 < batch) {
                            say(
                              "Guest slot busy. Variant " +
                                (i + 1) +
                                " is saved in the queue. Remaining variants were not submitted.",
                            );
                            return;
                          }
                        }
                      }
                      if (selected && !offline)
                        await chars.update(selected.id, {
                          seed: base,
                          history: Array.from(
                            new Set([prompt, ...(selected.history ?? [])]),
                          ).slice(0, 30),
                        });
                      if (pending) {
                        say(
                          (provider.id.startsWith("comfy")
                            ? "Queued in ComfyUI · "
                            : "Queued in AI Horde · ") +
                            pending +
                            " pending. Check progress in Generate.",
                        );
                        return;
                      }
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
                          disabled={managed}
                          aria-pressed={output === "ai-video"}
                          onClick={() => {
                            outputMode("ai-video");
                            choose(
                              s.zeroCost === false &&
                                saved.some((p) => p.id === "pollinations")
                                ? "pollinations"
                                : wan.id,
                            );
                            agree(false);
                          }}
                        >
                          {s.zeroCost === false
                            ? "AI video · Paid"
                            : "AI video · GPU"}
                        </button>
                      </div>
                      {output === "clip" ? (
                        <p>
                          Generate one image, then animate it locally with a
                          camera effect. AI Horde guest needs no personal key.
                          Both files save to Gallery.
                        </p>
                      ) : (
                        <p>
                          {gpuVideo
                            ? "Generate silent video directly from text using your own ComfyUI installation."
                            : "Wan 2.2 Fast · 5 seconds · 480p · Silent. Requires a funded Pollinations key."}
                        </p>
                      )}
                    </>
                  )}
                  {video && (
                    <>
                      {source && <Media blob={source} />}
                      <label>
                        Generated reference
                        <select
                          value={sourceId ?? ""}
                          onChange={(e) => {
                            setSourceId(e.target.value || undefined);
                            agree(false);
                          }}
                        >
                          <option value="">
                            Choose a synthetic Gallery asset
                          </option>
                          {assets
                            .filter((a) => a.synthetic)
                            .map((a) => (
                              <option value={a.id} key={a.id}>
                                {a.kind} · {a.prompt.slice(0, 42)}
                              </option>
                            ))}
                        </select>
                      </label>
                      <p>
                        Only in-app synthetic sources. Use Add File for
                        non-sexual local edits.{" "}
                        {offline
                          ? "Record silent motion on device or extend a clip from its last frame. This effect uses no AI or credits."
                          : ""}
                      </p>
                    </>
                  )}
                  {(offline || output === "clip") && (
                    <ClipControls
                      value={animation}
                      change={(next) => {
                        setAnimation(next);
                        agree(false);
                      }}
                    />
                  )}
                  {!offline && chars.list.length > 0 && (
                    <>
                      {" "}
                      <label>
                        Character
                        <select
                          value={charId}
                          onChange={(e) => {
                            const c = chars.list.find(
                              (a) => a.id === e.target.value,
                            );
                            setMorph("");
                            adultMode(false);
                            character(e.target.value);
                            fix(String(c?.seed ?? ""));
                            apply(c?.stylePreset ?? "");
                            agree(false);
                          }}
                        >
                          <option value="">No character</option>
                          {chars.list.map((c) => (
                            <option value={c.id} key={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      {selected && (
                        <>
                          <select
                            aria-label="Prompt history"
                            value=""
                            onChange={(e) => {
                              write(e.target.value);
                              agree(false);
                            }}
                          >
                            <option value="">Prompt history</option>
                            {selected.history?.map((h) => (
                              <option key={h}>{h}</option>
                            ))}
                          </select>
                          <p>Included description · {selected.systemPrompt}</p>
                          {reference &&
                            provider?.id === "horde" &&
                            output === "image" && (
                              <p>
                                Includes the character’s synthetic image as a
                                reference.
                              </p>
                            )}
                        </>
                      )}
                    </>
                  )}
                  <label>
                    {offline
                      ? "Caption (optional)"
                      : video
                        ? "Motion prompt"
                        : "Your prompt"}
                    <textarea
                      required={!offline}
                      rows={3}
                      placeholder={
                        offline
                          ? "Text to display on the clip"
                          : video
                            ? "Describe the movement and camera…"
                            : "Describe your subject, lighting and style…"
                      }
                      value={offline ? caption : prompt}
                      maxLength={offline ? 72 : undefined}
                      onChange={(e) => {
                        if (offline) setCaption(e.target.value);
                        else write(e.target.value);
                        agree(false);
                      }}
                    />
                  </label>
                  {!managed && !offline && helper && (
                    <PromptHelper
                      account={helper}
                      prompt={prompt}
                      apply={(text) => {
                        write(text);
                        agree(false);
                      }}
                    />
                  )}
                  {provider ? (
                    <label>
                      Provider
                      <select
                        aria-label="Provider"
                        value={provider.id}
                        onChange={(e) => {
                          adultMode(false);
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
                    !managed &&
                    s.zeroCost === false &&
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
                          : "Z-Image Turbo · Uses available credits, including paid balance if enabled."}{" "}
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
                  {provider?.id.startsWith("studio-") && (
                    <label key={provider.id}>
                      <input required type="checkbox" /> I accept{" "}
                      <a href="https://aihorde.net/terms">AI Horde terms</a> and{" "}
                      <a href="https://www.cloudflare.com/terms/">
                        Cloudflare terms
                      </a>
                      . Volunteer workers can see prompts. Anonymous results may
                      be shared publicly. Use fictional subjects only.
                    </label>
                  )}
                  {provider?.id.startsWith("horde") && (
                    <>
                      <p>
                        {size} × {size} · Volunteer processing can take over an
                        hour. Leave private details out of prompts.{" "}
                        {provider.id === "horde-guest"
                          ? "Guest images can be shared for dataset use."
                          : ""}
                      </p>
                      {hordeAdultAvailable && (
                        <label>
                          Queue
                          <select
                            aria-label="Queue"
                            value={adultQueue ? "adult" : "standard"}
                            onChange={(e) => {
                              adultMode(e.target.value === "adult");
                              agree(false);
                            }}
                          >
                            <option value="standard">
                              Standard · filtered
                            </option>
                            <option value="adult">
                              Fictional adults · text only
                            </option>
                          </select>
                        </label>
                      )}
                      {hordeAdultAvailable && !adultQueue && (
                        <p>
                          Spicy mode is on. This queue still uses standard
                          filtering. Choose Fictional adults for eligible
                          text-only requests.
                        </p>
                      )}
                      <QueueStatus
                        models={models.map((m) => m.model)}
                        select={(name) => {
                          pickModel(name);
                          agree(false);
                        }}
                      />
                      <label key={provider.id + String(adultQueue)}>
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
                  {gpuVideo && (
                    <label>
                      Clip length
                      <select
                        value={seconds}
                        onChange={(e) => {
                          setSeconds(Number(e.target.value));
                          agree(false);
                        }}
                      >
                        <option value="2">2 seconds · 49 frames</option>
                        <option value="5">5 seconds · 121 frames</option>
                      </select>
                    </label>
                  )}
                  {(gpuVideo || provider?.id === "comfy") && (
                    <EngineCheck key={provider?.id} motion={gpuVideo} />
                  )}
                  {(gpuVideo || provider?.id === "comfy") && (
                    <label>
                      <input type="checkbox" required /> Use{" "}
                      <a href={gpuVideo ? wan.tosUrl : comfy.tosUrl}>
                        {gpuVideo ? "Wan 2.2" : "ComfyUI"}
                      </a>{" "}
                      on my own hardware. I accept the model terms.
                    </label>
                  )}
                  {provider &&
                    ["horde", "comfy"].includes(provider.id) &&
                    output === "image" && (
                      <>
                        <label>
                          Synthetic reference
                          <select
                            value={morph}
                            onChange={(e) => {
                              adultMode(false);
                              setMorph(e.target.value);
                              agree(false);
                            }}
                          >
                            <option value="">Use character default</option>
                            {assets
                              .filter((a) => a.synthetic && a.kind === "image")
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.prompt.slice(0, 40)}
                                </option>
                              ))}
                          </select>
                        </label>
                        {(morph || reference) && (
                          <label>
                            Change strength · {strength}
                            <input
                              type="range"
                              min="0.1"
                              max="0.95"
                              step="0.05"
                              value={strength}
                              onChange={(e) =>
                                setStrength(Number(e.target.value))
                              }
                            />
                          </label>
                        )}
                      </>
                    )}
                  {provider && !offline && (
                    <>
                      <label>
                        Model
                        <select
                          value={spec.model}
                          onChange={(e) => {
                            pickModel(e.target.value);
                            agree(false);
                          }}
                        >
                          {models.map((m) => (
                            <option key={m.model}>{m.model}</option>
                          ))}
                        </select>
                      </label>
                      <p>
                        {hordeAdultAvailable && adultQueue
                          ? "Fictional adults · provider rules apply"
                          : spec.safe}{" "}
                        · {spec.cost} per request × {batch}
                      </p>
                      <details>
                        <summary>Style, seed & variants</summary>
                        <label>
                          Style
                          <select
                            value={style}
                            onChange={(e) => {
                              apply(e.target.value);
                              agree(false);
                            }}
                          >
                            {styles.map((x) => (
                              <option key={x} value={x}>
                                {x || "Original"}
                              </option>
                            ))}
                          </select>
                        </label>
                        <p>
                          Use (sunlight:1.2) for weighting on compatible models.
                          Other models may treat it as text.
                        </p>
                        {spec.negative && (
                          <label>
                            Negative prompt
                            <input
                              value={negative}
                              placeholder="blur, low detail"
                              aria-describedby="exclusion-help"
                              onChange={(e) => {
                                exclude(e.target.value);
                                agree(false);
                              }}
                            />
                          </label>
                        )}
                        {spec.negative && (
                          <p id="exclusion-help">
                            List unwanted features as comma-separated labels.
                            Exclusions are checked separately from the scene.
                          </p>
                        )}
                        {spec.seed && (
                          <label>
                            Seed
                            <input
                              type="number"
                              min={0}
                              max={2147483647}
                              value={seed}
                              placeholder="Random"
                              onChange={(e) => fix(e.target.value)}
                            />
                          </label>
                        )}
                        {!!spec.sizes.length && (
                          <label>
                            Resolution
                            <select
                              value={size}
                              onChange={(e) => resize(Number(e.target.value))}
                            >
                              {spec.sizes.map((n) => (
                                <option key={n} value={n}>
                                  {n} × {n}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label>
                          Variants
                          <select
                            value={batch}
                            onChange={(e) => count(Number(e.target.value))}
                          >
                            {[1, 2, 3, 4].map((n) => (
                              <option key={n}>{n}</option>
                            ))}
                          </select>
                        </label>
                      </details>
                    </>
                  )}
                  {provider === pollinationsProvider && (
                    <>
                      <p>
                        Classic may require browser verification and reject
                        requests. Try AI Horde guest if unavailable.
                        Pollinations receives your prompt in the URL and may log
                        it. Avoid private details. Safe filtering requested even
                        in Spicy mode. Adult content and availability are not
                        guaranteed.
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
                      required
                      checked={consent}
                      onChange={(e) => agree(e.target.checked)}
                    />
                    All subjects are fictional or synthetic consenting adults.
                    No real person is depicted. My model permits this request.
                  </label>
                  {provider &&
                    !offline &&
                    !provider.id.startsWith("comfy") &&
                    !provider.id.startsWith("studio-") &&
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
                      !consent ||
                      !provider ||
                      busy ||
                      (!offline && !prompt.trim()) ||
                      (photo && !morph && !reference) ||
                      (video && !source)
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
                              ? gpuVideo
                                ? "Generate GPU video"
                                : "Generate paid video"
                              : photo
                                ? "Restyle photo"
                                : "Generate image"}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      )}
      {tab === "Templates" && (
        <TemplateStudio
          initial={file}
          onBusy={work}
          done={() => {
            attach(undefined);
            say("Saved to Gallery");
            open("Gallery");
            window.scrollTo(0, 0);
          }}
          generate={(text) => draft(text, false)}
        />
      )}
      {tab === "Enhance" && (
        <Enhance
          initial={input}
          done={() => {
            enhance(undefined);
            open("Gallery");
            say("Enhanced copy saved");
          }}
        />
      )}
      {CHAT_ENABLED && tab === "Chat" && (
        <Chat
          route={(text, motion) => {
            draft(text, motion && /animate this/i.test(text));
            if (motion && !/animate this/i.test(text)) outputMode("clip");
          }}
        />
      )}
      {tab === "Gallery" && (
        <Gallery
          enhance={(blob) => {
            enhance(blob);
            open("Enhance");
            window.scrollTo(0, 0);
          }}
          reuse={(a) => {
            draft(a.prompt, false);
            fix(String(a.seed ?? ""));
            pickModel(a.model);
          }}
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
              disabled={busy || strictFree}
              checked={managed || s.zeroCost !== false}
              onChange={async (e) => {
                agree(false);
                choose("");
                setupMode(e.target.checked ? "horde" : "venice");
                await saveSettings({ zeroCost: e.target.checked });
                await s.load();
                outputMode("image");
              }}
            />{" "}
            Zero-cost mode
          </label>
          <p>
            {managed
              ? "Invitation required for hosted generation. Paid APIs are locked."
              : strictFree
                ? "Locked to $0. Paid APIs and credit-based fallbacks are disabled in this build."
                : "Zero-cost mode excludes billed APIs. Local editing and animation need no key. AI video supports your own ComfyUI GPU."}
          </p>
          <details>
            <summary>Characters</summary>
            <Chat vaultOnly route={() => {}} />
          </details>
          <Storage />
          <button
            disabled={busy}
            onClick={() =>
              backup().catch(() =>
                say("Backup failed. Check available storage."),
              )
            }
          >
            Export encrypted vault
          </button>
          <Contact />
          <p>
            {"share" in navigator && /Android/.test(navigator.userAgent)
              ? "Installed browsers may accept shared files."
              : "Use Enhance → Choose file if Share Target is unavailable."}
          </p>
          <label>
            <input
              type="checkbox"
              checked={s.spicyMode}
              disabled={busy}
              onChange={(e) => {
                adultMode(false);
                agree(false);
                void s.setSpicyMode(e.target.checked);
              }}
            />{" "}
            Spicy mode
          </label>
          {!managed && (
            <>
              {" "}
              <p>
                Guest generation is ready. Add your own free AI Horde key to
                restyle synthetic photos and improve queue priority. Select
                OpenRouter for optional free text drafts.
              </p>
              <button onClick={() => setupMode("horde")}>
                Add free AI Horde key
              </button>
              <ProviderSetup
                key={setup}
                draft={JSON.stringify({ prompt, output })}
                start={setup}
                onSaved={(providerId) => {
                  if (providerId !== freeText.id) choose(providerId);
                  agree(false);
                  if (
                    setup === "pollinations" &&
                    providerId === "pollinations"
                  ) {
                    open("Generate");
                    say(
                      "Pollinations key saved. Review your prompt and confirm to generate.",
                    );
                    window.scrollTo(0, 0);
                  }
                }}
              />
            </>
          )}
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
        {[
          "Generate",
          "Templates",
          "Enhance",
          ...(CHAT_ENABLED ? ["Chat"] : []),
          "Gallery",
          "Settings",
        ].map((name) => (
          <button
            key={name}
            disabled={busy}
            aria-pressed={tab === name}
            onClick={() => {
              if (name === "Settings")
                setupMode(s.zeroCost === false ? "venice" : "horde");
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
