# SpicyForge

**Mobile-first Spicy AI companion & visual creation platform for Android and iPhone.**

SpicyForge is a professional, local-first Progressive Web App built for adult-oriented AI expression. It combines private character-driven chat with text-to-image, image-to-image, and photo-to-video generation so users can turn ordinary ideas and photos into polished, high-tension Spicy visual assets—entirely on their own device.

Designed for creators, role-players, and visual storytellers who need consistent characters, adult-capable generation, and full data control. Complex multi-model workflows are simplified into an installable PWA: create persistent characters, chat with memory, generate images and short videos, extend clips, and keep everything in a private on-device gallery.

By keeping assets, API keys, and conversations on the user’s phone (with optional Bring-Your-Own-Key providers), SpicyForge avoids recurring operator fees. Online generation remains subject to provider policies and pricing. The result is a focused, installable tool that turns fragmented creative impulses into coherent Spicy content ready for personal use or further production.

---

### Short About (for profile / store description)

SpicyForge is a private, installable mobile PWA for adult AI companions and visual creation. Character chat, text-to-image, and photo-to-video—all local-first, encrypted, and under your control. Spicy by default. $0 operator cost. Android + iPhone.

---

## Core principles

- **Spicy content generation is mandatory / default** after 18+ attestation.
- **$0 operator cost**. Deploy free to GitHub Pages or Cloudflare Pages.
- All data, keys, characters and media stay on the device (IndexedDB + WebCrypto).
- Hard client-side safety blocks for prohibited categories before any network call.

## Features (current)

| Module | Status |
|--------|--------|
| 18+ Age gate + passphrase key vault | ✅ |
| Spicy mode (default ON) | ✅ |
| Provider key entry + ToS acknowledgment | ✅ |
| Text → Image (BYOK) | Pollinations, Venice, fal.ai, Replicate |
| Photo → Video | ✅ (UI + flow; requires i2v-capable key) |
| Character vault | ✅ |
| Per-character chat memory | ✅ |
| Gallery (search, favorites, export JSON) | ✅ |
| Local safety pre-flight | ✅ |
| PWA install + offline shell + Share Target meta | ✅ |
| Video extend / full WebCodecs stitch | 🚧 stub |
| Local WebGPU (Diffusers.js) | 🚧 stub |
| Streaming LLM chat adapter | 🚧 placeholder replies |

## Deploy to GitHub Pages

1. Repo is already configured for GitHub Actions.
2. Go to **Settings → Pages → Source** and select **GitHub Actions**.
3. The workflow builds with `GITHUB_PAGES=true` and publishes automatically.
4. Open `https://tajoor621.github.io/spicyforge/` on your phone → **Add to Home Screen**.

```bash
npm install
npm run dev
GITHUB_PAGES=true npm run build
```

## Zero-cost ledger

| Item | Cost |
|------|------|
| Hosting (GitHub Pages / Cloudflare Pages) | $0 |
| Optional CORS Worker | $0 (free tier) |
| Database / keys / gallery | $0 (on device) |
| Generation | User allowance or credits for AI. Local Remix is free. WebGPU is planned. |

## Safety & ToS

- Blocking age gate.
- Local keyword + heuristic hard blocks (minors, non-consensual, etc.).
- Provider ToS must be acknowledged when saving a key.
- Free tiers frequently ban adult content — use paid BYOK accounts that allow it.

## Next improvements

- Tune provider adapters to current adult-friendly APIs.
- Full WebCodecs video extend + stitch.
- Streaming chat model adapter.
- Real maskable icons + Share Target polish.

MIT. Generated media and API keys belong to the user.

## Offline HD studio

Open Generate → Remix · $0 → HD portrait. Choose a clearly adult, consenting subject, confirm permission, select a lighting template and tap the face in the preview. Adjust the radius to keep the tint outside that region. The circle is stationary, so allow room for motion in a clip. Natural HD leaves the entire frame untinted. Spicy mode adds Velvet dusk and Neon lounge.

