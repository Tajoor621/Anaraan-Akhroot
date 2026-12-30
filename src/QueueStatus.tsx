import { useState } from "react";
export default function QueueStatus() {
  const [status, set] = useState("");
  return (
    <div className="queue-status">
      <button
        type="button"
        disabled={status === "Checking…"}
        onClick={async () => {
          set("Checking…");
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
    </div>
  );
}
