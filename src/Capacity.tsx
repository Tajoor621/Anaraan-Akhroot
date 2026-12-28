import { useState, useEffect } from "react";
import { getDB } from "./lib/db";
import { dayUTC, type Usage } from "./lib/usage";
import {
  managed,
  signedIn,
  identify,
  disconnect,
  studioCall,
} from "./lib/studio";
type Limits = {
  dateUTC: string;
  cloudflare: { remaining: number; total: number };
  horde: { used: number };
};
export default function Capacity() {
  const [rows, setRows] = useState<Usage[]>([]),
    [limits, setLimits] = useState<Limits>(),
    [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    async function update() {
      try {
        const date = dayUTC(),
          data = await (await getDB()).getAll("usage_ledger");
        if (active) setRows(data.filter((r) => r.dateUTC === date));
        if (managed && signedIn()) {
          const info = await studioCall();
          if (active) {
            setLimits(info.dateUTC === dayUTC() ? info : undefined);
            setMessage("");
          }
        } else if (active) setLimits(undefined);
      } catch {
        if (active) {
          setMessage("Capacity unavailable. Check access and connection.");
          setLimits(undefined);
        }
      }
    }
    void update();
    const timer = setInterval(update, 60000);
    window.addEventListener("studio-usage", update);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("studio-usage", update);
    };
  }, []);
  const cf = limits?.cloudflare;
  return (
    <details>
      <summary>
        Today’s free capacity · {rows.reduce((sum, r) => sum + r.count, 0)}{" "}
        saved {managed && !limits ? " · Connect studio" : ""}
      </summary>
      <p>
        AI Horde · volunteer queue · no fixed daily allowance{" "}
        {limits && " · " + limits.horde.used + " submitted"}
      </p>
      {managed && (
        <>
          {cf && cf.total > 0 ? (
            <>
              <progress value={cf.remaining} max={cf.total} />
              <p>
                Cloudflare · {cf.remaining}/{cf.total} studio requests left
              </p>
            </>
          ) : (
            <p>Cloudflare · unavailable</p>
          )}
          <p>HF Spaces and Perchance · offline. Resets at 00:00 UTC.</p>
          {limits ? (
            <button
              onClick={() => {
                disconnect();
                setLimits(undefined);
              }}
            >
              Disconnect studio
            </button>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  data = new FormData(form);
                identify(
                  String(data.get("member")).trim(),
                  String(data.get("token")).trim(),
                );
                form.reset();
                try {
                  setLimits(await studioCall());
                  setMessage("");
                } catch {
                  disconnect();
                  setMessage("Could not connect. Check membership or network.");
                }
              }}
            >
              <label>
                Member ID
                <input required name="member" />
              </label>
              <label>
                Private invitation token
                <input
                  required
                  name="token"
                  type="password"
                  autoComplete="off"
                />
              </label>
              <button>Connect studio</button>
            </form>
          )}
          <p>{message}</p>
        </>
      )}
      {rows.map((row) => (
        <p key={row.id}>
          {row.provider} · {row.count} completed locally
        </p>
      ))}
    </details>
  );
}
