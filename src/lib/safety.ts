import { blocked } from "./policy";
import { logAudit } from "./db";
export type SafetyResult = { ok: true } | { ok: false; reason: string };

export async function preflight(
  prompt: string,
  _imageBlob?: Blob,
  provider = "local",
  task = "edit",
): Promise<SafetyResult> {
  if (
    blocked(prompt) ||
    (_imageBlob &&
      /\b(sex|nude|naked|porn|erotic|explicit|topless|nsfw)\b/i.test(prompt))
  ) {
    await logAudit(task, provider);
    return {
      ok: false,
      reason: "Request blocked by the local safety policy. Nothing was sent.",
    };
  }
  return { ok: true };
}
