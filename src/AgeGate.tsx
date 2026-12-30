import { useState } from "react";
import { ageOn } from "./lib/age";
import { deriveKey } from "./lib/crypto";
import { restore, erase, verified, unlock } from "./lib/db";
import { useSettings } from "./stores/settings";

export async function wipe() {
  if (
    !confirm(
      "Permanently delete all Anaraan Akhroot Studio data, keys, media and audit history on this device?",
    )
  )
    return;
  await erase();
  location.reload();
}

export default function AgeGate() {
  const s = useSettings(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [blocked, block] = useState(false),
    [strength, meter] = useState(0);
  if (blocked)
    return (
      <section className="gate">
        <h1>Adults only</h1>
        <p>You must be at least 18 to enter. No birth date was saved.</p>
      </section>
    );
  const setup = !s.verifier;
  return (
    <section className="gate">
      <img
        width="76"
        src={import.meta.env.BASE_URL + "icons/icon-192.png"}
        alt=""
      />
      <h1>
        <span className="gold">Anaraan</span> Akhroot Studio
      </h1>
      <p>Private studio · Image & motion</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget),
            pass = String(data.get("pass"));
          if (!verified(s)) {
            const age = ageOn(String(data.get("dob")));
            if (age === null)
              return setError(
                "Enter a valid birth date from 1900 through today.",
              );
            if (age < 18) return block(true);
          }
          if (setup && (pass.trim().length < 12 || pass !== data.get("repeat")))
            return setError(
              "Use at least 12 characters and match both entries.",
            );
          setBusy(true);
          try {
            const salt = s.salt ?? crypto.randomUUID();
            const key = await deriveKey(pass, salt);
            await unlock(key, salt, !verified(s));
            await s.load();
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
        {!verified(s) && (
          <>
            <p>
              Adults only. Spicy mode starts on. Your passphrase encrypts your
              local records. It cannot be recovered.
            </p>
            <label>
              Date of birth
              <input
                required
                type="date"
                name="dob"
                min="1900-01-01"
                autoComplete="off"
              />
              Self-declared age only. This does not verify identity. Only the
              adult result is saved.
            </label>
          </>
        )}
        <label>
          Passphrase
          <input
            name="pass"
            onChange={(e) => {
              const p = e.target.value;
              meter(
                Math.min(
                  4,
                  Math.floor(p.length / 6) +
                    Number(/[^a-zA-Z0-9]/.test(p)) +
                    Number(/\d/.test(p)),
                ),
              );
            }}
            required
            type="password"
            autoComplete={setup ? "new-password" : "current-password"}
            placeholder={
              setup ? "At least 12 characters" : "Your existing passphrase"
            }
          />
        </label>
        {setup && (
          <label>
            Strength <meter max={4} value={strength} /> Confirm passphrase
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
      {setup && (
        <details>
          <summary>Restore encrypted backup</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const age = ageOn(String(data.get("birthday")));
              if (age === null) return setError("Enter a valid date.");
              if (age < 18) return block(true);
              setBusy(true);
              try {
                await restore(
                  data.get("backup") as File,
                  String(data.get("password")),
                );
                location.reload();
              } catch {
                setError("Could not restore. Check the backup and passphrase.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Date of birth
              <input type="date" required name="birthday" min="1900-01-01" />
            </label>
            <input type="file" name="backup" required accept=".vault" />
            <input
              name="password"
              required
              type="password"
              autoComplete="off"
              placeholder="Backup passphrase"
            />
            <button disabled={busy}>Restore vault</button>
          </form>
        </details>
      )}
      {!setup && <button onClick={wipe}>Erase data & start over</button>}
    </section>
  );
}
