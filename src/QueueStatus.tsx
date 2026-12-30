import { useState } from "react";
export default function QueueStatus({
  models,
  select,
}: {
  models: string[];
  select: (model: string) => void;
}) {
  const [available, update] = useState<
    { name: string; eta: number; count: number }[]
  >([]);
  const [status, set] = useState("");
  return (
    <div className="queue-status">
      <button
        type="button"
        disabled={status === "Checking…"}
        onClick={async () => {
          set("Checking…");
          update([]);
          try {
            const res = await fetch(
              "https://aihorde.net/api/v2/status/performance",
              {
                credentials: "omit",
                cache: "no-store",
                redirect: "error",
                signal: AbortSignal.timeout(10000),
              },
            );
            if (!res.ok) throw Error();
            const { queued_requests, worker_count } = await res.json();
            if (
              !Number.isInteger(queued_requests) ||
              !Number.isInteger(worker_count)
            )
              throw Error();
            set(
              queued_requests.toLocaleString() +
                " queued · " +
                worker_count +
                " image workers across the network",
            );
            const response = await fetch(
              "https://aihorde.net/api/v2/status/models?type=image",
              {
                credentials: "omit",
                cache: "no-store",
                redirect: "error",
                signal: AbortSignal.timeout(10000),
              },
            ).catch(() => null);
            if (!response?.ok) return;
            const list = await response.json().catch(() => null);
            if (!Array.isArray(list)) return;
            update(
              list
                .filter(
                  (m) =>
                    models.includes(m?.name) &&
                    Number.isInteger(m.count) &&
                    m.count > 0 &&
                    Number.isFinite(m.eta) &&
                    m.eta >= 0,
                )
                .sort((a, b) => a.eta - b.eta),
            );
          } catch {
            set(
              "Queue unavailable. Check your connection or use a local tool.",
            );
          }
        }}
      >
        Check live queue
      </button>
      <p aria-live="polite">{status}</p>
      {!!available.length && (
        <details>
          <summary>Available models · {available.length}</summary>
          <p>
            Choose a model by estimated wait. Worker availability can change.
          </p>
          {available.map((m) => (
            <button type="button" key={m.name} onClick={() => select(m.name)}>
              {m.name} · {m.count} online · ~{Math.ceil(m.eta / 60)} min
            </button>
          ))}
        </details>
      )}
    </div>
  );
}
