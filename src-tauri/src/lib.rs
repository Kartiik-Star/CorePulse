use serde::Serialize;
use std::io::Read;
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use sysinfo::{Components, Disks, Networks, ProcessesToUpdate, System};

#[cfg(target_os = "windows")]
use serde_json::Value;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeCoreReading {
    pub id: String,
    pub label: String,
    pub load_pct: u32,
    pub clock_ghz: f64,
    pub temp_c: Option<f64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeGpuReading {
    pub id: String,
    pub name: String,
    pub is_discrete: bool,
    pub temp_c: Option<f64>,
    pub load_pct: Option<u32>,
    pub clock_mhz: Option<u32>,
    pub power_w: Option<f64>,
    pub vram_used_gb: Option<f64>,
    pub vram_total_gb: Option<f64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeBatteryReading {
    pub present: bool,
    pub percent: u32,
    pub charging: bool,
    pub discharge_w: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeProcessReading {
    pub pid: u32,
    pub name: String,
    pub cpu_pct: f64,
    pub memory_mb: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeDiskReading {
    pub name: String,
    pub mount_point: String,
    pub used_gb: f64,
    pub total_gb: f64,
    pub used_pct: u32,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeTelemetryPayload {
    pub is_desktop: bool,
    pub platform: String,
    pub os_label: String,
    pub cpu_name: String,
    pub cpu_short_name: String,
    pub cpu_vendor: String,
    pub cpu_clock_ghz: f64,
    pub cpu_load_pct: u32,
    pub cpu_package_temp_c: Option<f64>,
    pub cpu_power_w: Option<f64>,
    pub storage_temp_c: Option<f64>,
    pub fan_rpm: Option<u32>,
    pub is_unified_memory: bool,
    pub cores: Vec<NativeCoreReading>,
    pub gpus: Vec<NativeGpuReading>,
    pub mem_used_gb: f64,
    pub mem_total_gb: f64,
    pub mem_load_pct: u32,
    pub battery: NativeBatteryReading,
    pub net_rx_kbps: f64,
    pub net_tx_kbps: f64,
    pub disk_read_mbs: f64,
    pub disk_write_mbs: f64,
    pub disks: Vec<NativeDiskReading>,
    pub process_count: usize,
    pub top_processes: Vec<NativeProcessReading>,
    pub uptime_seconds: u64,
    pub timestamp: u64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeSystemSpecs {
    pub os_name: String,
    pub os_build: String,
    pub architecture: String,
    pub platform: String,
    pub cpu_name: String,
    pub cpu_topology: String,
    pub cpu_socket: String,
    pub cpu_stepping: String,
    pub cpu_cache: String,
    pub cpu_tdp: String,
    pub cpu_tj_max: String,
    pub ram_config: String,
    pub ram_timings: String,
    pub motherboard: String,
    pub bios_version: String,
    pub security_flags: String,
    pub gpu_summary: String,
    pub gpu_link: String,
    pub display_summary: String,
    pub storage_summary: String,
    pub storage_health: String,
    pub network_summary: String,
    pub audio_summary: String,
    pub power_profile: String,
    pub battery_health: String,
    pub driver_backend: String,
    pub elevation_status: String,
    pub anti_cheat_mode: String,
}

#[derive(Clone)]
struct StaticOsDetails {
    gpu_names: Vec<(String, Option<f64>)>,
    motherboard: String,
    bios_version: String,
    ram_speed_hint: String,
    storage_summary: String,
    network_summary: String,
    audio_summary: String,
    fallback_cpu_ghz: f64,
}

struct MonitorState {
    sys: System,
    components: Components,
    disks: Disks,
    networks: Networks,
    static_details: StaticOsDetails,
    last_poll: Instant,
    last_nvidia_check: Option<Instant>,
    nvidia_available: Option<bool>,
    cached_nvidia: Vec<NativeGpuReading>,
    last_battery_check: Option<Instant>,
    cached_battery: NativeBatteryReading,
    last_os_temp_check: Option<Instant>,
    cached_acpi_cpu_temp: Option<f64>,
    cached_storage_temp: Option<f64>,
    last_proc_check: Option<Instant>,
    cached_top_procs: Vec<NativeProcessReading>,
    cached_proc_count: usize,
    cached_disk_read_mbs: f64,
    cached_disk_write_mbs: f64,
}

fn hidden_cmd(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);
    cmd
}

/// Runs a subprocess with a strict wall-clock timeout and stdout drain thread
/// so a stalled WMI/PowerShell/driver call can NEVER freeze StatDeck.
fn run_cmd_with_timeout(program: &str, args: &[&str], timeout: Duration) -> Option<Vec<u8>> {
    let mut cmd = hidden_cmd(program);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());

    let mut child = cmd.spawn().ok()?;
    let stdout = child.stdout.take();
    let reader = stdout.map(|mut out| {
        std::thread::spawn(move || {
            let mut buf = Vec::new();
            let _ = out.read_to_end(&mut buf);
            buf
        })
    });

    let start = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(st)) => break Some(st),
            Ok(None) => {
                if start.elapsed() >= timeout {
                    let _ = child.kill();
                    let _ = child.wait();
                    break None;
                }
                std::thread::sleep(Duration::from_millis(25));
            }
            Err(_) => break None,
        }
    };

    let bytes = reader
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    let st = status?;
    if st.success() {
        Some(bytes)
    } else {
        None
    }
}

fn default_data_dir() -> Option<std::path::PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var("LOCALAPPDATA")
            .ok()
            .map(|v| std::path::PathBuf::from(v).join("io.github.kartiikstar.statdeck"))
    }
    #[cfg(target_os = "macos")]
    {
        std::env::var("HOME").ok().map(|v| {
            std::path::PathBuf::from(v)
                .join("Library")
                .join("Application Support")
                .join("io.github.kartiikstar.statdeck")
        })
    }
    #[cfg(target_os = "linux")]
    {
        std::env::var("XDG_DATA_HOME")
            .ok()
            .or_else(|| std::env::var("HOME").ok().map(|h| format!("{}/.local/share", h)))
            .map(|v| std::path::PathBuf::from(v).join("io.github.kartiikstar.statdeck"))
    }
}

