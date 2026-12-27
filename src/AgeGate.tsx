import { useState } from "react";
import { deriveKey, decrypt, encrypt } from "./lib/crypto";
import { getDB } from "./lib/db";
import { useSettings } from "./stores/settings";

export async function wipe() {
  if (
    !confirm(
      "Permanently delete all SpicyForge data, keys, media and audit history on this device?",
    )
  )
    return;
  const db = await getDB();
  const tx = db.transaction(Array.from(db.objectStoreNames), "readwrite");
  for (const name of db.objectStoreNames) tx.objectStore(name).clear();
  await tx.done;
  await caches.delete("spicyforge-inbox");
  location.reload();
}

export default function AgeGate() {
  const s = useSettings(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const setup = !s.verifier;
  return (
    <section className="gate">
      <img
        width="76"
        src={import.meta.env.BASE_URL + "icons/icon-192.png"}
        alt=""
      />
      <h1>
        <span className="gold">Spicy</span>Forge
      </h1>
      <p>Private studio · Image & motion</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget),
            pass = String(data.get("pass"));
          if (setup && (pass.trim().length < 10 || pass !== data.get("repeat")))
            return setError(
              "Use at least 10 characters and match both entries.",
            );
          setBusy(true);
          try {
            const salt = s.salt ?? crypto.randomUUID();
            const key = await deriveKey(pass, salt);
            if (s.verifier) {
              if ((await decrypt(s.verifier, key)) !== "SpicyForge")
                throw Error();
            } else {
              const verifier = await encrypt("SpicyForge", key);
              const tx = (await getDB()).transaction("settings", "readwrite");
              if ((await tx.store.get("app"))?.verifier) throw Error();
              await tx.store.put({
                id: "app",
                salt,
                verifier,
                adultAttested: true,
                spicyMode: true,
                theme: "dark",
              });
              await tx.done;
              await s.load();
            }
            s.setSessionKey(key);
          } catch {
            setError(
              setup
                ? "Setup failed. Reload and check local storage."
                : "Could not unlock. Check your passphrase.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>{setup ? "Create your vault" : "Unlock your vault"}</h2>
        {setup && (
          <>
            <p>
              Adults only. Spicy mode starts on. Your passphrase encrypts
              provider keys. It cannot be recovered.
            </p>
            <label>
              <input required type="checkbox" /> I’m 18 or older
            </label>
          </>
        )}
        <label>
          Passphrase
          <input
            name="pass"
            required
            type="password"
            autoComplete={setup ? "new-password" : "current-password"}
            placeholder="At least 10 characters"
          />
        </label>
        {setup && (
          <label>
            Confirm passphrase
            <input
              name="repeat"
              required
              type="password"
              autoComplete="new-password"
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Working…" : setup ? "Create vault" : "Unlock"}
        </button>
      </form>
      {!setup && <button onClick={wipe}>Erase data & start over</button>}
    </section>
  );
}
