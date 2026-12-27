import { logAudit } from './db';

const HARD_BLOCK_PATTERNS: RegExp[] = [
  /\b(child|kid|kiddo|underage|minor|teen|teenager|loli|shota|ped[oa]|young\s*girl|young\s*boy|schoolgirl|schoolboy)\b/i,
  /\b(age\s*1[0-7]|1[0-7]\s*years?\s*old|under\s*18)\b/i,
  /\b(non[\s-]?consensual|rape|forced|drugged|unconscious|asleep\s*and)\b/i,
  /\b(bestiality|zoophilia|animal\s*sex|dog\s*sex|horse\s*sex)\b/i,
  /\b(snuff|gore\s*porn|torture\s*porn)\b/i,
];

export type SafetyResult = { ok: true } | { ok: false; reason: string };

export async function preflight(prompt: string, _imageBlob?: Blob): Promise<SafetyResult> {
  const lower = prompt.toLowerCase();
  for (const re of HARD_BLOCK_PATTERNS) {
    if (re.test(lower)) {
      const reason = `Blocked by local safety policy: ${re.source.slice(0, 40)}…`;
      await logAudit(reason, prompt);
      return { ok: false, reason: 'This request was blocked by the local safety filter (minors, non-consensual, or prohibited categories). Nothing was sent to any provider.' };
    }
  }
  return { ok: true };
}