fn log_startup_error(msg: &str) {
    if let Some(dir) = default_data_dir() {
        let _ = std::fs::create_dir_all(&dir);
        let path = dir.join("startup.log");
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
            use std::io::Write;
            let ts = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let _ = writeln!(f, "[{}] {}", ts, msg);
        }
    }
}

fn detected_platform() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        if cfg!(target_arch = "aarch64") {
            "macos-arm"
        } else {
            "macos-intel"
        }
    } else {
        "linux"
    }
}

fn detected_vendor(cpu_name: &str) -> &'static str {
    let lower = cpu_name.to_lowercase();
    if lower.contains("amd") || lower.contains("ryzen") || lower.contains("epyc") || lower.contains("threadripper") {
        "AMD"
    } else if lower.contains("apple") || cfg!(all(target_os = "macos", target_arch = "aarch64")) {
        "Apple"
    } else {
        "Intel"
    }
}

fn shorten_cpu_name(full: &str) -> String {
    let cleaned = full
        .replace("(R)", "")
        .replace("(TM)", "")
        .replace("14th Gen Intel Core ", "")
        .replace("13th Gen Intel Core ", "")
        .replace("12th Gen Intel Core ", "")
        .replace("Intel Core ", "")
        .replace("AMD Ryzen 9 ", "Ryzen 9 ")
        .replace("AMD Ryzen 7 ", "Ryzen 7 ")
        .replace("AMD Ryzen 5 ", "Ryzen 5 ")
        .replace("AMD Ryzen 3 ", "Ryzen 3 ")
        .replace(" Processor", "")
        .replace("-Core", "");
    cleaned.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn is_discrete_gpu_name(name: &str) -> bool {
    let lower = name.to_lowercase();
    if lower.contains("microsoft basic")
        || lower.contains("virtual")
        || lower.contains("uhd")
        || lower.contains("iris")
        || lower.contains("radeon graphics")
    {
        return false;
    }
    lower.contains("nvidia")
        || lower.contains("geforce")
        || lower.contains("rtx")
        || lower.contains("gtx")
        || lower.contains("quadro")
        || lower.contains("radeon rx")
        || lower.contains("arc ")
}

fn query_nvidia_smi() -> (bool, Vec<NativeGpuReading>) {
    let args = [
        "--query-gpu=name,temperature.gpu,utilization.gpu,clocks.current.graphics,power.draw,memory.used,memory.total",
        "--format=csv,noheader,nounits",
    ];
    let Some(stdout) = run_cmd_with_timeout("nvidia-smi", &args, Duration::from_secs(3)) else {
        return (false, Vec::new());
    };
    let text = String::from_utf8_lossy(&stdout);
    let mut gpus = Vec::new();
    for (idx, line) in text.lines().enumerate() {
        let parts: Vec<&str> = line.split(',').map(|s| s.trim()).collect();
        if parts.len() < 7 {
            continue;
        }
        let name = parts[0].to_string();
        if name.is_empty() {
            continue;
        }
        let temp_c = parts[1].parse::<f64>().ok();
        let load_pct = parts[2].parse::<f64>().ok().map(|v| v.round() as u32);
        let clock_mhz = parts[3].parse::<f64>().ok().map(|v| v.round() as u32);
        let power_w = parts[4].parse::<f64>().ok();
        let vram_used_gb = parts[5].parse::<f64>().ok().map(|mib| (mib / 1024.0 * 10.0).round() / 10.0);
        let vram_total_gb = parts[6].parse::<f64>().ok().map(|mib| (mib / 1024.0 * 10.0).round() / 10.0);
        gpus.push(NativeGpuReading {
            id: format!("nvidia-{}", idx),
            name,
            is_discrete: true,
            temp_c,
            load_pct,
            clock_mhz,
            power_w,
            vram_used_gb,
            vram_total_gb,
        });
    }
    let found = !gpus.is_empty();
    (found, gpus)
}

/// Optional read-only OS thermal zone / drive temperature fallback (never invents data).
fn query_os_thermal_fallback() -> (Option<f64>, Option<f64>) {
    #[cfg(target_os = "windows")]
    {
        let script = r#"
$ErrorActionPreference = 'SilentlyContinue'
$tz = Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature | Select-Object -First 1 CurrentTemperature
$cpuC = if ($tz -and $tz.CurrentTemperature -gt 2732) { [math]::Round(($tz.CurrentTemperature / 10.0) - 273.15, 1) } else { "" }
$diskC = ""
$rel = Get-PhysicalDisk | Select-Object -First 1 | Get-StorageReliabilityCounter
if ($rel -and $rel.Temperature -gt 0 -and $rel.Temperature -lt 110) { $diskC = [string]$rel.Temperature }
"$cpuC,$diskC"
"#;
        if let Some(stdout) = run_cmd_with_timeout(
            "powershell",
            &["-NoProfile", "-NonInteractive", "-Command", script],
            Duration::from_secs(5),
        ) {
            let txt = String::from_utf8_lossy(&stdout).trim().to_string();
            if let Some((cpu_s, disk_s)) = txt.split_once(',') {
                let cpu_c = cpu_s
                    .trim()
                    .parse::<f64>()
                    .ok()
                    .filter(|&v| v > 15.0 && v < 120.0);
                let disk_c = disk_s
                    .trim()
                    .parse::<f64>()
                    .ok()
                    .filter(|&v| v > 10.0 && v < 110.0);
                return (cpu_c, disk_c);
            }
        }
        return (None, None);
    }
    #[cfg(not(target_os = "windows"))]
    {
        (None, None)
    }
}

#[cfg(target_os = "windows")]
fn probe_windows_static() -> StaticOsDetails {
    let ps_script = r#"
$ErrorActionPreference = 'SilentlyContinue'
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 CurrentClockSpeed,MaxClockSpeed
$gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object { @{ Name = $_.Name; RamBytes = [double]$_.AdapterRAM } })
$board = Get-CimInstance Win32_BaseBoard | Select-Object -First 1
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1
$disks = @(Get-CimInstance Win32_DiskDrive | ForEach-Object { "$($_.Model) ($([math]::Round($_.Size / 1GB)) GB)" })
$mem = @(Get-CimInstance Win32_PhysicalMemory)
$memDesc = if ($mem.Count -gt 0) {
  $spd = ($mem | Select-Object -First 1).ConfiguredClockSpeed
  if (-not $spd) { $spd = ($mem | Select-Object -First 1).Speed }
  "$($mem.Count) DIMM(s) @ $spd MT/s"
} else { "System Memory" }
$nets = @(Get-CimInstance Win32_NetworkAdapter | Where-Object { $_.NetEnabled -eq $true -and $_.Name } | Select-Object -ExpandProperty Name -Unique)
$snd = @(Get-CimInstance Win32_SoundDevice | Select-Object -ExpandProperty Name -Unique)
$cpuMhz = if ($cpu.CurrentClockSpeed) { [double]$cpu.CurrentClockSpeed } elseif ($cpu.MaxClockSpeed) { [double]$cpu.MaxClockSpeed } else { 0 }
@{
  Gpus = $gpus
  Board = "$($board.Manufacturer) $($board.Product)".Trim()
  Bios = "$($bios.Manufacturer) $($bios.SMBIOSBIOSVersion)".Trim()
  Mem = $memDesc
  Disks = ($disks -join ' + ')
  Nets = ($nets -join ' · ')
  Audio = ($snd -join ' · ')
  CpuMhz = $cpuMhz
} | ConvertTo-Json -Depth 4 -Compress
"#;

    let mut details = StaticOsDetails {
        gpu_names: Vec::new(),
        motherboard: "Windows Motherboard".to_string(),
        bios_version: "UEFI / BIOS".to_string(),
        ram_speed_hint: "Physical System Memory".to_string(),
        storage_summary: read_disk_summary_from_sysinfo(),
        network_summary: read_network_summary_from_sysinfo(),
        audio_summary: "Windows Audio Subsystem".to_string(),
        fallback_cpu_ghz: 0.0,
    };

    let Some(stdout) = run_cmd_with_timeout(
        "powershell",
        &["-NoProfile", "-NonInteractive", "-Command", ps_script],
        Duration::from_secs(6),
    ) else {
        return details;
    };
    let Ok(val) = serde_json::from_slice::<Value>(&stdout) else {
        return details;
    };
    if let Some(arr) = val.get("Gpus").and_then(|v| v.as_array()) {
        for item in arr {
            if let Some(name) = item.get("Name").and_then(|n| n.as_str()) {
                let ram_gb = item
                    .get("RamBytes")
                    .and_then(|r| r.as_f64())
                    .filter(|&b| b > 0.0)
                    .map(|b| (b / 1_073_741_824.0 * 10.0).round() / 10.0);
                details.gpu_names.push((name.to_string(), ram_gb));
            }
        }
    }
    if let Some(b) = val.get("Board").and_then(|v| v.as_str()).filter(|s| !s.trim().is_empty()) {
        details.motherboard = b.to_string();
    }
    if let Some(b) = val.get("Bios").and_then(|v| v.as_str()).filter(|s| !s.trim().is_empty()) {
        details.bios_version = b.to_string();
    }
    if let Some(m) = val.get("Mem").and_then(|v| v.as_str()).filter(|s| !s.trim().is_empty()) {
        details.ram_speed_hint = m.to_string();
    }
    if let Some(d) = val.get("Disks").and_then(|v| v.as_str()).filter(|s| !s.trim().is_empty()) {
        details.storage_summary = d.to_string();
    }
    if let Some(n) = val.get("Nets").and_then(|v| v.as_str()).filter(|s| !s.trim().is_empty()) {
        details.network_summary = n.to_string();
    }
    if let Some(a) = val.get("Audio").and_then(|v| v.as_str()).filter(|s| !s.trim().is_empty()) {
        details.audio_summary = a.to_string();
    }
    if let Some(mhz) = val.get("CpuMhz").and_then(|v| v.as_f64()).filter(|&m| m > 200.0) {
        details.fallback_cpu_ghz = (mhz / 1000.0 * 100.0).round() / 100.0;
    }
    details
}