- Photos retain their framing and export to PNG at up to 3840 pixels on the long edge. Select a limit at least as large as the original to avoid downsampling. Low resolution sources stay at their original size.
- Videos use browser recording, up to 1920 pixels on the long edge and 30 seconds, silent and re-encoded. Format and performance depend on the device. Keep the page visible.
- Assign project names in Gallery, filter by project, download, or use Share on supported phones. Only share with permission. Exports may contain sensitive material.
- The local studio uses Canvas effects, not identity recognition or generative AI. It does not reconstruct missing facial details. BYOK generation sends prompts and reference media to the provider and can incur charges. Only the stored API keys are encrypted by the vault.

Run the production preview at /spicyforge/ with GITHUB_PAGES=true. With Playwright and Chromium installed, run node tests/portrait.cjs and node tests/remix.cjs. Set TEST_VIDEO to a short local WebM to exercise video processing.

## Generate with Pollinations

1. Open Generate → Image or Text → Video. Type a prompt and tap Connect Pollinations · API key. You can also select Pollinations in Settings.
2. Read and accept the terms. Choose Connect Pollinations, sign in, review your budget and allow generation access. Use the same browser tab to return and unlock your vault. SpicyForge uses authorization code + PKCE. Only the resulting encrypted credential is saved in IndexedDB. No operator secret or account is bundled.
3. Confirm consent and submit. Check your account allowance first. Z-Image Turbo can use available Quest credits and may consume paid credit if enabled. The current catalog does not guarantee free generation. Safe filtering is requested. Prompts appear in provider URLs and may be logged or embedded in metadata.
4. Animated still creates a 4-second local zoom clip from one generated image. It costs one image request. AI video generates 5 seconds of silent Wan 2.2 Fast footage at 480p and requires separate paid confirmation. Photo → Video still requires a compatible fal.ai or Replicate key. Remix works offline without credits.
5. Classic is a limited, unauthenticated endpoint. It may reject browser requests for missing verification or capacity. No request automatically retries through a paid model. Reconnect in Settings if a key expires. Removing it locally does not revoke it at Pollinations.

Run node tests/prompt.cjs and node tests/pollinations.cjs against the Pages preview with Playwright and Chromium. OAuth and media responses are simulated. Set TEST_VIDEO to a short WebM to include the paid video confirmation test. See [authentication](https://github.com/pollinations/pollinations/blob/main/APIDOCS.md) and the live [image](https://gen.pollinations.ai/image/models) and [video](https://gen.pollinations.ai/video/models) catalogs.

## Free guest access and file workflows

Generate → Image or Text → Video → Animated still offers AI Horde guest access using its documented public anonymous key. No personal secret is bundled. This route requests standard filtered content only. Volunteer workers process prompts and anonymous results may be shared for dataset use. Do not send sensitive or intimate content. Wait times vary and may exceed an hour. If a job is queued, return to Generate → Check & save result after unlocking. Results can expire. Forget request removes the local record only.

For a personal key, open Settings → Add free AI Horde key → Get a free AI Horde key. Paste your own key, accept the terms and choose Encrypt & save. Personal photo edits send a 512 × 512 square WebP crop and prompt to AI Horde with sharing disabled. Browser WebP encoding support is required. Worker privacy cannot be guaranteed.

Generate → Add File opens a picture or video from your device. Choose picture, video or AI image edit and enter a prompt before generating. Local effects understand Warm, Gold, Moonlight, Natural and Neon, plus Floral or Collage for stills and Comic for photo animation. Local video edits are silent, up to 30 seconds. Picture output from a video uses its last frame. Local effects do not use an AI model. Gallery provides Download and Share on both pictures and videos. Where the native share sheet is unavailable, download first and share from Files.

Run node tests/files.cjs with the Chromium setup above. It uses simulated AI Horde responses and a simulated share sheet, actual downloads and real browser rendering. Supply TEST_VIDEO for video input cases.
