# SpicyForge

**Mobile-first (Android + iPhone) Progressive Web App**  
Local-first Spicy AI companion · Character vault · Chat · Text-to-image · Photo→Video · Gallery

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

1. This repo is already set up for GitHub Actions Pages.
2. Go to **Settings → Pages → Source** and choose **GitHub Actions**.
3. The workflow builds with `GITHUB_PAGES=true` and publishes automatically on push to `main`.
4. On your phone open `https://tajoor621.github.io/spicyforge/` → **Add to Home Screen**.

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

MIT. Generated media and API keys belong to the user.