#[cfg(target_os = "macos")]
fn probe_macos_static() -> StaticOsDetails {
    let model = hidden_cmd("sysctl")
        .args(["-n", "hw.model"])
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Apple Mac".to_string());

    let mut gpu_names = Vec::new();
    if let Ok(out) = hidden_cmd("system_profiler").args(["SPDisplaysDataType"]).output() {
        let txt = String::from_utf8_lossy(&out.stdout);
        for line in txt.lines() {
            let trimmed = line.trim();
            if let Some(rest) = trimmed.strip_prefix("Chipset Model:") {
                let name = rest.trim().to_string();
                if !name.is_empty() {
                    gpu_names.push((name, None));
                }
            }
        }
    }

    StaticOsDetails {
        gpu_names,
        motherboard: model,
        bios_version: "Apple iBoot / EFI".to_string(),
        ram_speed_hint: if cfg!(target_arch = "aarch64") {
            "Unified SoC Memory"
        } else {
            "macOS System Memory"
        }
        .to_string(),
        storage_summary: read_disk_summary_from_sysinfo(),
        network_summary: read_network_summary_from_sysinfo(),
        audio_summary: "CoreAudio".to_string(),
        fallback_cpu_ghz: 0.0,
    }
}

#[cfg(target_os = "linux")]
fn probe_linux_static() -> StaticOsDetails {
    let read_dmi = |file: &str| -> String {
        std::fs::read_to_string(format!("/sys/class/dmi/id/{}", file))
            .unwrap_or_default()
            .trim()
            .to_string()
    };
    let board = format!("{} {}", read_dmi("board_vendor"), read_dmi("board_name"))
        .trim()
        .to_string();
    let bios = format!("{} {}", read_dmi("bios_vendor"), read_dmi("bios_version"))
        .trim()
        .to_string();

    let mut gpu_names = Vec::new();
    if let Ok(out) = hidden_cmd("lspci").output() {
        let txt = String::from_utf8_lossy(&out.stdout);
        for line in txt.lines() {
            if line.contains("VGA compatible controller:") || line.contains("3D controller:") {
                if let Some((_, rhs)) = line.split_once("controller:") {
                    gpu_names.push((rhs.trim().to_string(), None));
                }
            }
        }
    }

    let fallback_cpu_ghz = std::fs::read_to_string("/proc/cpuinfo")
        .ok()
        .and_then(|txt| {
            txt.lines()
                .find(|l| l.starts_with("cpu MHz"))
                .and_then(|l| l.split_once(':'))
                .and_then(|(_, v)| v.trim().parse::<f64>().ok())
                .map(|mhz| (mhz / 1000.0 * 100.0).round() / 100.0)
        })
        .unwrap_or(0.0);

    StaticOsDetails {
        gpu_names,
        motherboard: if board.is_empty() { "Linux System Board".to_string() } else { board },
        bios_version: if bios.is_empty() { "UEFI / ACPI".to_string() } else { bios },
        ram_speed_hint: "Linux Physical RAM".to_string(),
        storage_summary: read_disk_summary_from_sysinfo(),
        network_summary: read_network_summary_from_sysinfo(),
        audio_summary: "ALSA / PipeWire".to_string(),
        fallback_cpu_ghz,
    }
}

