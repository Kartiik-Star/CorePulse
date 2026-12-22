# CorePulse v0.3

**Free, open-source, privacy-first hardware monitor, benchmark suite, stress tester, and customizable overlay studio for Windows 11, macOS (Apple Silicon & Intel), and Linux.**

- **License:** MIT (`Copyright (c) 2026 Kartiik`)
- **Price:** 100% Free Forever — no paywalls, no accounts, no ads, **zero telemetry / data collection**
- **Main Repository:** https://github.com/Kartiik-Star/CorePulse
- **Web Demo (Demo Only):** https://kartiik-star.github.io/CorePulse-Demo/ (Repo: https://github.com/Kartiik-Star/CorePulse-Demo)
- **Skins Gallery & Builder:** https://kartiik-star.github.io/CorePulse-Skins/ (Repo: https://github.com/Kartiik-Star/CorePulse-Skins)
- **Versioning:** `v0.1` (legacy Windows release), `v0.2` (Windows WPF release), **`v0.3`** (cross-platform unified studio)

---

## Web Demo vs Native Desktop App

> **Important:** The hosted browser site (`public/demo-site/` / GitHub Pages demo) is **strictly for demo & preview purposes**.

| Capability | Web Demo (Browser) | Native Desktop App (Tauri 2 + Rust) |
| :--- | :--- | :--- |
| CPU / FPU / JS / Multi-Core Compute Tests | Real in-browser execution | Native multi-threaded CPU scoring |
| 3D GPU Shader Benchmark | Real WebGL2 GLSL raymarcher | Native GPU shader & DX12/Vulkan/Metal |
| RAM Bandwidth & Latency Test | Real 32 MB typed-array timing | Direct physical RAM & SPD timings |
| SSD / Storage Speed Test | Real OPFS / IndexedDB sandbox test | Raw NVMe / SATA sequential & QD32 IOPS |
| Wi-Fi / Network Speed Test | Same-origin RTT, jitter & throughput | Dedicated WAN download/upload tests |
| CPU / GPU / VRM / NVMe Temperatures | Simulated hardware rig presets | Real kernel/driver sensor APIs |
| Transparent Always-on-Top Overlay | Interactive HUD preview | Borderless OS window + LAN phone HUD |
| PDF Benchmark Report (CorePulse Logo) | 100% local, zero watermark | 100% local, zero watermark |
| Custom Skins (`.cpskin.json`) | Full Skin Studio + Import/Export | Shared skin format across all OS targets |

---

## Cross-Platform Support (v0.3 Target Matrix)

Built with **Tauri 2 + Rust** driving one unified React frontend across GitHub Actions (`windows-latest`, `macos-latest`, `ubuntu-22.04`):

- **Windows 10 / 11 (x64 / ARM64):** `.exe` / `.msi` · NVML, ADL/ADLX, IGCL, PDH, WMI
- **macOS Apple Silicon (M1–M4, macOS 13+):** `.dmg` (`aarch64-apple-darwin`) · IOKit, IOReport, SMC (read-only)
- **macOS Intel (x86_64, macOS 12+):** `.dmg` (`x86_64-apple-darwin`) · AppleSMC, IOKit, PECI (read-only)
- **Linux (Ubuntu, Fedora, Arch, SteamOS):** `.AppImage` / `.deb` / `.rpm` · `sysfs hwmon`, NVML, `amdgpu`, `smartctl`

---

## Key Features

### 1. Full Test Mode & Real Diagnostics
- **CPU Suite:** Integer & prime sieve, Float64 dense matrix multiply, JS engine throughput, and inline Web Worker multi-core scaling.
- **GPU Suite:** Real-time WebGL2 GLSL raymarcher (with Canvas2D fallback) plus 3D torus knot test (`720p–4K`).
- **RAM Speed Test:** Real sequential read, write, copy (`GB/s`), and pointer-chase latency (`ns`).
- **SSD / Storage Speed Test:** Real 16 MB sequential write/read (`MB/s`) and 4K random IOPS via OPFS (with IndexedDB fallback and honest sandbox labeling).
- **Wi-Fi / Network Speed Test:** Same-origin RTT ping, jitter (`ms`), and throughput probe without third-party trackers.
- **Stress Tester:** `CPU Math`, `GPU 3D Shader`, real `RAM Checksum` verification, and `PSU Max Load`.

### 2. Published Benchmark Rankings & Deterministic PC Classifier (Zero AI)
- Built-in reference database compiled from **Cinebench 2024**, **Geekbench 6**, and **3DMark Time Spy Graphics** stock review averages (Apple Silicon DX12 scores are honestly marked `N/A (Metal)`).
- Pure rule-based algorithm (zero AI/LLM calls) calculates:
  - Overall score (`/1,000`), Grade (`S+`–`D`), and **True Power** tier
  - Closest **Intel**, **AMD**, and **NVIDIA** equivalents side-by-side
  - **What This PC Is Best At** and **What It Is Not Good At / Watch Out For**
  - **Published Rigs Ranked Below Yours** ("Rigs It Beats") and next upgrade tier
  - Rule-based **Game FPS Estimator** (`1080p Esports`, `1440p AAA`, `4K Ultra`)
  - Estimated load wattage, recommended **PSU headroom**, and annual power cost estimate

