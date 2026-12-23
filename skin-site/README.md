# CorePulse Skins — Custom Overlay Builder & Gallery

**Design, preview, download, and share custom `.cpskin.json` HUD overlay skins for CorePulse v0.3 (Windows 11, macOS, and Linux).**

- **Live Skins Site:** https://kartiik-star.github.io/CorePulse-Skins/
- **Main Desktop App (Win · Mac · Linux):** https://github.com/Kartiik-Star/CorePulse
- **Interactive Web Demo:** https://kartiik-star.github.io/CorePulse-Demo/ (Repo: https://github.com/Kartiik-Star/CorePulse-Demo)
- **License:** MIT (`Copyright (c) 2026 Kartiik`) — see [`LICENSE`](./LICENSE)
- **Privacy:** **Zero data collection**, zero tracking, zero ads — see [`PRIVACY.md`](./PRIVACY.md)

---

## What You Can Do Here

- **Browse 8 Ready-to-Use Skins:** Download `CorePulse Slate`, `Afterburner Amber`, `Clean Studio Light`, `Esports Emerald`, `Creator Graphite`, `Neon Cyan Edge`, `Cyberpunk Magenta`, and `Retro CRT Phosphor`.
- **Start from 6 Layout Templates:** `FPS Esports Bar`, `Streaming Compact Pill`, `Pro Workstation Grid`, `Thermal Monitor Card`, `Benchmark Lab Deck`, and `Minimalist Ticker`.
- **Customize Everything Live:** Pick from **36 hardware sensors** (CPU/GPU/VRAM, FPS/1% Low, frame times, RAM, NVMe, Wi-Fi ping), reorder sensors, change all 5 colors, font family, corner radius, padding, opacity, glow, backdrop blur, border style, and custom header label.
- **Download Immediately (Zero Wait):** Click **Download `.cpskin.json`** to use your skin right away on your own PC — no account and no approval needed.
- **Editable Holiday Snow & Lights:** Click **❄ Snow & Lights** in the top bar to toggle or customize smooth falling snow (density, speed, wind drift, flake style/size), twinkling string lights (`Classic`, `Warm Gold`, `Icy Blue`), and greeting text — auto-on in December.
- **Safe by Design:** Skins are 100% declarative JSON (`"format": "corepulse-skin"`, `"schemaVersion": 1`). Zero scripts or executable code can ever run inside a skin.

---

## How to Use a Skin in CorePulse

1. Open CorePulse (or the [Live Web Demo](https://kartiik-star.github.io/CorePulse-Demo/)) and go to **Overlay Maker**.
2. Click **Import `.cpskin.json`** and pick any downloaded skin file.
3. Your live overlay updates immediately and saves locally on your own device.

---

## Submitting a Skin to the Public Gallery

Want your skin featured for everyone on the site?
1. Build your skin in the live builder and click **Submit for Approval**.
2. Make sure it follows [`RULES.md`](./RULES.md) (clean hardware themes only — no NSFW, no suggestive/weird anime themes, no racism or hate speech, no spam or fake data).
3. Submit via **GitHub Issues** (uses `.github/ISSUE_TEMPLATE/skin-submission.yml` — **passwordless & secure**). Approved skins (`approved`) get added to `skins.js`; others may be marked `on-hold` or `rejected` with feedback.

---

## Privacy, Code Signing & Creator Note

- **Zero Data Collection:** Built by a tech lover making free, open-source tools to make life easier for gamers, creators, and everyday PC users. Nothing you build or view is tracked or sent anywhere.
- **Support Free Code Signing:** CorePulse's initial SignPath Foundation application was declined because the project is still brand-new. If CorePulse or these skins help you, please **share the project and [give CorePulse a Star on GitHub](https://github.com/Kartiik-Star/CorePulse)** so we can qualify for free open-source code signing!

---

<details>
<summary><strong>For Maintainers: Hosting & Moderation Setup</strong></summary>

1. Upload all files in this directory (including `.github/workflows/deploy-pages.yml` and `.github/ISSUE_TEMPLATE/skin-submission.yml`) to `Kartiik-Star/CorePulse-Skins`.
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions** (or **Deploy from a branch → `main` → `/ (root)`**).
3. Create 4 issue labels in **Issues → Labels**: `pending-review`, `on-hold`, `approved`, `rejected`.
4. *(Optional)* Deploy `worker.js` to Cloudflare Workers with KV `SKINS_KV` and server-side Secrets if you ever want an optional Worker moderation endpoint instead of GitHub Issues. Never put real passwords inside `config.js`.

</details>
