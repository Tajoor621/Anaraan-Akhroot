import { useState } from "react";
import { checkImage, engineOrigin } from "./lib/providers/comfy";
import { checkWan } from "./lib/providers/wan";

export default function EngineCheck({ motion }: { motion: boolean }) {
  const [message, set] = useState("");
  const [busy, checking] = useState(false);
  return (
    <div className="grid gap-2">
      <p>
        Runs on your own GPU at <b>{engineOrigin}</b>.{" "}
        {engineOrigin.startsWith("http:")
          ? "On a phone this address points to the phone itself. "
          : ""}
        No API credits. ComfyUI retains workflow history and media outside this
        vault.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          checking(true);
          try {
            await (motion ? checkWan() : checkImage());
            set(
              "Required model files and nodes found. GPU memory is checked during rendering.",
            );
          } catch (e) {
            set((e as Error).message);
          } finally {
            checking(false);
          }
        }}
      >
        {busy ? "Checking…" : "Check engine"}
      </button>
      {message && <p role="status">{message}</p>}
      <a
        target="_blank"
        rel="noreferrer"
        href={
          motion
            ? "https://docs.comfy.org/tutorials/video/wan/wan2_2"
            : "https://docs.comfy.org/installation/system_requirements"
        }
      >
        Engine setup guide ↗
      </a>
    </div>
  );
}