fn probe_static_details() -> StaticOsDetails {
    #[cfg(target_os = "windows")]
    {
        probe_windows_static()
    }
    #[cfg(target_os = "macos")]
    {
        probe_macos_static()
    }
    #[cfg(target_os = "linux")]
    {
        probe_linux_static()
    }
}

fn read_disk_summary_from_sysinfo() -> String {
    let disks = Disks::new_with_refreshed_list();
    let mut labels = Vec::new();
    for disk in &disks {
        let gb = disk.total_space() / 1_073_741_824;
        if gb > 0 {
            let name = disk.name().to_string_lossy();
            let mount = disk.mount_point().to_string_lossy();
            labels.push(format!("{} ({} · {} GB)", mount, name, gb));
        }
        if labels.len() >= 3 {
            break;
        }
    }
    if labels.is_empty() {
        "Local Storage".to_string()
    } else {
        labels.join(" · ")
    }
}

fn read_network_summary_from_sysinfo() -> String {
    let networks = Networks::new_with_refreshed_list();
    let mut names: Vec<String> = networks
        .keys()
        .filter(|n| !n.to_lowercase().contains("loopback") && *n != "lo")
        .take(3)
        .cloned()
        .collect();
    if names.is_empty() {
        "System Network Interface".to_string()
    } else {
        names.sort();
        names.join(" · ")
    }
}

fn collect_disk_readings(disks: &Disks) -> Vec<NativeDiskReading> {
    let mut out = Vec::new();
    for disk in disks {
        let total_b = disk.total_space();
        if total_b == 0 {
            continue;
        }
        let avail_b = disk.available_space();
        let used_b = total_b.saturating_sub(avail_b);
        let total_gb = (total_b as f64 / 1_073_741_824.0 * 10.0).round() / 10.0;
        let used_gb = (used_b as f64 / 1_073_741_824.0 * 10.0).round() / 10.0;
        let used_pct = ((used_b as f64 / total_b as f64) * 100.0).round().clamp(0.0, 100.0) as u32;
        let name = disk.name().to_string_lossy().trim().to_string();
        let mount_point = disk.mount_point().to_string_lossy().trim().to_string();
        out.push(NativeDiskReading {
            name: if name.is_empty() { mount_point.clone() } else { name },
            mount_point,
            used_gb,
            total_gb,
            used_pct,
        });
        if out.len() >= 6 {
            break;
        }
    }
    out
}

