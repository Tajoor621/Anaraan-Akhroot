import { useState } from "react";
import { runHelper, type Allowance } from "./lib/freeText";
import type { ProviderKey } from "./lib/db";
import { dayUTC } from "./lib/usage";

export default function PromptHelper({
  account,
  prompt,
  apply,
}: {
  account: ProviderKey;
  prompt: string;
  apply: (text: string) => void;
}) {
  const [balance, update] = useState<Allowance>();
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [draft, show] = useState<{ original: string; text: string }>();
  async function run(send: boolean) {
    setBusy(true);
    say("");
    update(undefined);
    if (send) show(undefined);
    try {
      const text = await runHelper(account, update, send ? prompt : undefined);
      if (text) show({ original: prompt, text });
    } catch (e) {
      say(
        e instanceof TypeError
          ? "Free prompt service unreachable."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Prompt helper · $0</summary>
      <p>
        Standard prompts only. Send shares only your prompt text with OpenRouter
        and a free model provider. Review the text first. Files and saved
        character notes stay on device.
      </p>
      {balance?.date === dayUTC() && (
        <p>
          {balance.remaining}/{balance.limit} free text requests left · resets
          at 00:00 UTC
        </p>
      )}
      <button type="button" disabled={busy} onClick={() => run(false)}>
        Check free text balance
      </button>
      <button
        type="button"
        disabled={busy || !prompt.trim()}
        onClick={() => run(true)}
      >
        Send prompt for a draft
      </button>
      <p aria-live="polite">{busy ? "Checking free service…" : message}</p>
      {draft && prompt === draft.original && (
        <>
          <p>{draft.text}</p>
          <button
            type="button"
            onClick={() => {
              apply(draft.text);
              show(undefined);
            }}
          >
            Use this draft
          </button>
        </>
      )}
    </details>
  );
}
