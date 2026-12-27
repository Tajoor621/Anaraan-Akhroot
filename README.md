# SpicyForge

**Mobile-first (Android + iPhone) Progressive Web App**  
Local-first Spicy AI companion · Character vault · Chat · Text-to-image · Photo→Video · Gallery

- **Spicy content generation is mandatory / default** after 18+ attestation.
- **$0 operator cost**. Deploy free to GitHub Pages or Cloudflare Pages.
- IndexedDB stores the library on device. Generation sends the prompt, reference media and authorization directly to the chosen provider.
- Hard client-side safety blocks for prohibited categories before any network call.

## Features (current)

| Module | Status |
|--------|--------|
| 18+ Age gate + passphrase key vault | ✅ |
| Spicy mode (default ON) | ✅ |
| Provider key entry + ToS acknowledgment | ✅ |
| Text → Image (BYOK) | Venice, fal.ai, Replicate |
| Photo → Video | fal.ai or Replicate with browser API access |
| Character vault | ✅ |
| Per-character chat memory | ✅ |
| Gallery (search, favorites, export JSON) | ✅ |
| Local safety pre-flight | ✅ |
| PWA install + offline shell + Share Target meta | ✅ |
| Video extend | Canvas + MediaRecorder, silent output |
| Local WebGPU (Diffusers.js) | 🚧 stub |
| Streaming LLM chat adapter | 🚧 placeholder replies |

## Deploy to GitHub Pages

1. This repo is already set up for GitHub Actions Pages.
2. Go to **Settings → Pages → Source** and choose **GitHub Actions**.
3. The workflow builds with `GITHUB_PAGES=true` and publishes automatically on push to `main`.
4. On your phone open `https://tajoor621.github.io/spicyforge/` → **Add to Home Screen**.

```bash
npm ci
npm run dev
GITHUB_PAGES=true npm run build
```

## Zero-cost ledger

| Item | Cost |
|------|------|
| Hosting (GitHub Pages / Cloudflare Pages) | $0 |
| Optional CORS Worker | $0 (free tier) |
| Database / keys / gallery | $0 (on device) |
| Generation | Paid by user’s own API keys (WebGPU is planned) |

## Safety & ToS

- Blocking age gate.
- Local keyword + heuristic hard blocks (minors, non-consensual, etc.).
- Provider ToS must be acknowledged when saving a key.
- Free tiers frequently ban adult content — use paid BYOK accounts that allow it.

MIT. Generated media and API keys belong to the user.

## Mobile operation

Open the URL online once and let the service worker install. Use Chrome’s Install app on Android or Safari’s Share → Add to Home Screen on iPhone. Offline access covers the shell, vault, local chat and gallery. Network generation requires a compatible account, model, credits and browser CORS support for both API and output downloads. There is no relay. Keep the window open. Visibility changes resume polling within a session, but closing or reloading loses the job handle. Check the provider dashboard before retrying a charged request.

Use Settings to accept provider terms and store a key. Review the selected model’s policy before generation. Paid access alone does not grant adult content rights. Spicy mode selects the Venice model and safe mode setting. Other adapters retain provider defaults. Edit Venice endpoint and payload in src/lib/providers/venice.ts and queue model paths in remote.ts. No provider policy override is guaranteed.

On supporting installed Android browsers, share a JPEG, PNG or WebP into Photo → Video. A temporary local Cache Storage entry holds the latest share until unlock. On iOS choose a file in the app. Extend uses the last frame and records both clips in real time without sound. Device codecs, memory and autoplay restrictions can prevent stitching. The individual clips remain available. Gallery JSON includes base64 media, so filter large exports first.

Only provider secrets are encrypted at rest. The passphrase cannot be reset without wiping data. Chat drafts include recent messages for review. The append-only audit records local blocked prompt snippets and is cleared by a full wipe. Device owners can modify browser storage. Keyword checks and attestations cannot independently verify identity, consent, age or image contents. Replace the reporting placeholder before public operation.

## Smoke test

Run the Pages build and start `GITHUB_PAGES=true npm run preview`. With Playwright and Chromium installed, run `node tests/mobile.cjs`. Set CHROMIUM_PATH for a system browser and TEST_VIDEO to a short local WebM file to include video extension. The test mocks provider requests.

## $0 Remix workflow

Choose Generate → Remix · $0, select a consenting adult or fictional adult photo, confirm consent, choose an effect and save to Gallery. Tap Download on an individual result or Remix on a saved image. No API key, remote processing, tokens or model downloads are needed. Spicy mode selects the After dark palette. Switch it off for Golden hour.

- Floral sticker creates a transparent square PNG with a circular crop and petal border.
- Fashion collage combines three crops of one photo into a vertical print.
- Comic video applies ink edges, halftones, color quantization and animated speed lines.
- Live photo records a slow zoom and moving lights.

Videos are four-second silent canvas recordings in a browser-selected format. Keep the page visible. These are local effects, not AI synthesis or subject motion. The existing AI modes still use provider credits. The design follows the public feature descriptions of [AI Siren](https://play.google.com/store/apps/details?id=com.zdtqsx.siren). No private or subscription features were verified.

Run `node tests/remix.cjs` with the smoke test prerequisites to exercise all effects offline.