### 3. Watermark-Free PDF Report Export
- One-click client-side PDF export (`CorePulse-v0.3-Report-YYYY-MM-DD.pdf`) featuring the **CorePulse logo** clearly in the header with **zero watermarks**, all benchmark/I/O scores, Intel/AMD/NVIDIA alternatives, strengths & weak spots, rigs beaten, FPS/PSU guidance, and upgrade insights.

### 4. Built-In Safe Overlay Studio (36 Sensors) + Custom Skins (`.cpskin.json`)
- **36 selectable sensors** across CPU, GPU/VRAM, Frame Pacing, Memory/Bus, and System/Cooling/I/O.
- **7 layouts:** `Stacked`, `Pro Grid Deck`, `Top Bar`, `Esports Ticker`, `Corner Mini`, `Graph + Stats`, and `Compact Pill`.
- **Built-In Safe Overlay vs External RTSS:** Ships with its own zero-injection borderless desktop bar and second-screen/phone LAN HUD (no external download required). Optional RivaTuner Statistics Server (RTSS) integration requires downloading RTSS separately from Guru3D (not bundled).
- **MSI Afterburner-Style Skin Engine (`.cpskin.json`):** Declarative, pure-JSON skin format with 8 starter skins (`CorePulse Slate`, `Afterburner Amber`, `Clean Studio Light`, `Esports Emerald`, `Creator Graphite`, `Neon Cyan Edge`, `Cyberpunk Magenta`, `Retro CRT Phosphor`), live color/header/font/glow/blur editor, safe import/export, and strict validation (no scripts or HTML allowed).

---

## Community Skin Website (`CorePulse-Skins`)

Hosted live at **https://kartiik-star.github.io/CorePulse-Skins/** (source included in `skin-site/` and repo `https://github.com/Kartiik-Star/CorePulse-Skins`):
1. Includes **6 layout-accurate templates**, **8 ready-made skins**, and a live 36-sensor draggable builder exporting `.cpskin.json` files instantly.
2. Uses the exact declarative format (`"format": "corepulse-skin"`, `"schemaVersion": 1`) with hex colors, fonts, border style, blur, glow, opacity, header label, and layout ID.
3. Because skins contain **zero executable code**, users can safely download, share, and import them across Windows, macOS, and Linux, while community gallery submissions are moderated via passwordless **GitHub Issues** (`pending-review`, `on-hold`, `approved`, `rejected`) enforcing `RULES.md`.

---

## Code Signing Status (SignPath Foundation)

CorePulse applied to **[SignPath Foundation](https://signpath.org/)** for free open-source code signing. The initial application was **declined because the project is brand-new and does not yet have enough active users/notability**.

- Once CorePulse grows its community and active user base, the maintainer **will re-apply to SignPath Foundation**.
- Until signed builds are approved, Windows SmartScreen and macOS Gatekeeper may show an "Unknown Publisher / Unidentified Developer" prompt.
- **How to stay safe:** Download installers **only** from official [GitHub Releases](https://github.com/Kartiik-Star/CorePulse/releases), verify the published **SHA-256 checksum**, or inspect the full open-source code and build locally.

---

## Privacy & About the Creator

- **I Do Not Collect Any Data:** Zero telemetry, zero analytics, zero crash reporters, zero ads, zero accounts, and zero tracking.
- **100% Local:** Benchmark histories, custom skins, settings, and PDF reports are generated and stored strictly on your own device. See [`PRIVACY.md`](./PRIVACY.md) for full details.
- **Anti-Cheat Safety:** Read-only sensor design with zero game DLL injection, zero Present hooks, and locked hardware writes in Safe Mode. (No third-party tool can guarantee publisher anti-cheat policies, so read-only Safe Mode stays ON by default.)
- **Built by a Tech Lover:** I am just a tech lover who builds free, open-source software to make people's lives easier — no paywalls, ever.

### Love CorePulse? Help It Grow!
If CorePulse helps you, please **share this project and [give it a Star on GitHub](https://github.com/Kartiik-Star/CorePulse)**! Every star and share helps prove active community interest so CorePulse can qualify for **free SignPath Foundation code signing** (removing Windows SmartScreen warnings) and keep improving for everyone.

---

## Local Development

```bash
npm install
npm run dev      # Start dev server on http://localhost:3000
npm run lint     # Type-check with tsc --noEmit
npm run build    # Production web build (dist/)
npx tsx --test src/utils/*.test.ts  # Run pure logic unit tests
```
