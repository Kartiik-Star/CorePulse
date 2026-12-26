# StatDeck v0.3 — Windows, macOS & Linux Release

**Free, open-source, privacy-first hardware monitor, benchmark suite, stress tester, and customizable overlay studio.**  
**MIT License · `Copyright (c) 2026 Kartiik` · Zero Data Collection · Zero Ads · Zero Paywalls**

> **Name Change Notice:** This project has been renamed from **CorePulse** to **StatDeck** starting with **`v0.3`** to give it a cleaner, more distinctive identity across Windows, macOS, and Linux.

---

## Easy Download Guide (Pick Your Computer)

### Windows 10 / 11 (x64)
| File | Best For |
| :--- | :--- |
| **`StatDeck-v0.3-Windows-Setup.exe`** *(Recommended)* | **All-in-one Setup** — Install, auto-detect Updates, Repair, or Uninstall (2 folders only: `C:\Program Files\StatDeck` + `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`) |
| `StatDeck-v0.3-Windows-Portable.exe` | **Portable (No Install)** — Double-click and run directly |
| `StatDeck-v0.3-Windows-IT.msi` | **IT / Enterprise** — Silent deployment package *(home users: pick `Windows-Setup.exe`)* |
| `StatDeck-v0.3-Windows-Repair-Uninstall.ps1` | Optional GUI helper to repair cache or uninstall cleanly |

### macOS — Apple Silicon (M1–M4) & Intel
| File | Best For |
| :--- | :--- |
| **`StatDeck-v0.3-macOS-AppleSilicon.dmg`** *(M1/M2/M3/M4)* | Native ARM64 installer (macOS 13+) |
| `StatDeck-v0.3-macOS-AppleSilicon-Portable.zip` | Unzip and run anywhere on Apple Silicon |
| **`StatDeck-v0.3-macOS-Intel.dmg`** *(Intel Macs)* | Native x86_64 installer (macOS 12+) |
| `StatDeck-v0.3-macOS-Intel-Portable.zip` | Unzip and run anywhere on Intel Mac |
| `StatDeck-v0.3-macOS-Uninstall.sh` | Optional helper: Keep Settings, Complete Delete, or Clear Cache |

> If macOS shows an unidentified-developer prompt on first launch, run once in Terminal:  
> `xattr -cr /Applications/StatDeck.app`

### Linux (x86_64)
| File | Best For |
| :--- | :--- |
| **`StatDeck-v0.3-Linux-Portable.AppImage`** *(Best for almost all distros)* | Portable single file — Ubuntu, Fedora, Arch, Mint, SteamOS (`chmod +x` then run) |
| `StatDeck-v0.3-Linux-Ubuntu-Debian.deb` | Ubuntu / Debian / Mint / Pop!\_OS (`sudo apt install ./StatDeck-v0.3-Linux-Ubuntu-Debian.deb`) |
| `StatDeck-v0.3-Linux-Fedora-RPM.rpm` | Fedora / openSUSE / RHEL (`sudo dnf install ./StatDeck-v0.3-Linux-Fedora-RPM.rpm`) |
| `StatDeck-v0.3-Linux-Uninstall.sh` | Optional helper: Keep Settings, Complete Delete, or Clear Cache |

All builds are listed with checksums in **`SHA256SUMS.txt`**.

---

## What's New & Fixed in StatDeck v0.3

### 1. Rebuilt Low-End-PC Native Engine (Windows · macOS · Linux)
- Rebuilt with **Tauri 2 + Rust + React** for fast startup even on older dual-core Windows 11 laptops (including Intel **`i3-5005U`**).
- **Removed all PowerShell loops** — replaced with direct Win32 `GetSystemPowerStatus` battery readings, fast `reg.exe` hardware lookup, and on-disk `nvidia-smi` detection so Intel/AMD-only PCs never spawn wasted processes.
- Added a **native Windows error popup** + `%LOCALAPPDATA%\io.github.kartiikstar.statdeck\startup.log` so StatDeck never fails silently if WebView2 or a driver hits an issue.
- Added **real portable builds** for Windows (`.exe`), macOS Apple Silicon (`.zip`), macOS Intel (`.zip`), and Linux (`.AppImage`).

### 2. Clean 2-Folder Install, Update, Repair & Complete Uninstall
- **Windows:** Strictly uses `C:\Program Files\StatDeck` and `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`. Fixed `perMachine` NSIS shell context (`SetShellVarContext current`) so uninstall/update always targets your real user AppData folder (never `C:\ProgramData`).
- Re-running `StatDeck-v0.3-Windows-Setup.exe` auto-detects Updates (keeps settings), same-version Repair/Uninstall, and Downgrade warnings.
- Added automatic **Admin UAC elevation** to `StatDeck-v0.3-Windows-Repair-Uninstall.ps1`.
- Fixed `pkill -x` self-kill bug and added `.rpm`, LaunchAgent, and WebKit cleanup in macOS & Linux helpers.

### 3. Clean GitHub Releases & Cross-Platform CI
- Replaced messy default bundle names with easy-to-read filenames for every platform + auto-generated `SHA256SUMS.txt`.
- Split macOS runners cleanly: **`macos-15`** (Apple Silicon `aarch64`) and **`macos-15-intel`** (Intel `x86_64`), with `ditto` preserving macOS `.app` bundle integrity in Portable ZIPs.
- Added automatic upload retries and exact release-ID targeting to eliminate draft race conditions.

### 4. Smooth Editable Christmas Snow, Benchmarks & Skins
- Live Web Demo (preview only): **https://kartiik-star.github.io/StatDeck-Demo/**
- Skins Gallery & Builder: **https://kartiik-star.github.io/StatDeck-Skins/**
- Real CPU, WebGL2 3D GPU, RAM, OPFS/IndexedDB SSD, and Wi-Fi probes with rule-based PC grading (`S+`–`D`), **watermark-free PDF export**, and pure-JSON `.sdskin.json` skins.
- Editable smooth Christmas snow & twinkling hanging string lights across all 3 projects.

---

## Privacy Guarantee — Zero Data Collection

**I do not collect any data.**  
No telemetry, no analytics, no crash uploads, no tracking cookies, no ads, and no accounts. All data stays 100% locally on your own device.

---

## SmartScreen / Antivirus & Support StatDeck

Because StatDeck is a new open-source project, our first **SignPath Foundation** free code-signing application was declined until the project grows its user base. Always download **only** from official GitHub Releases and verify **`SHA256SUMS.txt`**.

If StatDeck helps you, please **[give the repo a Star on GitHub](https://github.com/Kartiik-Star/StatDeck)** and share it — every star helps qualify for free SignPath code signing!

---

## MIT License & Required Credit

```text
MIT License — Copyright (c) 2026 Kartiik
```

Anyone is free to use, modify, fork, or build projects using StatDeck's source code. **However, under the MIT License you are legally required to keep `Copyright (c) 2026 Kartiik` and the MIT license notice** and give proper credit in all copies or substantial portions of the software.
