# Anaraan Akhroot Studio setup

The GitHub Pages deployment is the standalone edition. It does not run Workers. Direct AI Horde guest generation defaults to standard filtering and anonymous dataset sharing. With Spicy on, choose the fictional-adult queue for text-only prompts. This does not override moderation. Encrypted personal keys, local edits, Gallery and Enhance continue to work. A paid key never becomes a free allowance.

## Private studio for up to four members

1. Use a dedicated **Workers Free** account with no paid plan or automatic top-ups. Create a Cloudflare Pages project from this repository with Node 22.18 or newer, build command `npm ci && npm run build`, output `dist`, and build variables `APP_BASE=/`, `VITE_STUDIO=true`. Confirm the public contact in Settings. Changing host creates a different storage origin. Export the encrypted vault first, then import it on the new host.
2. Create a KV namespace and bind it to the Pages Functions production environment as **QUOTA**. Set **STUDIO_USERS** as a secret containing a JSON object mapping short IDs to independent high-entropy invitation tokens. Generate each token locally with `openssl rand -hex 32`. Use one to four distinct IDs and tokens. Set **RECEIPT_SECRET** to a separate random value generated the same way. Rotate a member token to revoke access. Rotating the receipt secret invalidates outstanding queue tickets. Leave preview deployments unbound.
3. Optionally bind Workers AI as **AI** and set **CF_DAILY** to the per-member number of normal requests to reserve per UTC day. Omit it or set it to zero to disable Cloudflare inference. Confirm FLUX.1 Schnell availability for the account first. The app cannot detect the account's billing plan. Do not attach a paid binding. Anonymous Horde needs no operator key. Set **AI_HORDE_API_KEY** only after checking the account's permissions for shared use.
4. Redeploy with Functions enabled. The Pages adapter under `functions/studio` serves the Worker at the same origin. For a separate Workers deployment instead, replace the namespace ID in `worker/wrangler.toml`, provision Worker secrets with `npx wrangler secret put NAME --config worker/wrangler.toml`, and map `/studio/*` on your own domain to that Worker. Remove the AI binding if unused. Never add an API token to a VITE variable. Turn off request body logging. Use Cloudflare Access if the static shell itself must be private.
5. Give each member their own invitation privately. After unlocking, open Generate → Today’s free capacity → Connect studio. Tokens live in memory for the session. A reload requires reconnecting. Access controls cover hosted requests. The DOB declaration is self-reported, not proof of age. The Worker checks the member token independently of the claimed user ID.

## Routing and privacy

- Managed builds disable direct remote generation, account sign-in and BYOK setup. In Spicy mode text requests use the AI Horde adult queue for consenting fictional adults. Under Standard, automatic routing prefers Cloudflare and uses AI Horde when capacity is unavailable. The automatic route may use the provider’s default dimensions. Choose a specific queue for reproducible model settings. Selecting a capped provider explicitly returns `quota_exhausted`. No censorship retry or paid fallback occurs.
- POST JSON to `/studio/generate` with a Bearer invitation token and fields `userId`, `adultVerified: true`, `consent: true`, `tier` (normal or adult), `task: "text2img"`, `prompt` and optional `provider` (auto, cloudflare or horde), `size`, `model`, `seed`. A 202 carries a signed jobId. Repeat with that jobId before expiry to collect. GET `/studio/quota?userId=...` uses the same token. Standalone Worker deployment also accepts the root paths. No media or prompts are written to KV. Volunteers can see requests and anonymous generations may become public. Only the device stores vault history.
- The Worker rejects **every** image input, including uncertain ages. No face or age classifier is installed. Use device Enhance for uploads. For one synthetic Gallery reference, use standalone personal AI Horde or Local ComfyUI. ComfyUI must be running on the same device at 127.0.0.1 port 8188 with CORS restricted to your exact studio origin. Set VITE_COMFY_CHECKPOINT to an installed compatible checkpoint. The default is sd_xl_base_1.0.safetensors. Browser local network restrictions can prevent access. ComfyUI stores input, output and workflow history outside this vault. Never expose it publicly.
- The encrypted ledger counts successful generation requests. Server counters reserve submissions before processing, including failed requests. Gallery edits do not consume remote capacity. KV is eventually consistent and supports one write per second to a key. Space submissions apart. Concurrent members on the same ID can see stale counts. Use the Free plan as the hard spending boundary. Audit entries omit prompts and expire at the next pruning pass after 30 days.

## Last verified 2026-12-28

Run `npm run verify:quotas` with curl installed to recheck live documentation. Review changed terms before enabling any integration.

| Service | Evidence and configuration |
| --- | --- |
| [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 10,000 free Neurons per day shared across the account. No exact image conversion. Dashboard → Workers AI for usage. The AI binding replaces CF_ACCOUNT_ID and CF_API_TOKEN for inference. For CLI deployments use a scoped deployment token in the CLI environment only. |
| [KV](https://developers.cloudflare.com/kv/platform/limits/) | 1,000 free writes per day across different keys. |
| [Pages](https://developers.cloudflare.com/pages/platform/limits/) | 500 free builds per month. Private source supported. |
| [Horde](https://aihorde.net/terms) | Queue and kudos, no guaranteed throughput. [Register](https://aihorde.net/register) for a personal key. 512 and 576 are conservative picker options. Model availability varies. |
| [Hugging Face](https://huggingface.co/docs/hub/spaces-zerogpu) | Free account five GPU minutes, anonymous two. No reliable image allowance. HF_TOKEN from Settings → Access Tokens stays unused until a Space, license, privacy policy and cost boundary are reviewed. |
| [Venice](https://docs.venice.ai/overview/pricing) | VENICE_API_KEY is optional standalone BYOK in the encrypted vault only. Web usage never credits the API. |
| [Pollinations](https://enter.pollinations.ai/) | No guaranteed Quest balance. Authenticated calls remain outside Zero-cost mode. Classic is a manual standalone attempt only. |
| Perchance | No supported public API verified. PERCHANCE_WRAPPER_URL is reserved and disabled. No browser token forwarding, rewarded ads or paid failover. |

## Checks

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e` and `npm run test:managed`. Browser provider responses are simulated. Check the real account’s free plan and policies separately.
