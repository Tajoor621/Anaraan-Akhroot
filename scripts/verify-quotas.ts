// Read live documentation, never turn search results into billing caps.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const sources = [
  [
    "OpenRouter free text (RPM, requests/day)",
    "https://openrouter.ai/docs/api/reference/limits.md",
    /Less than 10 \| \d+ \| [\d,]+/i,
  ],
  [
    "Cloudflare Workers AI",
    "https://developers.cloudflare.com/workers-ai/platform/pricing/",
    /Workers Free [\d,]+ Neurons per day/i,
  ],
  [
    "Workers KV",
    "https://developers.cloudflare.com/kv/platform/limits/",
    /Writes to different keys [\d,]+ writes per day/i,
  ],
  [
    "ZeroGPU",
    "https://huggingface.co/docs/hub/spaces-zerogpu",
    /Free account [\d.]+ minutes/i,
  ],
  [
    "Pages",
    "https://developers.cloudflare.com/pages/platform/limits/",
    /Builds per month [\d,]+/i,
  ],
  [
    "Horde",
    "https://aihorde.net/api/swagger.json",
    /Lookup user details based on their API key/i,
  ],
  ["Pollinations", "https://enter.pollinations.ai/", /\d+ RPM/i],
  ["Venice", "https://docs.venice.ai/overview/pricing", /\$[\d.]+ per image/i],
] as const;
await Promise.all(
  sources.map(async ([provider, url, pattern]) => {
    try {
      const { stdout } = await promisify(execFile)(
        "curl",
        ["-fsSL", "--max-time", "20", url],
        { maxBuffer: 8_000_000 },
      );
      const page = stdout.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
      console.log(
        provider,
        page.match(pattern)?.[0] ??
          "No reliable cap extracted. Check manually.",
        url,
      );
    } catch {
      console.error(provider, "Unavailable. Check manually.", url);
      process.exitCode = 1;
    }
  }),
);
console.log(
  "Perchance and unreviewed Spaces disabled. No fixed Horde image allowance assumed.",
);
