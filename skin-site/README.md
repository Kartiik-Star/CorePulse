# StatDeck Skins — Custom Overlay Builder & Gallery

**Design, preview, download, and share custom `.sdskin.json` HUD overlay skins for StatDeck v0.3 (Windows 10/11, macOS Apple Silicon & Intel, and Linux).**

- **Live Skins Site:** https://kartiik-star.github.io/StatDeck-Skins/
- **Main Desktop App (Win · Mac · Linux):** https://github.com/Kartiik-Star/StatDeck
- **Latest Desktop Downloads:** https://github.com/Kartiik-Star/StatDeck/releases/latest
- **Interactive Web Demo (Preview Only):** https://kartiik-star.github.io/StatDeck-Demo/ ([Repo](https://github.com/Kartiik-Star/StatDeck-Demo))
- **License:** MIT — **`Copyright (c) 2026 Kartiik`** ([`LICENSE`](./LICENSE))
- **Privacy:** **Zero data collection**, zero tracking, zero ads ([`PRIVACY.md`](./PRIVACY.md))

---

## What You Can Do Here

- **Browse 8 Ready-to-Use Skins:** `StatDeck Slate`, `Afterburner Amber`, `Clean Studio Light`, `Esports Emerald`, `Creator Graphite`, `Neon Cyan Edge`, `Cyberpunk Magenta`, and `Retro CRT Phosphor`.
- **Start from 6 Layout Templates:** `FPS Esports Bar`, `Streaming Compact Pill`, `Pro Workstation Grid`, `Thermal Monitor Card`, `Benchmark Lab Deck`, and `Minimalist Ticker`.
- **Customize Everything Live:** Choose from **36 hardware sensors** (CPU/GPU/VRAM, FPS/1% Low, frame times, RAM, NVMe, Wi-Fi ping), reorder sensors, adjust all 5 colors, font family, corner radius, padding, opacity, glow, backdrop blur, border style, and custom header label.
- **Download Immediately (No Account Needed):** Click **Download `.sdskin.json`** to use your skin right away on Windows, macOS, or Linux.
- **Editable Holiday Snow & Lights:** Click **❄ Snow & Lights** in the top bar to toggle or customize smooth falling snow (density, speed, wind drift, flake style/size), twinkling hanging string lights (`Classic`, `Warm Gold`, `Icy Blue`), and greeting text — auto-on in December and saved locally in your browser.
- **Safe by Design:** Skins are 100% declarative JSON (`"format": "statdeck-skin"`, `"schemaVersion": 1`). Zero scripts or executable code can ever run inside a skin.

---

## How to Use a Skin in StatDeck

1. Open **StatDeck** (or the [Live Web Demo](https://kartiik-star.github.io/StatDeck-Demo/)) and go to **Overlay Maker**.
2. Click **Import `.sdskin.json`** and choose any downloaded skin file.
3. Your live overlay updates immediately and stays stored locally on your own computer.

---

## Submitting a Skin to the Public Gallery

1. Build your skin in the live builder and click **Submit for Approval**.
2. Follow [`RULES.md`](./RULES.md) (clean hardware themes only — no NSFW, no hate speech, no spam or fake data).
3. Submit via **GitHub Issues** (uses `.github/ISSUE_TEMPLATE/skin-submission.yml` — passwordless & secure). Approved skins (`approved`) get added to `skins.js`.

---

## Privacy, MIT Credit & Supporting StatDeck

- **Zero Data Collection:** Nothing you design, preview, or download is tracked or sent anywhere.
- **MIT License (`Copyright (c) 2026 Kartiik`):** Free to use and modify; you are legally required to keep `Copyright (c) 2026 Kartiik` and the MIT license notice in copies or substantial portions of the code.
- **Help Qualify for Code Signing:** If StatDeck or these skins help you, please **share this project and [give StatDeck a Star on GitHub](https://github.com/Kartiik-Star/StatDeck)** so we can qualify for free SignPath Foundation code signing!

---

<details>
<summary><strong>For Maintainers: Hosting & Moderation Setup</strong></summary>

1. Upload all files in this directory (including `.github/workflows/deploy-pages.yml` and `.github/ISSUE_TEMPLATE/skin-submission.yml`) to `Kartiik-Star/StatDeck-Skins`.
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions** (or **Deploy from a branch → `main` → `/ (root)`**).
3. Create 4 issue labels in **Issues → Labels**: `pending-review`, `on-hold`, `approved`, `rejected`.
4. Never store private passwords or secrets inside `config.js`.

</details>
