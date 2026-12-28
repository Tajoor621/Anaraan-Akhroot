import { useState, useEffect } from "react";
import { getDB, type Asset } from "./lib/db";
import { useLibrary } from "./stores/library";
import { dataURL } from "./lib/providers/remote";
export function Media({ blob }: { blob: Blob }) {
  const [url, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url ? (
    blob.type.startsWith("video") ? (
      <video controls playsInline src={url} />
    ) : (
      <img src={url} alt="Studio preview" />
    )
  ) : null;
}
export default function Gallery({
  useSource,
  remix,
}: {
  remix: (blob: Blob) => void;
  useSource: (blob: Blob) => void;
}) {
  const { assets, refresh } = useLibrary();
  const [q, search] = useState(""),
    [filter, set] = useState("All"),
    [selected, pick] = useState<string[]>([]);
  const [project, selectProject] = useState("");
  const projects = Array.from(
    new Set(assets.map((a) => a.project).filter(Boolean)),
  );
  const visible = assets.filter(
    (a) =>
      (!project || a.project === project) &&
      (filter === "All" ||
        filter === a.kind ||
        (filter === "Favorites" && a.favorite)) &&
      [a.prompt, a.project, a.provider, ...a.tags]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  async function update(a: Asset) {
    await (await getDB()).put("assets", a);
    await refresh();
  }
  return (
    <section>
      <select
        aria-label="Filter projects"
        value={project}
        onChange={(e) => selectProject(e.target.value)}
      >
        <option value="">All projects</option>
        {projects.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <input
        type="search"
        placeholder="Search prompts, tags or providers"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div className="row">
        {["All", "image", "video", "Favorites"].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => set(f)}>
            {f}
          </button>
        ))}
      </div>
      <div className="row">
        <button
          disabled={!visible.length}
          onClick={async () => {
            const list = await Promise.all(
              visible.map(async (a) => ({ ...a, blob: await dataURL(a.blob) })),
            );
            const link = document.createElement("a");
            link.download = "SpicyForge.json";
            link.href = URL.createObjectURL(
              new Blob([JSON.stringify(list)], { type: "application/json" }),
            );
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
          }}
        >
          Export {visible.length} JSON
        </button>
        <button
          disabled={!selected.length}
          onClick={async () => {
            if (
              !confirm(
                "Delete " +
                  selected.length +
                  " selected items across all filters?",
              )
            )
              return;
            const tx = (await getDB()).transaction("assets", "readwrite");
            selected.forEach((id) => tx.store.delete(id));
            await tx.done;
            pick([]);
            await refresh();
          }}
        >
          Delete {selected.length}
        </button>
      </div>
      {!visible.length && <p>No creations here yet.</p>}
      {visible.map((a) => (
        <article key={a.id}>
          <Media blob={a.blob} />
          <p>{a.prompt}</p>
          <div className="row">
            <button onClick={() => remix(a.blob)}>Remix · $0</button>

            <button
              onClick={async () => {
                const type = a.mime.split(";")[0];
                const file = new File(
                  [a.blob],
                  "SpicyForge-" + a.ts + "." + type.split("/")[1],
                  { type },
                );
                try {
                  if (
                    !navigator.share ||
                    (navigator.canShare &&
                      !navigator.canShare({ files: [file] }))
                  )
                    throw Error();
                  await navigator.share({ files: [file] });
                } catch (err) {
                  if ((err as Error).name !== "AbortError")
                    alert(
                      "Download this file and share it from Files or Photos. For native sharing, try opening SpicyForge in Safari or Chrome.",
                    );
                }
              }}
            >
              Share
            </button>
            <button
              onClick={() => {
                const link = document.createElement("a");
                link.href = URL.createObjectURL(a.blob);
                link.download =
                  "SpicyForge-" +
                  a.ts +
                  "." +
                  a.mime.split("/")[1].split(";")[0];
                document.body.append(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(link.href), 30000);
              }}
            >
              Download
            </button>
          </div>
          <input
            aria-label="Project"
            placeholder="Assign project name"
            maxLength={60}
            defaultValue={a.project}
            onBlur={async (e) => {
              const name = e.currentTarget.value.trim();
              if (name !== (a.project ?? "")) {
                await update({ ...a, project: name });
                if (project) selectProject("");
              }
            }}
          />
          <input
            aria-label="Tags"
            placeholder="Tags, comma separated"
            defaultValue={a.tags.join(", ")}
            onBlur={(e) =>
              update({
                ...a,
                tags: e.target.value
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
              })
            }
          />
          <div className="row">
            <label>
              <input
                type="checkbox"
                checked={selected.includes(a.id)}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...selected, a.id]
                      : selected.filter((id) => id !== a.id),
                  )
                }
              />{" "}
              Select
            </label>
            <button
              aria-label="Favorite"
              aria-pressed={!!a.favorite}
              onClick={() => update({ ...a, favorite: !a.favorite })}
            >
              {a.favorite ? "★" : "☆"}
            </button>
            <button onClick={() => useSource(a.blob)}>
              {a.kind === "video" ? "Extend" : "Animate"}
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
