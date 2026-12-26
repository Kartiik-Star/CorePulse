# StatDeck v0.3 — Windows Hardware Sensor Setup Helper
# Auto-detects CPU & GPU vendors and installs only the matching open-source tools (via winget).
# Safe to run as Administrator. Zero proprietary bloat bundled.

$ErrorActionPreference = "Continue"
Write-Host "=== StatDeck v0.3 Windows Sensor Setup ===" -ForegroundColor Cyan

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
  Write-Host "winget is not installed. Please download tools manually from:" -ForegroundColor Yellow
  Write-Host "  LibreHardwareMonitor: https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases/latest"
  Write-Host "  PawnIO Driver:        https://pawnio.eu/"
  Write-Host "  Intel PresentMon:     https://github.com/GameTechDev/PresentMon/releases/latest"
  Read-Host "Press Enter to close"
  exit 1
}

$cpu = (Get-ItemProperty "HKLM:\HARDWARE\DESCRIPTION\System\CentralProcessor\0" -ErrorAction SilentlyContinue).ProcessorNameString
Write-Host "Detected CPU: $cpu" -ForegroundColor White

$gpus = Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\000*" -ErrorAction SilentlyContinue |
        Where-Object { $_.DriverDesc -and $_.DriverDesc -notmatch "Microsoft Basic" } |
        Select-Object -ExpandProperty DriverDesc -Unique
Write-Host "Detected GPU(s): $($gpus -join ', ')" -ForegroundColor White
Write-Host ""

Write-Host "[1/3] Installing PawnIO signed sensor driver (modern safe WinRing0 replacement)..." -ForegroundColor Cyan
winget install --id namazso.PawnIO -e --accept-package-agreements --accept-source-agreements

Write-Host "[2/3] Installing LibreHardwareMonitor (MPL-2.0 CPU/VRM/NVMe/Fan sensor bridge)..." -ForegroundColor Cyan
winget install --id LibreHardwareMonitor.LibreHardwareMonitor -e --accept-package-agreements --accept-source-agreements

if ($gpus -match "Intel|Arc|Iris|UHD") {
  Write-Host "[3/3] Intel GPU detected — installing Intel PresentMon (MIT FPS/frame-time CLI)..." -ForegroundColor Cyan
  winget install --id Intel.PresentMon -e --accept-package-agreements --accept-source-agreements
} else {
  Write-Host "[3/3] Skipping Intel PresentMon (optional — install anytime with: winget install Intel.PresentMon)" -ForegroundColor DarkGray
}

Write-Host ""
Write-Host "Done! Final step for live CPU Temp / Package W / Fan RPM in StatDeck:" -ForegroundColor Green
Write-Host "  1. Open LibreHardwareMonitor as Administrator"
Write-Host "  2. Click Options -> Remote Web Server -> Run (port 8085)"
Write-Host "  3. StatDeck automatically connects and displays every sensor live!"
Read-Host "Press Enter to exit"
