import { freeText } from "./lib/freeText";
import { connect } from "./lib/connect";
import { useState } from "react";
import { getDB } from "./lib/db";
import { encrypt } from "./lib/crypto";
import { listProviders, getProvider } from "./lib/providers/registry";
import { useSettings } from "./stores/settings";
import { useLibrary } from "./stores/library";
export default function ProviderSetup({
  draft,
  start = "venice",
  onSaved,
}: {
  draft: string;
  start?: string;
  onSaved?: (id: string) => void;
}) {
  const [id, select] = useState(start);
  const [notice, notify] = useState("");
  const zero = useSettings((s) => s.zeroCost !== false);
  const helper = id === freeText.id;
  const locked = zero && id !== "horde" && !helper;
  const provider = helper ? freeText : getProvider(id)!;
  const { providers, refresh } = useLibrary();
  const key = useSettings((s) => s.sessionKey)!;
  return (
    <>
      <form
        key={id}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (locked) return;
          if (id === "pollinations") {
            try {
              await connect(key, draft);
            } catch {
              notify("Unable to start sign-in. Check session storage.");
            }
            return;
          }
          const secret = String(new FormData(form).get("secret")).trim();
          if (id === "horde" && secret === "0000000000")
            return notify(
              "Guest access is already included. Use your personal key here.",
            );
          if (!secret) return notify("Enter your API key.");
          try {
            const keyCiphertext = await encrypt(secret, key);
            await (
              await getDB()
            ).put("providers", {
              id,
              label: provider.label,
              capability: provider.capabilities,
              tosUrl: provider.tosUrl,
              adultAllowed: provider.adultAllowed === true,
              endpoint: id,
              keyCiphertext,
            });
            form.reset();
            await refresh();
            notify("Key encrypted and saved.");
            onSaved?.(id);
          } catch {
            notify("Unable to save. Check local storage and try again.");
          }
        }}
      >
        <h2>Add or replace a key</h2>
        <select
          aria-label="Provider"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          <option value={freeText.id}>{freeText.label}</option>
          {listProviders()
            .filter(
              (p) =>
                (!zero || p.id === "horde") &&
                !p.id.startsWith("comfy") &&
                !p.id.startsWith("studio-") &&
                p.id !== "horde-guest" &&
                p.id !== "local-webgpu" &&
                p.id !== "pollinations-free",
            )
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
        </select>
        {helper && (
          <>
            <a
              href="https://openrouter.ai/settings/keys"
              target="_blank"
              rel="noreferrer"
            >
              Get an OpenRouter key ↗
            </a>
            <p>
              Use a free account without billing or auto-recharge. Text drafts
              only. The helper checks your free request balance before each
              draft and never uses a paid fallback.
            </p>
          </>
        )}
        {id === "horde" && (
          <>
            <a
              href="https://aihorde.net/register"
              target="_blank"
              rel="noreferrer"
            >
              Get a free AI Horde key ↗
            </a>
            <p>
              Guest access is built in. A personal key also enables synthetic
              image editing. Volunteer workers process requests. Never send
              private or intimate media.
            </p>
          </>
        )}
        {id === "pollinations" && (
          <>
            <p>
              Connect your account to get an encrypted generation key. Review
              the budget on Pollinations, then return and unlock this vault.
              Available Quest credits can cover images. AI video requires paid
              credits.
            </p>
            <a
              href="https://enter.pollinations.ai/"
              target="_blank"
              rel="noreferrer"
            >
              Check account and credits ↗
            </a>
          </>
        )}
        {id !== "pollinations" && (
          <input
            name="secret"
            required
            type="password"
            autoComplete="off"
            aria-label="API key"
            placeholder="Paste API key"
          />
        )}
        <p>
          {helper
            ? "Your key is encrypted in this vault."
            : id === "horde"
              ? "Your personal key is encrypted on this device. Queue availability varies."
              : "Requests go directly to " +
                provider.label +
                " and may cost credits. Check the plan and model rules."}
        </p>
        <a href={provider.tosUrl} target="_blank" rel="noreferrer">
          Read {provider.label} terms ↗
        </a>
        <label>
          <input type="checkbox" required /> I accept the terms and will check
          each model’s content rules.
        </label>
        {locked && (
          <p>Disable Zero-cost mode to connect a credit-based account.</p>
        )}
        <button className="primary" disabled={locked}>
          {id === "pollinations" ? "Connect Pollinations" : "Encrypt & save"}
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {providers.map((p) => (
        <button
          key={p.id}
          onClick={async () => {
            if (confirm("Remove key?")) {
              await (await getDB()).delete("providers", p.id);
              await refresh();
            }
          }}
        >
          {p.label} · Remove key
        </button>
      ))}
    </>
  );
}
