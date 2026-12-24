# StatDeck v0.3 — Official Cross-Platform Release (Windows · macOS · Linux)

**Free, open-source, privacy-first hardware monitor, benchmark suite, stress tester, and customizable overlay studio.**  
**MIT License · `Copyright (c) 2026 Kartiik` · Zero Data Collection · Zero Ads · Zero Paywalls**

> **Name Change Notice:** This project has been renamed from **CorePulse** to **StatDeck** starting with **`v0.3`** to give it a cleaner, more distinctive identity across Windows, macOS, and Linux.

---

## Download the Right File for Your Computer

| File | Operating System | What It Is / Which One to Pick |
| :--- | :--- | :--- |
| **`StatDeck-Multi.exe`** *(Recommended)* | **Windows 10 / 11 (x64)** | **All-in-one Setup Manager** — Install, auto-detect Updates, Repair, or Uninstall (2 folders only: `Program Files\StatDeck` + `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`) |
| `StatDeck_0.3.0_x64-setup.exe` | Windows 10 / 11 (x64) | Same NSIS all-in-one installer as `StatDeck-Multi.exe` |
| `StatDeck_0.3.0_x64_en-US.msi` | Windows 10 / 11 (x64) | Microsoft Installer package for IT / enterprise / silent deployments *(home users: pick `StatDeck-Multi.exe`)* |
| **`StatDeck_0.3.0_aarch64.dmg`** | **macOS Apple Silicon (M1–M4)** | Native ARM64 installer for Apple Silicon Macs (macOS 13+) |
| **`StatDeck_0.3.0_x64.dmg`** | **macOS Intel (x86_64)** | Native Intel installer for Intel MacBooks / iMacs (macOS 12+) |
| **`StatDeck_0.3.0_amd64.AppImage`** *(Best for Linux)* | **Linux (All Distros / SteamOS / Arch)** | Portable single file — works on almost every Linux distro (`chmod +x` then launch) |
| `StatDeck_0.3.0_amd64.deb` | Linux (Ubuntu / Debian / Mint / Pop!\_OS) | Native `.deb` package (`sudo apt install ./StatDeck_0.3.0_amd64.deb`) |
| `StatDeck-0.3.0-1.x86_64.rpm` | Linux (Fedora / openSUSE / RHEL) | Native `.rpm` package (`sudo dnf install ./StatDeck-0.3.0-1.x86_64.rpm`) |
| `StatDeck-Repair-Uninstall.ps1` | Windows (Optional Helper) | Standalone WPF Repair / Update / Clean Uninstall utility |
| `uninstall-macos.sh` | macOS (Optional Helper) | Keep settings, complete wipe, or clear cache |
| `uninstall-linux.sh` | Linux (Optional Helper) | Keep settings, complete wipe (including `.deb`/`.rpm`), or clear cache |

---

## What's New in StatDeck v0.3

### 1. Cross-Platform Unified Native App (Windows · macOS · Linux)
- Rebuilt with **Tauri 2 + Rust + React** for native monitoring on **Windows 10/11**, **macOS Apple Silicon (`aarch64`)**, **macOS Intel (`x86_64`)**, and **Linux**.
- Reads real OS hardware stats (CPU, memory, storage, disk/network I/O, processes, uptime, GPU/battery where supported) with zero simulator leaks on desktop builds.
- New **Live Web Demo** (strictly browser preview/demo): **https://kartiik-star.github.io/StatDeck-Demo/**
- New **Skins Gallery & Builder**: **https://kartiik-star.github.io/StatDeck-Skins/**

### 2. Clean 2-Folder Install, Update, Repair & Complete Uninstall
- **Windows (`StatDeck-Multi.exe`):** Strictly uses **2 folders only** — `C:\Program Files\StatDeck` and `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`. Re-running `StatDeck-Multi.exe`:
  - Detects older versions and prompts to **Update** (keeps saved settings, skins & data)
  - Detects the same version and offers **Repair / Reinstall** or **Uninstall**
  - Warns before downgrading a newer version
  - On uninstall asks **YES (Complete Delete — both folders, shortcuts & registry keys)** or **NO (App Files Only — keeps saved settings & skins)**
- **macOS & Linux:** Same 2-folder philosophy with dedicated helper scripts (`uninstall-macos.sh` / `uninstall-linux.sh`) supporting **Keep Settings**, **Complete Delete**, and **Cache Repair**.

### 3. Build & Reliability Fixes
- Fixed Linux/macOS/Windows Rust compilation (`detected_platform()`) and silenced cross-platform compiler warnings.
- Fixed Windows NSIS custom hook label resolution for clean `StatDeck-Multi.exe` packaging.
- Split macOS CI into **two native runners** (`macos-latest` for Apple Silicon `aarch64` and `macos-15-intel` for Intel `x86_64`).
- Fixed `pkill -x` safety and added `.rpm` removal in Linux/macOS cleanup helpers.
- Fixed **Program Files + AppData** detection in both NSIS hooks and `StatDeck-Repair-Uninstall.ps1`.

### 4. Smooth Editable Christmas Snow & Twinkling String Lights
- Available across **StatDeck**, **StatDeck-Demo**, and **StatDeck-Skins**.
- Smooth `requestAnimationFrame` delta-time snow physics (works even when reduced-motion OS settings are enabled, with gentle drift), crisp outline contrast on light & dark themes, and a `28px` hanging twinkling string-light bar with `Classic`, `Warm Gold`, and `Icy Blue` palettes.

### 5. Benchmark Suite, PC Grading, PDF Reports & Custom Skins
- Real CPU, WebGL2 3D GPU, RAM bandwidth/latency, OPFS/IndexedDB SSD, and Wi-Fi RTT/jitter tests.
- Pure rule-based PC grading (`S+`–`D`), Intel/AMD/NVIDIA equivalents, strengths & weak spots, game FPS estimator, PSU guidance, and **watermark-free PDF export** with the StatDeck logo.
- 36-sensor Overlay Maker with 7 layouts, 8 starter skins, and declarative `.sdskin.json` skins (zero executable code).

---

## Privacy Policy — Zero Data Collection

**I do not collect any data.**
- No telemetry, no analytics, no crash reporters, no tracking cookies, no ads, and no accounts.
- All hardware readings, benchmark results, custom skins, settings, and PDF exports stay **100% locally on your own computer**.
- Anti-cheat safe by design: read-only `Safe Mode ON` by default (zero game DLL injection, zero Present hooks, zero game memory reads).

---

## SmartScreen / Antivirus Warning & Support StatDeck

Because StatDeck is a new, independent open-source project, our first **SignPath Foundation** free code-signing application was declined until the project grows its active user base. Until signed builds are approved:
- Windows SmartScreen, antivirus tools (like AVG CyberCapture), or macOS Gatekeeper may show an **"Unknown Publisher / Unidentified Developer"** notice or send the file for automated scanning.
- **Stay safe:** Download **only** from this official GitHub Releases page, or inspect the open source code and build it locally.

### Please Star & Share StatDeck!
If StatDeck helps you, please **[give the repo a Star on GitHub](https://github.com/Kartiik-Star/StatDeck)** and **share it with friends and media**. Every star helps prove community trust so we can qualify for **free SignPath code signing** and remove those warnings for everyone!

---

## MIT License & Required Credit

```text
MIT License — Copyright (c) 2026 Kartiik
```

Anyone is free to use, modify, fork, or build projects with StatDeck's source code. **However, under the MIT License you are legally required to preserve the copyright notice (`Copyright (c) 2026 Kartiik`) and license text** and give proper credit in all copies or substantial portions of the software.
