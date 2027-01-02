import { decrypt } from "./lib/crypto";
import { useLibrary } from "./stores/library";
import { useSettings } from "./stores/settings";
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
  horde: { used: number; total?: number | null; remaining?: number | null };
};
function HordeBalance() {
  const account = useLibrary((s) => s.providers.find((p) => p.id === "horde"));
  const session = useSettings((s) => s.sessionKey);
  const [status, set] = useState("");
  if (!account || !session) return null;
  return (
    <>
      <button
        type="button"
        disabled={status === "Checking account…"}
        onClick={async () => {
          set("Checking account…");
          try {
            const response = await fetch(
              "https://aihorde.net/api/v2/find_user",
              {
                credentials: "omit",
                redirect: "error",
                cache: "no-store",
                referrerPolicy: "no-referrer",
                signal: AbortSignal.timeout(12000),
                headers: {
                  apikey: await decrypt(account.keyCiphertext, session),
                },
              },
            );
            if (!response.ok) throw Error();
            const { kudos, concurrency } = await response.json();
            if (!Number.isFinite(kudos) || !Number.isInteger(concurrency))
              throw Error();
            set(
              kudos.toLocaleString() +
                " kudos · " +
                concurrency +
                " concurrent requests allowed. Kudos affect priority and are not daily credits.",
            );
          } catch {
            set(
              "Could not verify your AI Horde account. Check the key and connection.",
            );
          }
        }}
      >
        Check AI Horde balance
      </button>
      <p aria-live="polite">{status}</p>
    </>
  );
}
export default function Capacity() {
  const [rows, setRows] = useState<Usage[]>([]),
    [limits, setLimits] = useState<Limits>(),
    [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    let pending = false;
    let refreshAgain = false;
    async function update() {
      if (document.hidden || !active) return;
      if (pending) {
        refreshAgain = true;
        return;
      }
      pending = true;
      try {
        const date = dayUTC(),
          data = await (await getDB()).usageToday(date);
        if (active) setRows(data);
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
      } finally {
        pending = false;
        if (refreshAgain) {
          refreshAgain = false;
          void update();
        }
      }
    }
    void update();
    let day = dayUTC();
    const timer = setInterval(() => {
      const today = dayUTC();
      if (day !== today) {
        setRows([]);
        setLimits(undefined);
      }
      if (day !== today || managed) void update();
      day = today;
    }, 60000);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("studio-usage", update);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("studio-usage", update);
    };
  }, []);
  const cf = limits?.cloudflare;
  const horde = limits?.horde;
  return (
    <details>
      <summary>
        Today’s free capacity · {rows.reduce((sum, r) => sum + r.count, 0)}{" "}
        completed {managed && !limits ? " · Connect studio" : ""}
      </summary>
      <p>
        AI Horde · volunteer queue{" "}
        {horde?.total != null ? (
          <>
            {horde.remaining}/{horde.total} studio requests left
          </>
        ) : (
          <>
            · no fixed daily allowance{" "}
            {horde && " · " + horde.used + " submitted"}
          </>
        )}
      </p>
      {!managed && <HordeBalance />}
      <p>Device editing and enhancement · no daily API limit</p>
      <p>
        Daily counters reset at 00:00 UTC. Local counts reflect this vault only.
      </p>
      {!managed && (
        <p>
          OpenRouter free text · check the account balance in Prompt helper
          after adding a free key in Settings. Image and video credits are
          separate.
        </p>
      )}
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
          <p>
            Studio limits count submissions. The shared Workers Free allowance
            may run out sooner.
          </p>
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
          {row.provider === "openrouter-free" ? "Text drafts" : row.provider} ·{" "}
          {row.count} completed locally
        </p>
      ))}
    </details>
  );
}
