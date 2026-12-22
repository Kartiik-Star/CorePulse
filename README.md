<p align="center">
  <img src="Assets/CorePulse.png" width="96" alt="CorePulse Logo" />
</p>

# CorePulse v0.1 — .NET Framework 4.7.2 Hardware Monitor

A modern, workstation-grade Windows hardware monitor built with **WPF** targeting **x64 .NET Framework 4.7.2** and **LibreHardwareMonitorLib 0.9.6** (PawnIO driver backend).

## Key Features

- **Workstation Dashboard (1180×800)**: Deep-navy sidebar navigation rail, 4-column hero KPI strip, live rolling history graph (CPU Temp / Load / Power / GPU Temp), per-core thermals grid with hybrid P/E filtering, and balanced GPU/RAM/Battery/FPS subsystem cards
- **Sensors & Log Tab**: All live sensor channels with session Min/Max/Avg and one-click **Export CSV**
- **Overlay Designer**: Live preview, Stacked / Single-Line Bar modes, metric toggle pills, opacity slider, color swatches, and Win32 `WS_EX_TRANSPARENT` click-through lock
- **System Info & Settings**: Asynchronous WMI/Registry hardware inventory, °C/°F unit switch, polling speed, GPU visibility, tray minimization, and portable `settings.json`

## Key Technical Details

- **Target Framework**: `net472` (Windows 7 SP1 through Windows 11)
- **Architecture**: Explicit `x64` with `Prefer32Bit=false` (required by PawnIO backend in LibreHardwareMonitorLib 0.9.6)
- **Language Version**: C# 7.3 for broad Visual Studio / MSBuild compatibility
- **Elevation UX**: Defaults to `asInvoker` in `app.manifest` and displays an in-app warning banner with a one-click **Restart as Administrator** button when low-level MSR sensors are restricted
- **Game FPS Reading**: Read-only memory-mapped reader for `RTSSSharedMemoryV2` (zero DLL injection, anti-cheat friendly)

## Build & Portable Folder (Windows 11)

```powershell
dotnet restore
dotnet build -c Release -p:Platform=x64
```

Your complete portable build will be inside:
```
bin\x64\Release\net472\
```

Copy that entire folder anywhere (for example `C:\Tools\CorePulse\`) and run `CorePulse.exe`.
Settings are stored portably as `settings.json` right beside `CorePulse.exe` (nothing is written to `%AppData%`).

## GPU Support Matrix (Without PawnIO)

- **NVIDIA GPUs**: `NativeNvmlService.cs` reads `nvml.dll` (installed automatically with NVIDIA drivers) for temp, exact wattage, usage %, clock MHz, and VRAM with zero Admin rights.
- **AMD GPUs**: `LibreHardwareMonitorLib 0.9.6` uses AMD's official `atiadlxx.dll` (ADL) when Adrenalin drivers are installed. If missing, `NativeGpuFallbackService.cs` uses WMI + Windows GPU Engine PDH counters for GPU name and live 3D usage %.
- **Intel iGPUs (UHD / Iris / Arc integrated)**: `NativeGpuFallbackService.cs` reads GPU name and live 3D usage % via WMI + Windows GPU Engine PDH counters with zero Admin/PawnIO. Because integrated graphics share the CPU die and power rail, iGPU temp and wattage come from CPU MSRs (requires PawnIO + Admin).

## Optional Portable PawnIO Drop-In

Download `PawnIO_setup.exe` once from **https://github.com/namazso/PawnIO.Setup/releases** and place it in the same folder right next to `CorePulse.exe`. When PawnIO is missing on a Windows 11 PC, clicking **Install PawnIO** inside CorePulse launches your local `PawnIO_setup.exe` directly (otherwise it opens the official GitHub releases page).

## Code Signing Policy

Windows release builds are currently unsigned while applying for free open-source code signing through **SignPath Foundation**. If Windows SmartScreen displays "Windows protected your PC" on first launch of a downloaded zip, click **More info → Run anyway** (or build from source using `dotnet build -c Release -p:Platform=x64`).