fn query_battery_state() -> NativeBatteryReading {
    #[cfg(target_os = "windows")]
    {
        let script = r#"
$b = Get-CimInstance Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining,BatteryStatus
if ($b) { "$($b.EstimatedChargeRemaining),$($b.BatteryStatus)" }
"#;
        if let Some(stdout) = run_cmd_with_timeout(
            "powershell",
            &["-NoProfile", "-NonInteractive", "-Command", script],
            Duration::from_secs(4),
        ) {
            let txt = String::from_utf8_lossy(&stdout).trim().to_string();
            if let Some((pct_s, st_s)) = txt.split_once(',') {
                if let Ok(pct) = pct_s.trim().parse::<u32>() {
                    let st = st_s.trim().parse::<u32>().unwrap_or(1);
                    let charging = matches!(st, 2 | 3 | 6 | 7 | 8 | 9);
                    return NativeBatteryReading {
                        present: true,
                        percent: pct.min(100),
                        charging,
                        discharge_w: 0.0,
                    };
                }
            }
        }
        return NativeBatteryReading {
            present: false,
            percent: 100,
            charging: true,
            discharge_w: 0.0,
        };
    }
    #[cfg(target_os = "macos")]
    {
        if let Ok(out) = hidden_cmd("pmset").args(["-g", "batt"]).output() {
            let txt = String::from_utf8_lossy(&out.stdout);
            if txt.contains("InternalBattery") {
                let pct = txt
                    .split('%')
                    .next()
                    .and_then(|before| before.split_whitespace().last())
                    .and_then(|num| num.parse::<u32>().ok())
                    .unwrap_or(100);
                let charging = txt.contains("AC Power") || txt.contains("charging") || txt.contains("charged");
                return NativeBatteryReading {
                    present: true,
                    percent: pct.min(100),
                    charging,
                    discharge_w: 0.0,
                };
            }
        }
        return NativeBatteryReading {
            present: false,
            percent: 100,
            charging: true,
            discharge_w: 0.0,
        };
    }
    #[cfg(target_os = "linux")]
    {
        if let Ok(entries) = std::fs::read_dir("/sys/class/power_supply") {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if name.starts_with("BAT") {
                    let cap = std::fs::read_to_string(entry.path().join("capacity"))
                        .ok()
                        .and_then(|s| s.trim().parse::<u32>().ok())
                        .unwrap_or(100);
                    let status = std::fs::read_to_string(entry.path().join("status")).unwrap_or_default();
                    let charging = status.trim().eq_ignore_ascii_case("Charging")
                        || status.trim().eq_ignore_ascii_case("Full");
                    return NativeBatteryReading {
                        present: true,
                        percent: cap.min(100),
                        charging,
                        discharge_w: 0.0,
                    };
                }
            }
        }
        return NativeBatteryReading {
            present: false,
            percent: 100,
            charging: true,
            discharge_w: 0.0,
        };
    }
}

fn find_component_temps(components: &Components) -> (Option<f64>, Option<f64>, Vec<Option<f64>>) {
    let mut cpu_pkg: Option<f64> = None;
    let mut storage: Option<f64> = None;
    let mut core_temps: Vec<(usize, f64)> = Vec::new();

    for comp in components {
        let Some(temp) = comp.temperature().map(|t| t as f64) else {
            continue;
        };
        if !temp.is_finite() || temp <= 0.0 || temp > 130.0 {
            continue;
        }
        let label = comp.label().to_lowercase();
        if label.contains("nvme") || label.contains("ssd") || label.contains("drive") || label.contains("composite") {
            storage = Some(storage.map_or(temp, |prev| prev.max(temp)));
            continue;
        }
        if label.contains("package") || label.contains("tctl") || label.contains("tdie") || label.contains("soc") || label.contains("cpu") {
            cpu_pkg = Some(cpu_pkg.map_or(temp, |prev| prev.max(temp)));
        }
        if label.contains("core") {
            let digits: String = label.chars().filter(|c| c.is_ascii_digit()).collect();
            if let Ok(idx) = digits.parse::<usize>() {
                core_temps.push((idx, temp));
            }
            if cpu_pkg.is_none() {
                cpu_pkg = Some(temp);
            }
        }
    }

    let max_idx = core_temps.iter().map(|(i, _)| *i).max().unwrap_or(0);
    let mut mapped = vec![None; if core_temps.is_empty() { 0 } else { max_idx + 1 }];
    for (idx, t) in core_temps {
        if let Some(slot) = mapped.get_mut(idx) {
            *slot = Some(t);
        }
    }
    (cpu_pkg, storage, mapped)
}

fn default_static_details() -> StaticOsDetails {
    StaticOsDetails {
        gpu_names: Vec::new(),
        motherboard: "System Motherboard".to_string(),
        bios_version: "UEFI / BIOS".to_string(),
        ram_speed_hint: "Physical System Memory".to_string(),
        storage_summary: "Local Storage".to_string(),
        network_summary: "System Network Interface".to_string(),
        audio_summary: "System Audio".to_string(),
        fallback_cpu_ghz: 0.0,
    }
}

impl MonitorState {
    /// Instant, zero-subprocess initialization so the window appears immediately
    /// even on low-end dual-core PCs (e.g. Intel i3-5005U / 4 GB RAM / HDD).
    fn new() -> Self {
        let now = Instant::now();
        Self {
            sys: System::new(),
            components: Components::new(),
            disks: Disks::new(),
            networks: Networks::new(),
            static_details: default_static_details(),
            last_poll: now,
            last_nvidia_check: None,
            nvidia_available: None,
            cached_nvidia: Vec::new(),
            last_battery_check: None,
            cached_battery: NativeBatteryReading {
                present: false,
                percent: 100,
                charging: true,
                discharge_w: 0.0,
            },
            last_os_temp_check: None,
            cached_acpi_cpu_temp: None,
            cached_storage_temp: None,
            last_proc_check: None,
            cached_top_procs: Vec::new(),
            cached_proc_count: 0,
            cached_disk_read_mbs: 0.0,
            cached_disk_write_mbs: 0.0,
        }
    }
}

