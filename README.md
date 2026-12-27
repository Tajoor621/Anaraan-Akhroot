# SpicyForge

**Mobile-first Spicy AI companion & visual creation platform for Android and iPhone.**

SpicyForge is a professional, local-first Progressive Web App built for adult-oriented AI expression. It combines private character-driven chat with text-to-image, image-to-image, and photo-to-video generation so users can turn ordinary ideas and photos into polished, high-tension Spicy visual assets—entirely on their own device.

Designed for creators, role-players, and visual storytellers who need consistent characters, adult-capable generation, and full data control. Complex multi-model workflows are simplified into an installable PWA: create persistent characters, chat with memory, generate images and short videos, extend clips, and keep everything in a private on-device gallery.

By keeping assets, API keys, and conversations on the user’s phone (with optional Bring-Your-Own-Key providers), SpicyForge removes cloud dependence, recurring platform fees, and the content filters that limit adult creative work. The result is a focused, installable tool that turns fragmented creative impulses into coherent Spicy content ready for personal use or further production.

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
| Text → Image (BYOK) | ✅ (adapter skeleton – tune endpoint to your provider) |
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
| Generation | Paid by user’s own API keys or local WebGPU |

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

## Pollinations Classic

Choose Generate → Image → Free · Pollinations Classic (no key). Review the provider terms and confirm consent before sending. Classic uses the online image.pollinations.ai endpoint at 768 × 768 by default. No account, operator token or paid fallback is configured. Capacity is limited. The separate gen.pollinations.ai endpoint requires authentication.

Prompts are sent in the request URL and may be logged or embedded in image metadata. Avoid sensitive details. The app requests private and safe processing even in Spicy mode. Provider policies and filtering apply. For offline effects use Remix instead. Run node tests/pollinations.cjs with the Chromium preview setup above to test the integration with simulated responses.
