## StatDeck v0.3 are have some issue and is not currented listed in releases but v0.2 works flawlessly but with the old name, please be patent and thank you for your time. 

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

Open [**GitHub Releases**](https://github.com/Kartiik-Star/StatDeck/releases/latest) and pick the easy-to-read file for your computer:

### Windows 10 / 11 (x64)
| File | What It Is |
| :--- | :--- |
| **`StatDeck-v0.3-Windows-Setup.exe`** *(Recommended)* | **All-in-one Setup** — Install, auto-detect Updates, Repair, or Uninstall (strictly 2 folders: `C:\Program Files\StatDeck` + `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`) |
| `StatDeck-v0.3-Windows-Portable.exe` | **Portable (No Install)** — Double-click and run directly without installing |
| `StatDeck-v0.3-Windows-IT.msi` | **IT / Enterprise Installer** — Silent deployment package for schools & offices *(home users: pick `Windows-Setup.exe`)* |
| `StatDeck-v0.3-Windows-Repair-Uninstall.ps1` | Optional GUI helper to repair cache or uninstall cleanly |

### macOS — Apple Silicon (M1 / M2 / M3 / M4) & Intel
| File | What It Is |
| :--- | :--- |
| **`StatDeck-v0.3-macOS-AppleSilicon.dmg`** *(Recommended for M1–M4)* | Native ARM64 installer — open and drag `StatDeck.app` to Applications (macOS 13+) |
| `StatDeck-v0.3-macOS-AppleSilicon-Portable.zip` | Portable Apple Silicon app — unzip and run anywhere |
| **`StatDeck-v0.3-macOS-Intel.dmg`** *(Recommended for Intel Macs)* | Native x86_64 installer — open and drag `StatDeck.app` to Applications (macOS 12+) |
| `StatDeck-v0.3-macOS-Intel-Portable.zip` | Portable Intel Mac app — unzip and run anywhere |
| `StatDeck-v0.3-macOS-Uninstall.sh` | Optional helper: Keep Settings, Complete Delete, or Clear Cache |

> **macOS first launch (if Gatekeeper warns about unsigned app):**  
> Run this once in Terminal: `xattr -cr /Applications/StatDeck.app`

### Linux (x86_64)
| File | What It Is |
| :--- | :--- |
| **`StatDeck-v0.3-Linux-Portable.AppImage`** *(Best for almost all Linux PCs)* | Portable single file — works on Ubuntu, Fedora, Arch, Mint, SteamOS, etc. (no install needed) |
| `StatDeck-v0.3-Linux-Ubuntu-Debian.deb` | Native package for Ubuntu, Debian, Linux Mint & Pop!\_OS (`sudo apt install ./StatDeck-v0.3-Linux-Ubuntu-Debian.deb`) |
| `StatDeck-v0.3-Linux-Fedora-RPM.rpm` | Native package for Fedora, openSUSE & RHEL (`sudo dnf install ./StatDeck-v0.3-Linux-Fedora-RPM.rpm`) |
| `StatDeck-v0.3-Linux-Uninstall.sh` | Optional helper: Keep Settings, Complete Delete (including `.deb`/`.rpm`), or Clear Cache |

> **Linux AppImage quick start:**  
> `chmod +x StatDeck-v0.3-Linux-Portable.AppImage && ./StatDeck-v0.3-Linux-Portable.AppImage`

Every release also includes **`SHA256SUMS.txt`** so you can verify file integrity.

---

## Clean 2-Folder Install, Update, Repair & Uninstall

StatDeck is designed to stay neat and leave **no scattered junk files** — strictly **2 folders only**:

| OS | Folder 1 (App Files) | Folder 2 (Your Settings, Skins & Cache) |
| :--- | :--- | :--- |
| **Windows** | `C:\Program Files\StatDeck` | `%LOCALAPPDATA%\io.github.kartiikstar.statdeck` |
| **macOS** | `/Applications/StatDeck.app` | `~/Library/Application Support/io.github.kartiikstar.statdeck` |
| **Linux** | `/usr/bin/statdeck` *(or your `.AppImage`)* | `~/.local/share/io.github.kartiikstar.statdeck` |

### How `StatDeck-v0.3-Windows-Setup.exe` Works
- **Fresh PC:** Installs cleanly into `C:\Program Files\StatDeck` + `%LOCALAPPDATA%\io.github.kartiikstar.statdeck`.
- **Older version installed:** Detects the older version and asks **“Update StatDeck now?”** — replaces the app files while **keeping your saved settings, layouts, and skins**.
- **Same version installed:** Offers **Repair / Reinstall** (keeps settings & skins) or **Uninstall**.
- **Newer version installed:** Warns before downgrading.
- **Uninstalling:** Asks clearly:
  - **YES — Complete Delete:** Removes **both folders**, shortcuts, legacy data, and registry keys *(zero leftovers)*.
  - **NO — App Files Only:** Deletes the app only and **keeps all your saved settings & skins safe**.

---

## Web Demo vs Native Desktop App

> **Important:** The hosted browser site (**https://kartiik-star.github.io/StatDeck-Demo/**) is **strictly for demo and preview purposes**. Browsers block low-level hardware sensor APIs, so download the native desktop app for real OS monitoring.

| Capability | Web Demo (Browser) | Native Desktop App (Tauri 2 + Rust) |
| :--- | :--- | :--- |
| CPU / FPU / JS / Multi-Core Tests | Real in-browser execution | Native multi-threaded CPU scoring |
| 3D GPU Shader Benchmark | Real WebGL2 GLSL raymarcher | Native GPU shader telemetry |
| RAM Bandwidth & Latency Test | Real 32 MB typed-array timing | Direct physical RAM & system metrics |
| SSD / Storage Speed Test | Real OPFS / IndexedDB sandbox | Local disk volumes & live I/O |
| Wi-Fi / Network Speed Test | Same-origin RTT, jitter & throughput | Live interface RX/TX + probes |
| CPU / GPU / System Sensors | Preset preview rigs | Zero-PowerShell native Win32/OS sensors (zero simulator) |
| Always-on-Top Overlay | Interactive HUD preview | Native borderless OS window |
| PDF Benchmark Report | 100% local, zero watermark | 100% local, zero watermark |
| Custom Skins (`.sdskin.json`) | Full Skin Studio + Import/Export | Shared skin format across Win / Mac / Linux |

---

## Key Features

- **Low-End PC Friendly & Fast Startup:** Built to launch instantly even on older dual-core laptops (such as Intel `i3-5005U`) — zero PowerShell loops, direct Win32 `GetSystemPowerStatus` battery API, fast `reg.exe` hardware lookup, and on-disk `nvidia-smi` detection.
- **Real Diagnostics & Benchmarks:** Multi-core CPU math, WebGL2 3D GPU shader raymarcher, RAM read/write/latency, OPFS/IndexedDB SSD speed & IOPS, Wi-Fi RTT/jitter/throughput, and stress testing (`CPU Math`, `GPU 3D`, `RAM Checksum`, `PSU Load`).
- **Deterministic PC Grading (Zero AI):** Overall score (`/1,000`), Grade (`S+`–`D`), closest **Intel / AMD / NVIDIA** equivalents, **Best At / Watch Out For**, rigs ranked below yours, estimated game FPS (`1080p` / `1440p` / `4K`), and PSU headroom.
- **Watermark-Free PDF Export:** Clean local PDF report with the **StatDeck logo** and zero watermarks.
- **Overlay Maker & Custom Skins (`.sdskin.json`):** 36 sensors, 7 layouts, 8 starter skins, 6 templates, live editor, and pure-JSON validation (zero scripts allowed). Design or download skins at **https://kartiik-star.github.io/StatDeck-Skins/**.
- **Editable Holiday Snow & Lights:** Smooth falling snow, twinkling hanging string lights (`Classic`, `Warm Gold`, `Icy Blue`), seasonal backdrop tint, and editable greeting — auto-on in December or toggleable anytime in **StatDeck**, **StatDeck-Demo**, and **StatDeck-Skins**.
- **Anti-Cheat Safe by Default:** Read-only `Safe Mode ON` — zero game DLL injection, zero DirectX/Vulkan Present hooks, zero game memory reads.

---

## Privacy Guarantee (Zero Data Collection)

- **I do not collect any data.** No telemetry, no analytics, no crash reporters, no tracking cookies, no ads, and no accounts.
- Everything stays **100% locally on your own device**.
- Full policy: [`PRIVACY.md`](./PRIVACY.md)

---

## Windows SmartScreen, Antivirus & SignPath Code Signing

StatDeck applied to **[SignPath Foundation](https://signpath.org/)** for free open-source code signing. The initial request was declined only because the project is brand-new without enough active users yet.

- Until signed builds are approved, Windows SmartScreen, antivirus scanners (such as AVG CyberCapture), or macOS Gatekeeper may show an **"Unknown Publisher / Unidentified Developer"** notice.
- **How to stay safe:** Download **only** from official [GitHub Releases](https://github.com/Kartiik-Star/StatDeck/releases), check `SHA256SUMS.txt`, or inspect and build the source right here.

### Love StatDeck? Please Support & Star!
I am a tech lover building free, open-source tools to make life easier — no paywalls, ever. If StatDeck helped you:
1. **[Give StatDeck a Star on GitHub](https://github.com/Kartiik-Star/StatDeck)**
2. **Share it with friends, gamers, and tech communities**

Every star and share helps StatDeck qualify for **free SignPath code signing** (removing warnings for everyone).

---

## License & Mandatory Credit (MIT License)

```text
MIT License — Copyright (c) 2026 Kartiik
```

You are welcome to use, study, modify, and build your own projects using StatDeck's code. **However, under the MIT License you are legally required to keep the copyright notice (`Copyright (c) 2026 Kartiik`) and permission notice** and give proper credit in all copies or substantial portions of the software. See [`LICENSE`](./LICENSE) for the full legal text.

---

## Local Development

```bash
npm install
npm run dev                         # Start dev server on http://localhost:3000
npm run lint                        # Type-check with tsc --noEmit
npm run build                       # Production web build (dist/)
npx tsx --test src/utils/*.test.ts  # Run pure logic unit tests
```