/// Runs slow OS/WMI/PowerShell/NVIDIA queries safely in a background thread
/// without holding the MonitorState lock so the UI never freezes.
fn spawn_background_probe_loop(state: Arc<Mutex<MonitorState>>) {
    std::thread::spawn(move || {
        // Initial one-shot static hardware discovery (timeout-guarded)
        let details = probe_static_details();
        if let Ok(mut guard) = state.lock() {
            guard.static_details = details;
        }

        let mut last_battery = Instant::now() - Duration::from_secs(60);
        let mut last_thermal = Instant::now() - Duration::from_secs(120);
        let mut last_nvidia = Instant::now() - Duration::from_secs(10);
        let mut thermal_backoff = Duration::from_secs(12);

        loop {
            let check_nvidia = state
                .lock()
                .ok()
                .map(|g| g.nvidia_available != Some(false))
                .unwrap_or(false);

            if check_nvidia && last_nvidia.elapsed() >= Duration::from_secs(3) {
                let (avail, gpus) = query_nvidia_smi();
                last_nvidia = Instant::now();
                if let Ok(mut guard) = state.lock() {
                    if !avail && guard.nvidia_available.is_none() {
                        guard.nvidia_available = Some(false);
                    } else if avail {
                        guard.nvidia_available = Some(true);
                        guard.cached_nvidia = gpus;
                    }
                    guard.last_nvidia_check = Some(last_nvidia);
                }
            }

            if last_battery.elapsed() >= Duration::from_secs(20) {
                let batt = query_battery_state();
                last_battery = Instant::now();
                if let Ok(mut guard) = state.lock() {
                    guard.cached_battery = batt;
                    guard.last_battery_check = Some(last_battery);
                }
            }

            if last_thermal.elapsed() >= thermal_backoff {
                let (acpi_c, disk_c) = query_os_thermal_fallback();
                last_thermal = Instant::now();
                // Back off to 60s when unavailable so low-end/HDD laptops never thrash PowerShell.
                thermal_backoff = if acpi_c.is_none() && disk_c.is_none() {
                    Duration::from_secs(60)
                } else {
                    Duration::from_secs(12)
                };
                if let Ok(mut guard) = state.lock() {
                    guard.cached_acpi_cpu_temp = acpi_c;
                    guard.cached_storage_temp = disk_c;
                    guard.last_os_temp_check = Some(last_thermal);
                }
            }

            std::thread::sleep(Duration::from_secs(1));
        }
    });
}

