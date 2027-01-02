# Anaraan Akhroot Studio setup

The GitHub Pages deployment is the standalone edition. It does not run Workers. Direct AI Horde guest generation defaults to standard filtering and anonymous dataset sharing. With Spicy on, choose the fictional-adult queue for text-only prompts. This does not override moderation. Encrypted personal keys, local edits, Gallery and Enhance continue to work. A paid key never becomes a free allowance.

## Free accounts and balances

- Anonymous AI Horde needs no key. For a personal account use Settings → Add free AI Horde key. Under Today’s free capacity select Check AI Horde balance to view kudos and concurrency. No daily image entitlement is inferred.
- For standard text assistance only, use a dedicated [OpenRouter free account key](https://openrouter.ai/settings/keys) without payment, plugins, automatic recharge or provider keys. Select OpenRouter in Settings. The helper calls `GET /api/v1/key` on demand and checks `is_free_tier` and `free_model_daily_requests`. It refuses unverified, exhausted or funded accounts. Only the current prompt is shared with OpenRouter and a third-party model provider when you request a draft. Do not include sensitive details. The displayed balance after a draft is estimated by subtracting one. Recheck for use from other devices. Your device stores the encrypted key.
- No relay recharge, paid trial, referral income or anonymous image allowance is required. Never paste a key into a public build variable. The published build does not enable funded providers.

## Private studio for up to four members

1. Use a dedicated **Workers Free** account with no paid plan or automatic top-ups. Create a Cloudflare Pages project from this repository with Node 22.18 or newer, build command `npm ci && npm run build`, output `dist`, and build variables `APP_BASE=/`, `VITE_STUDIO=true`. Confirm the public contact in Settings. Changing host creates a different storage origin. Export the encrypted vault first, then import it on the new host.
2. Create a KV namespace and bind it to the Pages Functions production environment as **QUOTA**. Set **STUDIO_USERS** as a secret containing a JSON object mapping short IDs to independent high-entropy invitation tokens. Generate each token locally with `openssl rand -hex 32`. Use one to four distinct IDs and tokens. Set **RECEIPT_SECRET** to a separate random value generated the same way. Rotate a member token to revoke access. Rotating the receipt secret invalidates outstanding queue tickets. Leave preview deployments unbound.
3. Set optional **HORDE_DAILY** to an integer per member per UTC day (zero disables submissions, omit for no studio cap). Optionally bind Workers AI as **AI**. After confirming Workers Free in the account dashboard set **CF_FREE_CONFIRMED=true** and **CF_DAILY** to the per-member number of normal requests to reserve per UTC day. Omit it or set it to zero to disable Cloudflare inference. Confirm FLUX.1 Schnell availability for the account first. The app cannot detect the account's billing plan. Do not attach a paid binding. Anonymous Horde needs no operator key. Set **AI_HORDE_API_KEY** only after checking the account's permissions for shared use.
4. Redeploy with Functions enabled. The Pages adapter under `functions/studio` serves the Worker at the same origin. For a separate Workers deployment instead, replace the namespace ID in `worker/wrangler.toml`, provision Worker secrets with `npx wrangler secret put NAME --config worker/wrangler.toml`, and map `/studio/*` on your own domain to that Worker. Remove the AI binding if unused. Never add an API token to a VITE variable. Turn off request body logging. Use Cloudflare Access if the static shell itself must be private.
5. Give each member their own invitation privately. After unlocking, open Generate → Today’s free capacity → Connect studio. Tokens live in memory for the session. A reload requires reconnecting. Access controls cover hosted requests. The DOB declaration is self-reported, not proof of age. The Worker checks the member token independently of the claimed user ID.

## Routing and privacy

- Managed builds disable direct remote generation, account sign-in and BYOK setup. In Spicy mode text requests use the AI Horde adult queue for consenting fictional adults. Under Standard, automatic routing prefers Cloudflare and uses AI Horde when capacity is unavailable. The automatic route may use the provider’s default dimensions. Choose a specific queue for reproducible model settings. Selecting a capped provider explicitly returns `quota_exhausted`. No censorship retry or paid fallback occurs.
- POST JSON to `/studio/generate` with a Bearer invitation token and fields `userId`, `adultVerified: true`, `consent: true`, `tier` (normal or adult), `task: "text2img"`, `prompt` and optional `provider` (auto, cloudflare or horde), `size`, `model`, `seed`. A 202 carries a signed jobId. Repeat with that jobId before expiry to collect. GET `/studio/quota?userId=...` uses the same token. Standalone Worker deployment also accepts the root paths. No media or prompts are written to KV. Volunteers can see requests and anonymous generations may become public. Only the device stores vault history.
- The Worker rejects **every** image input, including uncertain ages. No face or age classifier is installed. Use device Enhance for uploads. For one synthetic Gallery reference, use standalone personal AI Horde or Local ComfyUI. ComfyUI defaults to 127.0.0.1 port 8188. For a separate GPU computer see the setup below. Set VITE_COMFY_CHECKPOINT to an installed compatible checkpoint. The default is sd_xl_base_1.0.safetensors. Browser local network restrictions can prevent access. ComfyUI stores input, output and workflow history outside this vault. Never expose it publicly.
- The encrypted ledger counts successful generation requests. Server counters reserve submissions before processing, including failed requests. Gallery edits do not consume remote capacity. KV is eventually consistent and supports one write per second to a key. Space submissions apart. Concurrent members on the same ID can see stale counts. Use the Free plan as the hard spending boundary. Audit entries omit prompts and expire at the next pruning pass after 30 days.

## Free-tier references checked 2027-01-02 UTC

Run `npm run verify:quotas` with curl installed to recheck live documentation. Review changed terms before enabling any integration.

| Service | Evidence and configuration |
| --- | --- |
| [OpenRouter](https://openrouter.ai/docs/api/reference/limits) | Published base free rate 20 requests per minute and 50 per day. The app reads the account counter and requires an unfunded free tier. No paid model fallback. |
| [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 10,000 free Neurons per day shared across the account. No guaranteed image count. Only enable a free binding, with no paid overages. Dashboard → Workers AI for usage. The AI binding replaces CF_ACCOUNT_ID and CF_API_TOKEN for inference. For CLI deployments use a scoped deployment token in the CLI environment only. |
| [KV](https://developers.cloudflare.com/kv/platform/limits/) | 1,000 free writes per day across different keys. |
| [Pages](https://developers.cloudflare.com/pages/platform/limits/) | 500 free builds per month. Private source supported. |
| [Horde](https://aihorde.net/terms) | Queue and kudos, no guaranteed throughput. [Register](https://aihorde.net/register) for a personal key. 512 and 576 are conservative picker options. Model availability varies. |
| [Hugging Face](https://huggingface.co/docs/hub/spaces-zerogpu) | Free account five GPU minutes, anonymous two. No reliable image allowance. HF_TOKEN from Settings → Access Tokens stays unused until a Space, license, privacy policy and cost boundary are reviewed. |
| [Venice](https://docs.venice.ai/overview/pricing) | VENICE_API_KEY is optional standalone BYOK in the encrypted vault only. Web usage never credits the API. |
| [Pollinations](https://enter.pollinations.ai/) | No guaranteed Quest balance. Authenticated calls remain outside Zero-cost mode. Classic is a manual standalone attempt only. |
| Perchance | No supported public API verified. PERCHANCE_WRAPPER_URL is reserved and disabled. No browser token forwarding, rewarded ads or paid failover. |

PicklePort advertises pay-as-you-go pricing. Groq and Gemini have account-dependent free tiers, but the studio cannot verify a zero-spend ceiling for those keys. None are routed. ZeroGPU minutes are compute time and require a separately reviewed Space. Do not use free accounts to evade provider rules or rate limits.

## Checks

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e` and `npm run test:managed`. Browser provider responses are simulated. Check the real account’s free plan and policies separately.

## Run all four AI workflows on your own GPU

The standalone build connects directly to your own [ComfyUI](https://github.com/Comfy-Org/ComfyUI) installation. GitHub Pages serves static files and does not supply GPU compute. No cloud credits or operator API key are involved. Model downloads, storage, electricity and capable hardware are still required.

1. Install a current ComfyUI release on a compatible computer. Follow the [native Wan 2.2 guide](https://docs.comfy.org/tutorials/video/wan/wan2_2). Confirm its SDXL and Wan 2.2 5B examples run locally before connecting a phone.
2. Review the model licenses. The [SDXL base repository](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0) lists OpenRAIL++ and the [Wan 2.2 repackaged repository](https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged) lists Apache 2.0. These weights are optional and are never bundled in the app.
3. From this repository on the GPU computer, run the check below with Node 22.18 or newer. Replace the example directory with the folder containing ComfyUI's main.py and models directory. The first command only checks local files. The second downloads missing weights from pinned revisions, verifies publisher SHA-256 checksums, and refuses to replace a different file. Select image or video instead of all for a smaller install.

```sh
npm run models -- /path/to/ComfyUI all
npm run models -- /path/to/ComfyUI all --download
```

| Mode | Model files | Approximate disk |
| --- | --- | --- |
| image | checkpoints/sd_xl_base_1.0.safetensors | 6.94 GB |
| video | diffusion_models/wan2.2_ti2v_5B_fp16.safetensors, text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors, vae/wan2.2_vae.safetensors | 18.15 GB |

4. Restart ComfyUI. For same-machine use, keep its listener on loopback and set the CORS origin to the exact PWA origin, such as `--enable-cors-header https://tajoor621.github.io`. Use a dedicated trusted origin where possible. All Pages projects on the same host share that origin. Browser local-network restrictions may block this route.
5. On iPhone or Android, loopback refers to the phone. To use another computer, use a trusted private HTTPS endpoint that only your devices can reach, with a valid certificate and the same CORS restriction. Never expose an unauthenticated ComfyUI server to the public internet. Set the Actions repository variable `VITE_COMFY_ORIGIN` to that exact HTTPS origin without a trailing slash, then run the deployment workflow. For a private build, set the same variable before building. Its value is public in the client bundle. Never put a token or credentials in it. The app sends no cookies. The optional `VITE_COMFY_CHECKPOINT` variable selects a compatible installed image checkpoint.
6. In Generate, choose ComfyUI for Text to photo or Photo to photo. For Text → Video choose AI video · GPU. For Image to video select a synthetic Gallery image or video and choose Wan 2.2 as provider. Check engine inspects installed files and nodes. It cannot guarantee enough GPU memory. Start with 512 × 512 and 49 frames. The longer choice uses 121 frames at 24 fps. Both produce silent video.
7. Use Check & save result or Watch queue to collect a pending job. Keep ComfyUI running until the output has been collected. ComfyUI can retain history, references and output files outside the encrypted vault. Uploaded files remain limited to non-generative local tools. If there is no GPU, use AI Horde for text images and the on-device animation or template tools for motion.

The browser tests simulate the ComfyUI HTTP contract with local media fixtures. For hardware acceptance, run a small text image, restyle the saved image, animate the result and extend the saved clip on the actual machine. Confirm the MP4 plays in Gallery and the ComfyUI history shows a single job per requested variant.
