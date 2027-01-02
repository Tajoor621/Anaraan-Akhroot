# Anaraan Akhroot Studio

An experimental, installable mobile studio for fictional adult characters, image and video generation, and private on-device enhancement. Built with React 19, TypeScript, Vite, Tailwind, Zustand, idb, WebCrypto and vite-plugin-pwa. The standalone edition needs no application server or operator key. See [SETUP.md](SETUP.md) for the optional Cloudflare Pages studio, invite-only Worker, UTC usage ledger, and Local ComfyUI configuration.

## First launch

Use HTTPS and a modern Android or iPhone browser. In Chrome choose Install app. In Safari choose Share → Add to Home Screen. Let the first online load finish before going offline. The precache includes local inference and video runtimes and is approximately 60 MiB before compression. Share Target availability depends on the installed browser. Use the file picker on iOS.

Declare a real date of birth and choose a passphrase of at least 12 characters. The local-calendar check is self-declared, not identity verification. The app retains the adult result, verification time and method, never the date. Under-18 submissions cannot create a vault. Unlock requires the existing passphrase. There is no recovery service.

[Migration and host transfer](MIGRATION.md) · [Release notes](CHANGELOG.md)

## Studio

Choose a tool on Generate. The gold highlight shows the active workflow.

| Tool | Included at zero operator cost | Requirements |
| --- | --- | --- |
| Text to photo | AI Horde guest queue, live network load check | Online, queue time varies. Guest prompts and results can be shared. |
| Photo to photo | Local effects for files, AI restyling for synthetic references | AI restyling needs a personal Horde key or local ComfyUI in standalone mode. |
| Enhance | Tiled on-device photo and video processing | Allow the initial runtime download. |
| Image to video | Silent local motion or native Wan 2.2 inference | AI video uses your own ComfyUI GPU or an explicitly enabled funded provider. |
| Text to video | Wan 2.2 or a generated still with local motion | [Set up your GPU](SETUP.md#run-all-four-ai-workflows-on-your-own-gpu) for generative video. |

The public app uses **Anaraan Akhroot Studio**. Vault identifiers, backup verification labels and cache migration keys keep their original values for existing installations.

- **Templates** includes 18 original local presets: botanical stickers, pressed flowers, fashion and paper collages, comic halftone, minimalist poster, noir, gold, neon, abstract, clean editor, comic/cinematic/light-leak/botanical motion, two-photo geometric morph, diagonal reveal, and dissolve. Create a patterned illustration from a design title or add your own image; motion templates accept supported local clips. Choose 1:1, 4:5, 9:16 or 16:9, adjust exposure/contrast/saturation, rotate and flip, preview changes, and save a separate PNG or 2–10-second silent WebM/MP4 in the encrypted Gallery. Morphing is a geometric image transition rather than face reconstruction. Prompt-based graphics are procedural, not text-to-image neural generation. The style can be sent to Generate as a text prompt by explicit choice. External AI providers, credits, connectivity and their terms remain necessary for true neural generation. No uploaded image is transmitted from Templates.

- **Generate** supports provider and model selection, supported sizes, style, optional fixed seeds, up to four sequential variants and model-dependent negatives. Weight notation such as `(sunlight:1.2)` passes through to the model. Interpretation and reproducibility vary. Estimates are per request, not quotes. Confirm current billing and terms before sending. Never retry a charged submission without checking provider history.
- **Settings → Characters** stores descriptions, the last 30 distinct successful prompt drafts, seed, style and a synthetic reference. Personal AI Horde image requests can use that reference. LoRA identifiers are stored for future compatible models. No selected adapter uploads LoRAs. Chat data is retained with CHAT_ENABLED off.
- **Photo → Video** and Extend take new, internally generated references. In Zero-cost mode you can choose Wan 2.2 on a private GPU. The default local effect records a silent four-second zoom with an optional caption on device. Open Local animation to choose a loop, push, pan or stationary lighting, 540p to 1080p, and 2 to 10 seconds. These controls also apply to uploaded stills in File Studio and animated text-to-photo jobs. Extend starts from the last frame and saves a new silent combination. Keep the app visible during recording. With an explicitly selected AI provider, Extend sends the last frame and preserves the provider clip if stitching fails. Animated still uses one image request and local camera effects. AI video is separate.
- **Queue** persists asynchronous Horde, fal.ai and Replicate jobs. Reopen Generate to check and collect results, or use Watch queue for a bounded foreground check without another submission. Auto-save when ready watches one free job every 15 seconds while Generate is visible and idle. It checks again on return. Reloading stops auto-save and preserves the queued job. Check live queue lists active models from the supported Horde set by estimated wait. Guest variants are sequential and stop if a slot remains occupied after the watch window. Transient polling failures back off. Submissions are never automatically rebilled. Direct synchronous requests cannot resume after the browser kills the tab. Results may expire.
- **Add File**, **Remix**, HD portrait and **Enhance** process local files without a media proxy. File Studio uses lighting keywords and creative effects such as Floral, Collage and Comic. Use Gallery → Enhance to create a new copy. A failed or undone preview leaves the source intact.
- **Gallery** searches prompts, tags, project and provider. It supports favorites, deletion, 24 results per page, page JSON export up to 24 MiB of raw assets, individual download and file sharing where the OS supports it. Downloads and Gallery exports are unencrypted. Do not confuse them with a vault backup.
- **Settings** includes storage estimates, vault export, updates, locking and wipe. Wipe removes both database names, the app caches and its scoped service worker. Close other open tabs first. Previously exported files and provider-side histories are independent.

## Strict $0 release

GitHub Pages and default builds lock Zero-cost mode on, including for imported or previously unlocked paid vaults. Existing keys stay encrypted and can be removed. The public release blocks network connections to credit-based generation hosts. Optional funded adapters are preserved in source and exercised with simulated responses in a separate test build. Only `dist` is published.

**For a private group** follow the [one to four member setup](SETUP.md#private-studio-for-up-to-four-members). GitHub Pages is public. A managed Pages Function authorizes hosted requests with independent invitations. Put the entire site behind access control if the static app must also be private.

**Free text drafts** are optional in the standalone edition. Under Settings select OpenRouter · Free prompt helper and save a personal free account key. Generate → Prompt helper checks the daily account balance and can send the current prompt to a free model for a standard scene description. Review before applying. Photos, saved profiles and the negative prompt are excluded. Free text requests do not purchase image or video inference.

## Zero-cost ledger

| Workflow | Operator | User |
|---|---|---|
| Device vault, editing, enhancement, download, local recording | $0 | Device compute, storage and bandwidth |
| AI Horde guest or personal key | $0 | Volunteer queue and kudos. Standalone defaults to standard filtering. When Spicy is on, text-only requests can explicitly select the fictional-adult queue. Managed text requests support a fictional adult queue. Guest results may be shared for dataset use |
| [OpenRouter free text](https://openrouter.ai/docs/api/reference/limits) | $0 | Free account required. Only `openrouter/free` with zero price caps. The account endpoint supplies the actual daily limit. No paid retries |
| Cloudflare Workers AI (managed only) | Workers Free only | Standard scenes only. Shared Neuron allowance with separate per-member submission caps |
| Pollinations Classic | $0 | Limited standard access. Verification or capacity restrictions can prevent browser requests |
| Authenticated Pollinations, Venice, fal.ai, Replicate and paid cloud video | $0 | BYOK or user-authorized account credits. Disabled in the release build |
| Hosting and CI | $0 within published free limits | No subscription required by the app |

Spicy mode and Zero-cost mode are independent. Spicy starts on for verified adults. A free route does not guarantee permission for adult content. No automatic fallback to a paid route. Free tiers often prohibit adult content. Paid access also requires an eligible model and compliance with provider rules. Local text-to-image WebGPU generation remains a stub.

Prices are estimates from the [Venice catalog](https://api.venice.ai/api/v1/models?type=image), [Pollinations](https://gen.pollinations.ai/docs), [fal.ai](https://fal.ai/models) and [Replicate](https://replicate.com/explore). They can change. Pollinations places prompts in request URLs. Never include private details. The authenticated connection uses OAuth with PKCE. No backend secret is bundled.

## Safety and privacy

Generation is for fictional or synthetic consenting adults only. No minors or age ambiguity, sexualized real people, undressing, coercion, intimate abuse, bestiality, extreme violence or impersonation. Consent and local normalized text checks run before generation. Keyword heuristics cannot recognize every language, identity or evasion. Provider moderation and terms still apply.

The app checks the combined scene, including the selected character description and style. Where supported, use **Negative prompt** for comma-separated exclusions. Simple exclusion labels are evaluated separately. Instructions and weighted expressions still receive safety checks. A rejection names the field and category without copying the prompt into the audit. Review saved descriptions under Settings → Characters. Spicy mode makes the fictional-adult text queue available on eligible Horde routes. Selecting that queue is a separate opt-in.

Device imports, shared photos, local edits, enhancement outputs and legacy media are ineligible for remote generation. Only new app-generated references can be sent. This is a provenance check, not biometric identification. No age estimation or face-count model is shipped. Keep real-person edits non-sexual and obtain permission. The protection circle is manual and stationary. No automatic face replacement or reconstruction.

Records in the character, session, asset, provider, job and audit stores use AES-GCM with a per-vault PBKDF2 salt. Store identifiers, the verifier, vault preferences and age result remain readable. The local audit retains blocked event type and timestamp, pruned on unlock and audit writes after 30 days. The service worker temporarily stages a shared file in Cache Storage until unlock. Other apps on the same origin share browser storage permissions. Use an isolated production origin. Do not publish private files or prompts in issue reports.

## Enhancement and licensing

| Component | Source and license | Use |
|---|---|---|
| Real-ESRGAN general x4v3 | [Official release](https://github.com/xinntao/Real-ESRGAN/releases/tag/v0.2.5.0), [BSD-3-Clause project license](public/models/LICENSE.txt) | Converted compact SRVGG network. No face model |
| ONNX Runtime Web | [MIT](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) | WebGPU with single-thread WASM fallback |
| Mediabunny | [MPL-2.0](https://github.com/Vanilagy/mediabunny) | WebCodecs decode and MP4 encoding |
| ffmpeg.wasm | [Wrapper and core licensing](https://ffmpegwasm.netlify.app/docs/faq/) | Local fallback. Wrapper MIT. FFmpeg and linked codecs including x264 have separate GPL obligations. Review distribution, source and patent requirements before commercial deployment |

To reproduce the model, install Python numpy and onnx, download the official realesr-general-x4v3.pth with SHA-256 8dc7edb9ac80ccdc30c3a5dca6616509367f05fbc184ad95b731f05bece96292 and run `python3 scripts/export.py /path/to/checkpoint.pth`. Keep the license with redistributions.

Photo processing uses padded 96-pixel tiles with overlap blending. 2× and 8× resample the 4× inference signal, not separate learned scales. The detail residual is bounded to 12 channel levels before tone adjustment. The protected center uses the resampled source. Sliders control smoothing, unsharp detail, contrast, exposure, dehaze and warmth. They cannot recover true lost detail. Maximum output 16 MP and 8192 pixels on either side. Large mobile jobs can be slow.

Silent video processing caps input at 30 seconds with a 1,800-frame output limit and 180 MiB. Target 1080p or 4K fits the original aspect inside a landscape or portrait frame. 6 Mbps output, temporal blending, optional FFmpeg stabilization and blended 60 fps interpolation. Actual codec support and memory vary. WebCodecs pauses when hidden and continues on visibility return. Closing the tab loses in-memory progress.

## Build and deployment

Use Node 22.18+ or 24. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npx playwright install chromium` and `npm run test:e2e`. The test runner starts its own preview. Set CHROMIUM_PATH to use a system browser. Playwright simulates provider responses and sharing, and processes local fixture media. Production source maps are disabled. The development server has no service worker.

Set VITE_CONTACT_EMAIL to an actual monitored reporting address. On GitHub Actions set the repository variable CONTACT_EMAIL. The configured public contact is used as the fallback. Never put a private key into a VITE_ variable.

Set APP_BASE to a slash-delimited path, default /. GITHUB_PAGES=true selects the existing project path. For the public source repository choose Settings → Pages → Source → GitHub Actions. Branch-based publishing can race the workflow and expose raw TypeScript. The Actions deployment job waits for active branch publishes, skips superseded revisions and excludes private repositories. Choose Actions as the sole source to prevent a temporary raw-source deployment.

### Private repository plan

Use Cloudflare Pages Free with the private repository or direct upload of dist. See [Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/), [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) and [current limits](https://developers.cloudflare.com/pages/platform/limits/). Checked limits include 500 builds/month, one concurrent build, 20-minute build timeout, 20,000 files and 25 MiB per file. The build splits the FFmpeg runtime to stay below this limit. Keep billing limits in place. Check the host's terms for the intended use. A private repository does not make the site private.

1. Before making the repository private, authorize the host for this repository only, or create a Direct Upload project. No domain purchase is needed.
2. Build with APP_BASE=/, Node 22.18+ and VITE_CONTACT_EMAIL. Use `npm ci && npm run lint && npm run typecheck && npm test && npm run build`. For direct upload also run Playwright before uploading dist. For Git integration require these smoke tests as a protected branch check before merging. No Worker or server is needed.
3. Check manifest, service worker, OAuth return path, offline reload and backup restore on the new HTTPS origin. Transfer each device's vault before retiring the previous URL. Do not switch until tested.

