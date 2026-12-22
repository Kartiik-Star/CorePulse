# CorePulse v0.3 — Cross-Platform Release (Windows 11 · macOS · Linux)

**100% Free, Open Source (MIT License), Privacy-First Hardware Monitor, Benchmark Lab & Skinnable Overlay Studio.**
Zero telemetry, zero ads, zero paywalls, and **zero data collection**.

---

## Which File Should You Download?

> Pick the file below that matches your computer:

| File Name | Operating System / Device | Notes |
| :--- | :--- | :--- |
| **`CorePulse_0.3.0_x64-setup.exe`** | **Windows 10 / Windows 11 (x64)** | Recommended Windows installer |
| **`CorePulse_0.3.0_x64_en-US.msi`** | **Windows 10 / Windows 11 (x64)** | Enterprise / `.msi` installer package for Windows |
| **`CorePulse_0.3.0_universal.dmg`** | **macOS — Apple Silicon (M1/M2/M3/M4) & Intel MacBooks / iMacs** | Recommended Universal Mac installer (works natively on **both** Apple Silicon & Intel Macs) |
| **`CorePulse_universal.app.tar.gz`** | **macOS — Apple Silicon & Intel Macs** | Compressed macOS `.app` bundle archive |
| **`CorePulse_0.3.0_amd64.AppImage`** | **Linux (Any Distro / SteamOS / Arch)** | Portable Linux app — make executable (`chmod +x`) & run |
| **`CorePulse_0.3.0_amd64.deb`** | **Linux (Ubuntu / Debian / Pop!\_OS / Mint)** | Native Debian/Ubuntu package (`sudo apt install ./CorePulse_0.3.0_amd64.deb`) |
| **`CorePulse-0.3.0-1.x86_64.rpm`** | **Linux (Fedora / openSUSE / RHEL)** | Native Fedora/RPM package |

*Wait a few minutes after a tag is pushed for all platform installers to finish uploading automatically via GitHub Actions.*

---

## What's New in v0.3

### 1. Cross-Platform Unified App (Windows 11 · macOS · Linux)
- Migrated from Windows-only `.NET 4.7.2 WPF` (`v0.1` / `v0.2`) to a unified **Tauri 2 + Rust + React** desktop build supporting **Windows 10/11**, **macOS (Apple Silicon + Intel Universal)**, and **Linux**.
- Interactive **Web Demo** hosted at https://kartiik-star.github.io/CorePulse-Demo/ *(strictly for browser preview/demo — use the desktop installers above for native sensor drivers)*.

### 2. Full Test Mode, Real Benchmarks & PC Grading (Zero AI)
- **Complete Benchmark Suite:** Multi-core & single-core CPU math, real-time WebGL2 3D GPU shader stress, **RAM sequential read/write/latency**, **SSD / Storage sequential & 4K IOPS**, and **Wi-Fi ping, jitter & throughput** tests.
- **Deterministic PC Classifier:** Grades your rig (`S+` to `D`), shows **True Power**, closest **Intel / AMD / NVIDIA** equivalents side-by-side, **What Your PC Is Best At**, **What It Is Not Good At**, rigs ranked below yours, estimated game FPS (`1080p` / `1440p` / `4K`), and PSU headroom.
- **Watermark-Free PDF Export:** Export clean `CorePulse-v0.3-Report.pdf` files with the **CorePulse logo** clearly displayed and zero watermarks.

### 3. MSI Afterburner-Style Overlay Maker & Custom Skins (`.cpskin.json`)
- **36 Selectable Sensors** across **7 Layouts** (`Stacked`, `Pro Grid Deck`, `Top Bar`, `Esports Ticker`, `Corner Mini`, `Graph + Stats`, `Compact Pill`).
- **8 Ready-to-Use Skins + 6 Starter Templates:** Import/export declarative `.cpskin.json` files (zero executable code, 100% safe to share).
- **Community Skins Gallery & Builder:** Design, preview, download immediately, or submit skins for approval via GitHub Issues at **https://kartiik-star.github.io/CorePulse-Skins/**.

### 4. Anti-Cheat Safe Design & Privacy
- **Read-Only Default (`Safe Mode ON`):** Zero game DLL injection, zero DirectX/Vulkan Present hooks, zero game memory reads.
- **Zero Data Collection:** No analytics, telemetry, crash uploads, or tracking. Everything stays strictly on your own PC.

---

## SmartScreen / Gatekeeper & Helping CorePulse Grow

- CorePulse applied to **SignPath Foundation** for free open-source code signing, and our initial application was declined only because the project is still brand new without enough users yet.
- Until signed builds are approved, Windows SmartScreen or macOS Gatekeeper may show an "Unidentified Developer / Unknown Publisher" notice. Download **only** from this official GitHub Releases page.
- **If CorePulse helps you, please share it and give the repo a Star on GitHub (`https://github.com/Kartiik-Star/CorePulse`)!** Every star helps qualify CorePulse for free SignPath code signing.
