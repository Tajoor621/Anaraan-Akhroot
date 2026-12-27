import { useState } from "react";
import { getDB } from "./lib/db";
import { encrypt } from "./lib/crypto";
import { listProviders, getProvider } from "./lib/providers/registry";
import { useSettings } from "./stores/settings";
import { useLibrary } from "./stores/library";
export default function ProviderSetup() {
  const [id, select] = useState("venice");
  const provider = getProvider(id)!;
  const { providers, refresh } = useLibrary();
  const key = useSettings((s) => s.sessionKey)!;
  return (
    <>
      <form
        key={id}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const secret = String(new FormData(form).get("secret")).trim();
          if (!secret) return;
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
        }}
      >
        <h2>Add or replace a key</h2>
        <select
          aria-label="Provider"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          {listProviders()
            .filter(
              (p) => p.id !== "local-webgpu" && p.id !== "pollinations-free",
            )
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
        </select>
        <input
          name="secret"
          required
          type="password"
          autoComplete="off"
          aria-label="API key"
          placeholder="Paste API key"
        />
        <p>
          Requests go directly to {provider.label} and may cost credits. Free
          plans often prohibit adult content. Paid plans may also restrict it.
        </p>
        <a href={provider.tosUrl} target="_blank" rel="noreferrer">
          Read {provider.label} terms ↗
        </a>
        <label>
          <input type="checkbox" required /> I accept the terms and will check
          each model’s content rules.
        </label>
        <button className="primary">Encrypt & save</button>
      </form>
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
