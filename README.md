# StatDeck v0.3

**Free, open-source, privacy-first hardware monitor, benchmark suite, stress tester, and skinnable overlay studio for Windows 10/11, macOS (Apple Silicon & Intel), and Linux.**

- **License:** MIT — **`Copyright (c) 2026 Kartiik`** *(free to use, modify, and share; credit notice is legally required)*
- **Price:** 100% Free Forever — no paywalls, no accounts, no ads, **zero data collection**
- **Main Repository:** https://github.com/Kartiik-Star/StatDeck
- **Latest Downloads:** https://github.com/Kartiik-Star/StatDeck/releases/latest
- **Interactive Web Demo (Preview Only):** https://kartiik-star.github.io/StatDeck-Demo/ ([Repo](https://github.com/Kartiik-Star/StatDeck-Demo))
- **Community Skins Gallery & Builder:** https://kartiik-star.github.io/StatDeck-Skins/ ([Repo](https://github.com/Kartiik-Star/StatDeck-Skins))

---

## Which File Should You Download?

Open [**GitHub Releases**](https://github.com/Kartiik-Star/StatDeck/releases/latest) and pick the file for your computer:

| File | Operating System | Best For |
| :--- | :--- | :--- |
| **`StatDeck-Multi.exe`** *(recommended)* | **Windows 10 / 11 (x64)** | **All-in-one Install, Update, Repair & Uninstall** (2 folders only: `C:\Program Files\StatDeck` + `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`) |
| `StatDeck_0.3.0_x64-setup.exe` | Windows 10 / 11 (x64) | Same NSIS all-in-one installer as `StatDeck-Multi.exe` |
| `StatDeck_0.3.0_x64_en-US.msi` | Windows 10 / 11 (x64) | IT / enterprise / silent deployment package *(most home users should pick `StatDeck-Multi.exe` instead)* |
| **`StatDeck_0.3.0_aarch64.dmg`** | **macOS Apple Silicon (M1 / M2 / M3 / M4)** | Native Apple Silicon build — macOS 13+ |
| **`StatDeck_0.3.0_x64.dmg`** | **macOS Intel (x86_64)** | Native Intel MacBook / iMac build — macOS 12+ |
| **`StatDeck_0.3.0_amd64.AppImage`** *(best for all distros)* | **Linux (Any Distro / SteamOS / Arch)** | Portable single file — works on almost every Linux distro (`chmod +x` then run) |
| `StatDeck_0.3.0_amd64.deb` | Linux (Ubuntu / Debian / Mint / Pop!\_OS) | Native package (`sudo apt install ./StatDeck_0.3.0_amd64.deb`) |
| `StatDeck-0.3.0-1.x86_64.rpm` | Linux (Fedora / openSUSE / RHEL) | Native package (`sudo dnf install ./StatDeck-0.3.0-1.x86_64.rpm`) |

> **What is `.msi`?**  
> An `.msi` (Microsoft Installer) file is mainly used by IT admins, schools, and offices to deploy apps silently across many PCs. For normal Windows home users, **`StatDeck-Multi.exe`** is easier and gives you the full version-aware Install / Update / Repair / Uninstall experience.

---

## Clean 2-Folder Install, Update, Repair & Uninstall

StatDeck is designed to stay neat and leave **no scattered junk files** on your computer — strictly **2 folders only**:

| OS | Folder 1 (App Program Files) | Folder 2 (Your Settings, Skins & Cache) |
| :--- | :--- | :--- |
| **Windows** | `C:\Program Files\StatDeck` | `%LOCALAPPDATA%\io.github.kartiikstar.statdeck` |
| **macOS** | `/Applications/StatDeck.app` | `~/Library/Application Support/io.github.kartiikstar.statdeck` |
| **Linux** | `/usr/bin/statdeck` *(or your `.AppImage`)* | `~/.local/share/io.github.kartiikstar.statdeck` |

### How `StatDeck-Multi.exe` Works (Windows)
- **Not installed yet:** Installs cleanly into `C:\Program Files\StatDeck` + `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`.
- **Older version installed:** Automatically detects the older version and asks **“Update StatDeck now?”** — replaces the app files while **keeping your saved settings, layouts, and skins**.
- **Same version installed:** Offers **Repair / Reinstall** (keeps settings & skins) or **Uninstall**.
- **Newer version installed:** Warns you before downgrading.
- **Uninstalling:** Always asks clearly:
  - **YES — Complete Uninstall:** Deletes **both folders**, shortcuts, legacy data, and registry keys *(zero leftovers)*.
  - **NO — App Files Only:** Removes the app binaries only and **keeps all your saved settings, skins, and history safe**.
- Optional PowerShell helper: `scripts/StatDeck-Repair-Uninstall.ps1` (also attached on GitHub Releases).

### macOS & Linux Cleanup Helpers
- **macOS:** Drag `StatDeck.app` into Applications to install/update. Use `uninstall-macos.sh` (from `src-tauri/scripts/` or Releases) to choose **Keep Settings**, **Complete Delete**, or **Repair / Clear Cache**.
- **Linux:** Run the `.AppImage` directly (or install `.deb` / `.rpm`). Use `uninstall-linux.sh` to choose **Keep Settings**, **Complete Delete**, or **Repair / Clear Cache**.

---

## Web Demo vs Native Desktop App

> **Important:** The hosted browser site (**https://kartiik-star.github.io/StatDeck-Demo/**) is **strictly for demo and preview purposes**. Browsers block low-level hardware sensor drivers, so use the native desktop app for real temperatures, clocks, fan RPMs, and raw NVMe IOPS.

| Capability | Web Demo (Browser) | Native Desktop App (Tauri 2 + Rust) |
| :--- | :--- | :--- |
| CPU / FPU / JS / Multi-Core Tests | Real in-browser execution | Native multi-threaded CPU scoring |
| 3D GPU Shader Benchmark | Real WebGL2 GLSL raymarcher | Native GPU shader telemetry |
| RAM Bandwidth & Latency Test | Real 32 MB typed-array timing | Direct physical RAM & system metrics |
| SSD / Storage Speed Test | Real OPFS / IndexedDB sandbox | Local disk volumes & live I/O |
| Wi-Fi / Network Speed Test | Same-origin RTT, jitter & throughput | Live interface RX/TX + probes |
| CPU / GPU / System Sensors | Preset preview rigs | Real OS/kernel sensor APIs (zero simulator) |
| Always-on-Top Overlay | Interactive HUD preview | Native borderless OS window + LAN HUD |
| PDF Benchmark Report | 100% local, zero watermark | 100% local, zero watermark |
| Custom Skins (`.sdskin.json`) | Full Skin Studio + Import/Export | Shared skin format across Win / Mac / Linux |

---

## Key Features

- **Real Diagnostics & Benchmarks:** Multi-core CPU math, WebGL2 3D GPU shader raymarcher, RAM read/write/latency, OPFS/IndexedDB SSD speed & IOPS, Wi-Fi RTT/jitter/throughput, and stress testing (`CPU Math`, `GPU 3D`, `RAM Checksum`, `PSU Load`).
- **Deterministic PC Grading (Zero AI):** Overall score (`/1,000`), Grade (`S+`–`D`), closest **Intel / AMD / NVIDIA** equivalents, **Best At / Watch Out For**, rigs ranked below yours, estimated game FPS (`1080p` / `1440p` / `4K`), and PSU headroom.
- **Watermark-Free PDF Export:** Clean local PDF report with the **StatDeck logo** and zero watermarks.
- **Overlay Maker & Custom Skins (`.sdskin.json`):** 36 sensors, 7 layouts, 8 starter skins, 6 templates, live editor, and pure-JSON validation (zero scripts allowed). Design or download skins anytime at **https://kartiik-star.github.io/StatDeck-Skins/**.
- **Editable Holiday Snow & Lights:** Smooth falling snow, twinkling hanging string lights (`Classic`, `Warm Gold`, `Icy Blue`), seasonal backdrop tint, and editable greeting — auto-on in December or toggleable anytime in **StatDeck**, **StatDeck-Demo**, and **StatDeck-Skins**.
- **Anti-Cheat Safe by Default:** Read-only `Safe Mode ON` — zero game DLL injection, zero DirectX/Vulkan Present hooks, zero game memory reads.

---

## Privacy Guarantee (Zero Data Collection)

- **I do not collect any data.** No telemetry, no analytics, no crash reporters, no tracking cookies, no ads, and no accounts.
- All sensor data, benchmarks, custom skins, settings, and PDF reports stay **100% locally on your own device**.
- Full policy: [`PRIVACY.md`](./PRIVACY.md)

---

## Windows SmartScreen, Antivirus & SignPath Code Signing

StatDeck applied to **[SignPath Foundation](https://signpath.org/)** for free open-source code signing. The initial request was declined only because the project is brand-new without enough active users yet.

- Until signed builds are approved, Windows SmartScreen, antivirus scanners (such as AVG CyberCapture), or macOS Gatekeeper may warn about an **"Unknown Publisher / Unidentified Developer"** or temporarily scan new installers.
- **How to stay safe:** Download **only** from official [GitHub Releases](https://github.com/Kartiik-Star/StatDeck/releases), check the source code right here, or build it yourself locally.

### Love StatDeck? Please Support & Star!
I am a tech lover building free, open-source tools to make life easier — no paywalls, ever. If StatDeck helped you:
1. **[Give StatDeck a Star on GitHub](https://github.com/Kartiik-Star/StatDeck)**
2. **Share it with friends, gamers, and tech communities**

Every star and share helps prove real community interest so StatDeck can qualify for **free SignPath code signing** (removing Windows SmartScreen/antivirus warnings for everyone).

---

## License & Mandatory Credit (MIT License)

```text
MIT License — Copyright (c) 2026 Kartiik
```

You are welcome to use, study, modify, and build your own projects using StatDeck's code. **However, under the MIT License you are legally required to keep the copyright and permission notice (`Copyright (c) 2026 Kartiik`) and give proper credit** in all copies or substantial portions of the software. See [`LICENSE`](./LICENSE) for the full legal text.

---

## Local Development

```bash
npm install
npm run dev                         # Start dev server on http://localhost:3000
npm run lint                        # Type-check with tsc --noEmit
npm run build                       # Production web build (dist/)
npx tsx --test src/utils/*.test.ts  # Run pure logic unit tests
```
