# Third-Party Notices & Attributions

StatDeck v0.3 itself is released under the **MIT License** (`Copyright (c) 2026 Kartiik` — see [`LICENSE`](./LICENSE)).

StatDeck does **not** fork, modify, or statically link third-party kernel drivers or proprietary SDKs. On platforms that require elevated/kernel sensor bridges, StatDeck detects and interoperates with the official open-source upstream projects credited below.

---

## Windows

### PawnIO (Official Signed Kernel Driver)
- **Author:** namazso
- **License:** GNU General Public License v2.0 or later (**GPL-2.0-or-later**) with LGPL / `ioctl` linking exceptions
- **Official Website:** https://pawnio.eu/
- **Source Code:** https://github.com/namazso/PawnIO
- **Signed Installer Releases:** https://github.com/namazso/PawnIO.Setup/releases/latest
- **How StatDeck uses it:** StatDeck **does not compile its own unsigned copy** of PawnIO's kernel driver source code, because Windows 11 blocks unsigned kernel drivers under Secure Boot and Defender. Instead, the Windows release workflow downloads the **official digitally signed `PawnIO_setup.exe`** published by namazso (verbatim, unmodified) and places it beside `StatDeck.exe` so users can install it offline in one click. You can also install it anytime via `winget install --id namazso.PawnIO -e`.
- **Source availability:** Under GPL-2.0-or-later, the full corresponding source code for PawnIO is publicly available at the official repositories linked above.

### LibreHardwareMonitor (Optional Local Sensor Bridge)
- **License:** Mozilla Public License 2.0 (**MPL-2.0**)
- **Source & Releases:** https://github.com/LibreHardwareMonitor/LibreHardwareMonitor
- **How StatDeck uses it:** Optional local loopback HTTP bridge (`127.0.0.1:8085/data.json`) for CPU die temperatures, package wattage, NVMe temperatures, and motherboard fan RPM.

### Intel PresentMon (Optional FPS / Frame-Time Tool)
- **License:** MIT License (**Intel Corporation**)
- **Source & Releases:** https://github.com/GameTechDev/PresentMon

---

## Linux

### lm-sensors & nvme-cli (Optional)
- **License:** GPL-2.0 / LGPL-2.1
- **Source:** https://github.com/lm-sensors/lm-sensors

### MangoHud (Optional In-Game FPS Overlay)
- **License:** MIT License
- **Source:** https://github.com/flightlessmango/MangoHud

---

## macOS

### macmon (Optional Apple Silicon Temp/Power Helper)
- **License:** MIT License
- **Source:** https://github.com/vladkens/macmon

### osx-cpu-temp (Optional Intel Mac SMC Helper)
- **License:** MIT License
- **Source:** https://github.com/lavoiesl/osx-cpu-temp