#[tauri::command]
fn get_native_telemetry(state: tauri::State<'_, Arc<Mutex<MonitorState>>>) -> Result<NativeTelemetryPayload, String> {
    let mut guard = state.lock().map_err(|_| "Monitor state lock failed".to_string())?;
    let elapsed_sec = guard.last_poll.elapsed().as_secs_f64().max(0.25);
    guard.last_poll = Instant::now();

    guard.sys.refresh_cpu_all();
    guard.sys.refresh_memory();
    guard.components.refresh(true);
    guard.disks.refresh(true);
    guard.networks.refresh(true);

    let mut net_rx_bytes: u64 = 0;
    let mut net_tx_bytes: u64 = 0;
    for (name, data) in &guard.networks {
        let lower = name.to_lowercase();
        if lower.contains("loopback") || lower == "lo" {
            continue;
        }
        net_rx_bytes = net_rx_bytes.saturating_add(data.received());
        net_tx_bytes = net_tx_bytes.saturating_add(data.transmitted());
    }
    let net_rx_kbps = ((net_rx_bytes as f64 / 1024.0) / elapsed_sec * 10.0).round() / 10.0;
    let net_tx_kbps = ((net_tx_bytes as f64 / 1024.0) / elapsed_sec * 10.0).round() / 10.0;

    if guard
        .last_proc_check
        .map_or(true, |t| t.elapsed() >= Duration::from_secs(3))
    {
        let proc_elapsed = guard
            .last_proc_check
            .map_or(1.0, |t| t.elapsed().as_secs_f64().max(0.5));
        guard.sys.refresh_processes(ProcessesToUpdate::All, true);
        let mut total_read_b: u64 = 0;
        let mut total_write_b: u64 = 0;
        let mut list: Vec<NativeProcessReading> = guard
            .sys
            .processes()
            .iter()
            .map(|(pid, p)| {
                let du = p.disk_usage();
                total_read_b = total_read_b.saturating_add(du.read_bytes);
                total_write_b = total_write_b.saturating_add(du.written_bytes);
                NativeProcessReading {
                    pid: pid.as_u32(),
                    name: p.name().to_string_lossy().to_string(),
                    cpu_pct: (p.cpu_usage() as f64 * 10.0).round() / 10.0,
                    memory_mb: (p.memory() as f64 / 1_048_576.0 * 10.0).round() / 10.0,
                }
            })
            .collect();
        guard.cached_proc_count = list.len();
        guard.cached_disk_read_mbs = ((total_read_b as f64 / 1_048_576.0) / proc_elapsed * 100.0).round() / 100.0;
        guard.cached_disk_write_mbs = ((total_write_b as f64 / 1_048_576.0) / proc_elapsed * 100.0).round() / 100.0;
        list.sort_by(|a, b| {
            b.cpu_pct
                .partial_cmp(&a.cpu_pct)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then_with(|| {
                    b.memory_mb
                        .partial_cmp(&a.memory_mb)
                        .unwrap_or(std::cmp::Ordering::Equal)
                })
        });
        list.truncate(12);
        guard.cached_top_procs = list;
        guard.last_proc_check = Some(Instant::now());
    }

    let (raw_cpu_temp, raw_storage_temp, per_core_temps) = find_component_temps(&guard.components);
    let cpu_package_temp_c = raw_cpu_temp.or(guard.cached_acpi_cpu_temp);
    let storage_temp_c = raw_storage_temp.or(guard.cached_storage_temp);

    let cpus = guard.sys.cpus();
    let cpu_name = cpus
        .first()
        .map(|c| c.brand().trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "System Processor".to_string());
    let cpu_short_name = shorten_cpu_name(&cpu_name);
    let cpu_vendor = detected_vendor(&cpu_name).to_string();
    let cpu_load_pct = guard.sys.global_cpu_usage().round().clamp(0.0, 100.0) as u32;

    let mut max_freq_mhz: u64 = 0;
    let mut cores = Vec::with_capacity(cpus.len());
    for (idx, cpu) in cpus.iter().enumerate() {
        let freq_mhz = cpu.frequency();
        if freq_mhz > max_freq_mhz {
            max_freq_mhz = freq_mhz;
        }
        let clock_ghz = if freq_mhz > 0 {
            (freq_mhz as f64 / 1000.0 * 100.0).round() / 100.0
        } else {
            guard.static_details.fallback_cpu_ghz
        };
        let load_pct = cpu.cpu_usage().round().clamp(0.0, 100.0) as u32;
        let core_temp = per_core_temps
            .get(idx)
            .copied()
            .flatten()
            .or(cpu_package_temp_c);
        cores.push(NativeCoreReading {
            id: format!("c{}", idx),
            label: format!("THREAD #{}", idx),
            load_pct,
            clock_ghz,
            temp_c: core_temp.map(|t| (t * 10.0).round() / 10.0),
        });
    }

    let cpu_clock_ghz = if max_freq_mhz > 0 {
        (max_freq_mhz as f64 / 1000.0 * 100.0).round() / 100.0
    } else {
        guard.static_details.fallback_cpu_ghz
    };
    let mem_total_gb = (guard.sys.total_memory() as f64 / 1_073_741_824.0 * 10.0).round() / 10.0;
    let mem_used_gb = (guard.sys.used_memory() as f64 / 1_073_741_824.0 * 10.0).round() / 10.0;
    let mem_load_pct = if guard.sys.total_memory() > 0 {
        ((guard.sys.used_memory() as f64 / guard.sys.total_memory() as f64) * 100.0)
            .round()
            .clamp(0.0, 100.0) as u32
    } else {
        0
    };

    let gpus = if !guard.cached_nvidia.is_empty() {
        let mut combined = guard.cached_nvidia.clone();
        for (idx, (name, vram)) in guard.static_details.gpu_names.iter().enumerate() {
            if !combined.iter().any(|g| g.name.eq_ignore_ascii_case(name)) {
                combined.push(NativeGpuReading {
                    id: format!("gpu-os-{}", idx),
                    name: name.clone(),
                    is_discrete: is_discrete_gpu_name(name),
                    temp_c: None,
                    load_pct: None,
                    clock_mhz: None,
                    power_w: None,
                    vram_used_gb: None,
                    vram_total_gb: *vram,
                });
            }
        }
        combined
    } else if !guard.static_details.gpu_names.is_empty() {
        guard
            .static_details
            .gpu_names
            .iter()
            .enumerate()
            .map(|(idx, (name, vram))| NativeGpuReading {
                id: format!("gpu-os-{}", idx),
                name: name.clone(),
                is_discrete: is_discrete_gpu_name(name),
                temp_c: None,
                load_pct: None,
                clock_mhz: None,
                power_w: None,
                vram_used_gb: None,
                vram_total_gb: *vram,
            })
            .collect()
    } else {
        Vec::new()
    };

    let disks = collect_disk_readings(&guard.disks);
    let os_label = System::long_os_version().unwrap_or_else(|| "Desktop OS".to_string());
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    Ok(NativeTelemetryPayload {
        is_desktop: true,
        platform: detected_platform().to_string(),
        os_label,
        cpu_name,
        cpu_short_name,
        cpu_vendor,
        cpu_clock_ghz,
        cpu_load_pct,
        cpu_package_temp_c: cpu_package_temp_c.map(|t| (t * 10.0).round() / 10.0),
        cpu_power_w: None,
        storage_temp_c: storage_temp_c.map(|t| (t * 10.0).round() / 10.0),
        fan_rpm: None,
        is_unified_memory: cfg!(all(target_os = "macos", target_arch = "aarch64")),
        cores,
        gpus,
        mem_used_gb,
        mem_total_gb,
        mem_load_pct,
        battery: guard.cached_battery.clone(),
        net_rx_kbps,
        net_tx_kbps,
        disk_read_mbs: guard.cached_disk_read_mbs,
        disk_write_mbs: guard.cached_disk_write_mbs,
        disks,
        process_count: guard.cached_proc_count,
        top_processes: guard.cached_top_procs.clone(),
        uptime_seconds: System::uptime(),
        timestamp,
    })
}

