import { exclusionReason, policyReason } from "./policy";
import { logAudit } from "./db";
export type SafetyResult = { ok: true } | { ok: false; reason: string };
export async function preflight(
  prompt: string,
  image?: Blob,
  provider = "local",
  task = "edit",
  fields?: {
    character?: string;
    style?: string;
    negative?: string;
    text?: string;
  },
): Promise<SafetyResult> {
  let field = image ? "Edit instructions or caption" : "Prompt";
  let reason = policyReason(prompt, !!image);
  if (reason && fields) {
    for (const [label, value] of [
      ["Character description", fields.character],
      ["Prompt", fields.text],
      ["Style", fields.style],
    ] as const) {
      const match = value && policyReason(value);
      if (match) {
        field = label;
        reason = match;
        break;
      }
    }
  }
  if (!reason && fields?.negative) {
    reason = exclusionReason(fields.negative);
    field = "Negative prompt";
  }
  if (!reason) return { ok: true };
  await logAudit(task, provider);
  return {
    ok: false,
    reason:
      field +
      " blocked by the local safety policy. " +
      reason +
      " Nothing was sent.",
  };
}
