import { useState } from "react";
import { useCharacters } from "./stores/characters";
import { useLibrary } from "./stores/library";
import { getDB, type Message } from "./lib/db";
import { preflight } from "./lib/safety";

export default function Chat({
  route,
}: {
  route: (text: string, video: boolean) => void;
}) {
  const chars = useCharacters(),
    { sessions, refresh } = useLibrary();
  const [id, select] = useState("");
  const c = chars.list.find((a) => a.id === id);
  const messages = sessions.find((m) => m.characterId === id)?.messages ?? [];
  return (
    <section>
      <select
        aria-label="Character vault"
        value={id}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">+ New character</option>
        {chars.list.map((a) => (
          <option value={a.id} key={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <details key={id} open={!c}>
        <summary>{c ? "Edit character" : "Character vault"}</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const details = {
              name: String(data.get("name")).trim(),
              systemPrompt: String(data.get("bio")).trim(),
              spicy: true,
            };
            if (!details.name) return;
            if (c) await chars.update(id, details);
            else select((await chars.create(details)).id);
          }}
        >
          <input
            name="name"
            required
            placeholder="Character name"
            defaultValue={c?.name}
          />
          <textarea
            name="bio"
            required
            placeholder="Adult character description and style"
            defaultValue={c?.systemPrompt}
          />
          <button className="primary">Save character</button>
          {c && (
            <button
              type="button"
              onClick={async () => {
                if (!confirm("Delete character and conversation?")) return;
                await chars.remove(id);
                await (await getDB()).delete("sessions", id);
                await refresh();
                select("");
              }}
            >
              Delete character
            </button>
          )}
        </form>
      </details>
      {c && (
        <>
          <p>
            Local chat · Try “generate image” or “animate this” to open a draft.
            No text model connected.
          </p>
          {messages.map((m, i) => (
            <article key={i}>
              <strong>{m.role === "user" ? "You" : c.name}</strong>
              <div>{m.text}</div>
            </article>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                text = String(new FormData(form).get("message")).trim();
              if (!text) return;
              const video =
                /animate|(?:generate|make|create) (?:a )?video/i.test(text);
              const intent =
                video ||
                /generate (an? )?(image|photo)|draw|create (an? )?image/i.test(
                  text,
                );
              const draft = [
                c.name,
                c.systemPrompt,
                ...messages
                  .filter((m) => m.role === "user")
                  .slice(-3)
                  .map((m) => m.text),
                text,
              ].join("\n");
              const check = await preflight(intent ? draft : text);
              if (!check.ok) return alert(check.reason);
              const ts = Date.now(),
                reply = intent
                  ? "Draft ready. Review it before sending."
                  : messages.length
                    ? "I remember you said “" +
                      messages.filter((m) => m.role === "user").at(-1)?.text +
                      "”. What happens next?"
                    : "What scene should we create together?";
              const next: Message[] = [
                ...messages,
                { role: "user", text, ts },
                { role: "assistant", text: reply, ts },
              ];
              await (
                await getDB()
              ).put("sessions", {
                id,
                characterId: id,
                messages: next,
                updatedAt: ts,
              });
              form.reset();
              await refresh();
              if (intent) route(draft, video);
            }}
          >
            <textarea
              required
              name="message"
              placeholder={"Message " + c.name}
            />
            <button className="primary">Send</button>
          </form>
        </>
      )}
    </section>
  );
}