#[tauri::command]
fn get_native_specs(state: tauri::State<'_, Arc<Mutex<MonitorState>>>) -> Result<NativeSystemSpecs, String> {
    let guard = state.lock().map_err(|_| "Monitor state lock failed".to_string())?;
    let cpus = guard.sys.cpus();
    let cpu_name = cpus
        .first()
        .map(|c| c.brand().trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "System Processor".to_string());
    let physical = guard.sys.physical_core_count().unwrap_or(cpus.len());
    let logical = cpus.len();
    let total_gb = (guard.sys.total_memory() as f64 / 1_073_741_824.0 * 10.0).round() / 10.0;
    let gpu_summary = if guard.static_details.gpu_names.is_empty() {
        "System Graphics Adapter".to_string()
    } else {
        guard
            .static_details
            .gpu_names
            .iter()
            .map(|(n, _)| n.as_str())
            .collect::<Vec<_>>()
            .join(" + ")
    };

    Ok(NativeSystemSpecs {
        os_name: System::long_os_version().unwrap_or_else(|| "Desktop OS".to_string()),
        os_build: System::os_version().unwrap_or_else(|| "Native Build".to_string()),
        architecture: System::cpu_arch(),
        platform: detected_platform().to_string(),
        cpu_name,
        cpu_topology: format!("{} Physical Cores / {} Logical Threads", physical, logical),
        cpu_socket: "Native System Socket".to_string(),
        cpu_stepping: std::env::consts::ARCH.to_string(),
        cpu_cache: "OS Reported Hardware Cache".to_string(),
        cpu_tdp: "Read-Only Power Envelope".to_string(),
        cpu_tj_max: "OS Thermal Threshold".to_string(),
        ram_config: format!("{} GB Installed ({})", total_gb, guard.static_details.ram_speed_hint),
        ram_timings: guard.static_details.ram_speed_hint.clone(),
        motherboard: guard.static_details.motherboard.clone(),
        bios_version: guard.static_details.bios_version.clone(),
        security_flags: "Read-Only OS Query · Zero Kernel Driver Injection".to_string(),
        gpu_summary,
        gpu_link: if guard.cached_nvidia.is_empty() {
            "OS Display Driver".to_string()
        } else {
            "NVML / nvidia-smi Live Read-Only".to_string()
        },
        display_summary: "Primary Desktop Display".to_string(),
        storage_summary: guard.static_details.storage_summary.clone(),
        storage_health: "Live Mounted Volumes".to_string(),
        network_summary: guard.static_details.network_summary.clone(),
        audio_summary: guard.static_details.audio_summary.clone(),
        power_profile: if guard.cached_battery.present {
            if guard.cached_battery.charging {
                "AC Power Connected".to_string()
            } else {
                "On Battery".to_string()
            }
        } else {
            "AC Mains Desktop".to_string()
        },
        battery_health: if guard.cached_battery.present {
            format!("{}% Charge", guard.cached_battery.percent)
        } else {
            "Desktop / AC Mains (No Battery)".to_string()
        },
        driver_backend: "Native Tauri 2 + sysinfo 0.33 + OS Read-Only APIs".to_string(),
        elevation_status: "Standard Read-Only User Telemetry".to_string(),
        anti_cheat_mode: "ON · Zero DLL injection, zero DXGI/Vulkan hooks, read-only OS queries".to_string(),
    })
}

#[tauri::command]
fn set_always_on_top(window: tauri::WebviewWindow, enabled: bool) -> Result<(), String> {
    window
        .set_always_on_top(enabled)
        .map_err(|e| format!("Failed to update Always on Top: {}", e))
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeInstallInfo {
    pub current_version: String,
    pub platform: String,
    pub app_folder: String,
    pub app_size_label: String,
    pub data_folder: String,
    pub data_size_label: String,
}

fn dir_size_bytes(path: &std::path::Path) -> u64 {
    let Ok(entries) = std::fs::read_dir(path) else {
        return 0;
    };
    let mut total: u64 = 0;
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            total = total.saturating_add(dir_size_bytes(&p));
        } else if let Ok(meta) = entry.metadata() {
            total = total.saturating_add(meta.len());
        }
    }
    total
}

fn format_bytes_label(bytes: u64, exists: bool) -> String {
    if !exists {
        return "Not created".to_string();
    }
    if bytes == 0 {
        return "0 KB".to_string();
    }
    if bytes >= 1024 * 1024 {
        format!("{:.1} MB", (bytes as f64) / (1024.0 * 1024.0))
    } else {
        format!("{:.0} KB", (bytes as f64) / 1024.0)
    }
}

#[tauri::command]
fn get_install_info() -> NativeInstallInfo {
    let raw_app_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()));
    #[cfg(target_os = "macos")]
    let app_dir = raw_app_dir.map(|d| {
        if d.ends_with("Contents/MacOS") {
            d.parent()
                .and_then(|contents| contents.parent())
                .map(|app| app.to_path_buf())
                .unwrap_or(d)
        } else {
            d
        }
    });
    #[cfg(not(target_os = "macos"))]
    let app_dir = raw_app_dir;
    let app_folder_str = app_dir
        .as_ref()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|| "Unknown".to_string());
    let app_exists = app_dir.as_ref().map(|p| p.exists()).unwrap_or(false);
    let app_bytes = app_dir.as_deref().map(dir_size_bytes).unwrap_or(0);

    #[cfg(target_os = "windows")]
    let data_path = std::env::var("LOCALAPPDATA")
        .map(|v| std::path::PathBuf::from(v).join("io.github.kartiikstar.statdeck"))
        .ok();
    #[cfg(target_os = "macos")]
    let data_path = std::env::var("HOME")
        .map(|v| {
            std::path::PathBuf::from(v)
                .join("Library")
                .join("Application Support")
                .join("io.github.kartiikstar.statdeck")
        })
        .ok();
    #[cfg(target_os = "linux")]
    let data_path = std::env::var("HOME")
        .map(|v| {
            std::path::PathBuf::from(v)
                .join(".local")
                .join("share")
                .join("io.github.kartiikstar.statdeck")
        })
        .ok();

    let data_folder_str = data_path
        .as_ref()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|| "Unknown".to_string());
    let data_exists = data_path.as_ref().map(|p| p.exists()).unwrap_or(false);
    let data_bytes = data_path.as_deref().map(dir_size_bytes).unwrap_or(0);

    NativeInstallInfo {
        current_version: env!("CARGO_PKG_VERSION").to_string(),
        platform: detected_platform().to_string(),
        app_folder: app_folder_str,
        app_size_label: format_bytes_label(app_bytes, app_exists),
        data_folder: data_folder_str,
        data_size_label: format_bytes_label(data_bytes, data_exists),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    std::panic::set_hook(Box::new(|info| {
        log_startup_error(&format!("PANIC: {}", info));
    }));

    let state = Arc::new(Mutex::new(MonitorState::new()));
    let bg_state = Arc::clone(&state);

    let result = tauri::Builder::default()
        .manage(state)
        .setup(move |_app| {
            spawn_background_probe_loop(bg_state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_native_telemetry,
            get_native_specs,
            set_always_on_top,
            get_install_info
        ])
        .run(tauri::generate_context!());

    if let Err(err) = result {
        log_startup_error(&format!("TAURI RUN ERROR: {}", err));
    }
}
