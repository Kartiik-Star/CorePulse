use serde::Serialize;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::time::Duration;

#[derive(Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeepSensorSnapshot {
    pub source_name: Option<String>,
    pub cpu_package_temp_c: Option<f64>,
    pub cpu_power_w: Option<f64>,
    pub storage_temp_c: Option<f64>,
    pub fan_rpm: Option<u32>,
    pub per_core_temps: Vec<(usize, f64)>,
    pub lhm_bridge_active: bool,
    pub gpu_temp_fallback_c: Option<f64>,
    pub gpu_load_fallback_pct: Option<u32>,
    pub gpu_power_fallback_w: Option<f64>,
    pub gpu_fan_fallback_rpm: Option<u32>,
    pub gpu_vram_used_fallback_gb: Option<f64>,
    pub gpu_vram_total_fallback_gb: Option<f64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SensorToolEntry {
    pub id: String,
    pub name: String,
    pub component: String,
    pub license: String,
    pub status: String, // "active" | "installed" | "missing"
    pub detail: String,
    pub detected_path: Option<String>,
    pub download_url: String,
    pub one_line_cmd: String,
    pub steps: Vec<String>,
    pub unlocks_temps: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareSensorHubReport {
    pub platform: String,
    pub cpu_vendor: String,
    pub detected_stack: String,
    pub gpu_vendors: Vec<String>,
    pub deep_source_active: Option<String>,
    pub lhm_bridge_active: bool,
    pub pawnio_installed: bool,
    pub local_pawnio_setup_found: bool,
    pub tools: Vec<SensorToolEntry>,
}

#[allow(dead_code)]
fn find_exe_on_path(names: &[&str]) -> Option<String> {
    let path_var = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&path_var) {
        for name in names {
            let candidate = dir.join(name);
            if candidate.is_file() {
                return Some(candidate.to_string_lossy().to_string());
            }
        }
    }
    None
}

#[allow(dead_code)]
fn first_existing_file(candidates: &[&str]) -> Option<String> {
    for c in candidates {
        if std::path::Path::new(c).is_file() {
            return Some((*c).to_string());
        }
    }
    None
}

fn detect_gpu_vendors(gpu_names: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    let mut push_unique = |label: &str| {
        if !out.iter().any(|x: &String| x == label) {
            out.push(label.to_string());
        }
    };
    for name in gpu_names {
        let lower = name.to_lowercase();
        if lower.contains("nvidia") || lower.contains("geforce") || lower.contains("rtx") || lower.contains("gtx") || lower.contains("quadro") {
            push_unique("NVIDIA");
        } else if lower.contains("amd") || lower.contains("radeon") || lower.contains("rx ") {
            push_unique("AMD");
        } else if lower.contains("intel") || lower.contains("iris") || lower.contains("uhd") || lower.contains("arc ") || lower.contains("hd graphics") {
            push_unique("Intel");
        } else if lower.contains("apple") {
            push_unique("Apple");
        }
    }
    if out.is_empty() && cfg!(all(target_os = "macos", target_arch = "aarch64")) {
        out.push("Apple".to_string());
    }
    out
}

pub fn detect_pawnio_installed() -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        first_existing_file(&[
            r"C:\Windows\System32\drivers\PawnIO.sys",
            r"C:\Program Files\PawnIO\PawnIOUtil.exe",
            r"C:\Program Files\PawnIO\PawnIO.sys",
            r"C:\Program Files (x86)\PawnIO\PawnIOUtil.exe",
            r"C:\Program Files (x86)\PawnIO\PawnIO.sys",
        ])
    }
    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

pub fn detect_local_pawnio_setup() -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                let local_setup = dir.join("PawnIO_setup.exe");
                if local_setup.is_file() {
                    return Some(local_setup.to_string_lossy().to_string());
                }
            }
        }
        None
    }
    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

pub fn detect_lhm_exe() -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        if let Some(p) = first_existing_file(&[
            r"C:\Program Files\LibreHardwareMonitor\LibreHardwareMonitor.exe",
            r"C:\Program Files (x86)\LibreHardwareMonitor\LibreHardwareMonitor.exe",
        ]) {
            return Some(p);
        }
        if let Some(local) = std::env::var_os("LOCALAPPDATA") {
            let base = std::path::PathBuf::from(local).join("Programs").join("LibreHardwareMonitor").join("LibreHardwareMonitor.exe");
            if base.is_file() {
                return Some(base.to_string_lossy().to_string());
            }
            let wg = std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default())
                .join("Microsoft")
                .join("WinGet")
                .join("Links")
                .join("LibreHardwareMonitor.exe");
            if wg.is_file() {
                return Some(wg.to_string_lossy().to_string());
            }
        }
        find_exe_on_path(&["LibreHardwareMonitor.exe"])
    }
    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

pub fn detect_presentmon_exe() -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        first_existing_file(&[
            r"C:\Program Files\Intel\PresentMon\PresentMon.exe",
            r"C:\Program Files\PresentMon\PresentMon.exe",
        ])
        .or_else(|| find_exe_on_path(&["PresentMon.exe", "presentmon.exe"]))
    }
    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

pub fn detect_rtss_exe() -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        first_existing_file(&[
            r"C:\Program Files (x86)\RivaTuner Statistics Server\RTSS.exe",
            r"C:\Program Files\RivaTuner Statistics Server\RTSS.exe",
        ])
    }
    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

#[allow(dead_code)]
fn parse_lhm_number(raw: &str) -> Option<f64> {
    let cleaned = raw
        .trim()
        .split_whitespace()
        .next()?
        .replace(',', ".");
    cleaned.parse::<f64>().ok().filter(|v| v.is_finite())
}

#[allow(dead_code)]
fn walk_lhm_node(node: &serde_json::Value, parent_hint: &str, out: &mut DeepSensorSnapshot) {
    let text = node.get("Text").and_then(|v| v.as_str()).unwrap_or("");
    let val_str = node.get("Value").and_then(|v| v.as_str()).unwrap_or("");
    let lower_text = text.to_lowercase();
    let lower_parent = parent_hint.to_lowercase();

    let combined_hint = if lower_text.contains("cpu")
        || lower_text.contains("intel")
        || lower_text.contains("amd")
        || lower_text.contains("ryzen")
        || lower_text.contains("nvme")
        || lower_text.contains("ssd")
        || lower_text.contains("gpu")
        || lower_text.contains("nvidia")
        || lower_text.contains("radeon")
        || lower_text.contains("geforce")
    {
        text.to_string()
    } else {
        parent_hint.to_string()
    };

    if !val_str.is_empty() && val_str != "-" {
        if let Some(num) = parse_lhm_number(val_str) {
            if val_str.contains("°C") && num > 0.0 && num <= 130.0 {
                if lower_text.contains("cpu package")
                    || lower_text.contains("tctl/tdie")
                    || lower_text.contains("core (tctl")
                    || (lower_parent.contains("cpu") && (lower_text == "core max" || lower_text == "core average"))
                {
                    out.cpu_package_temp_c = Some(out.cpu_package_temp_c.map_or(num, |prev| prev.max(num)));
                } else if (lower_text.starts_with("cpu core #") || lower_text.starts_with("p-core #") || lower_text.starts_with("e-core #")) && !lower_text.contains("distance") {
                    let digits: String = lower_text.chars().filter(|c| c.is_ascii_digit()).collect();
                    if let Ok(idx) = digits.parse::<usize>() {
                        out.per_core_temps.push((idx.saturating_sub(1), num));
                    }
                } else if (lower_parent.contains("nvme") || lower_parent.contains("ssd") || lower_text.contains("composite")) && lower_text.contains("temp") {
                    out.storage_temp_c = Some(out.storage_temp_c.map_or(num, |prev| prev.max(num)));
                } else if (lower_parent.contains("gpu") || lower_parent.contains("radeon") || lower_parent.contains("nvidia") || lower_parent.contains("geforce"))
                    && lower_text.contains("gpu core")
                {
                    out.gpu_temp_fallback_c = Some(num);
                }
            } else if val_str.contains(" W") && num >= 0.0 && num < 1000.0 {
                if lower_text.contains("cpu package")
                    || lower_text == "package"
                    || (lower_parent.contains("cpu") && lower_text.contains("package"))
                {
                    out.cpu_power_w = Some(num);
                } else if lower_text.contains("gpu package") || lower_text.contains("gpu board") {
                    out.gpu_power_fallback_w = Some(num);
                }
            } else if val_str.contains("RPM") && num >= 100.0 && num < 15000.0 {
                let rpm = num.round() as u32;
                if lower_text.contains("cpu") || out.fan_rpm.is_none() {
                    out.fan_rpm = Some(rpm);
                }
            }
        }
    }

    if let Some(children) = node.get("Children").and_then(|v| v.as_array()) {
        for child in children {
            walk_lhm_node(child, &combined_hint, out);
        }
    }
}

#[allow(dead_code)]
fn decode_http_chunked(data: &[u8]) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(data.len());
    let mut pos = 0;
    while pos < data.len() {
        let line_end = data[pos..].windows(2).position(|w| w == b"\r\n")?;
        let size_line = std::str::from_utf8(&data[pos..pos + line_end]).ok()?.trim();
        let size_hex = size_line.split(';').next()?.trim();
        let chunk_size = usize::from_str_radix(size_hex, 16).ok()?;
        pos += line_end + 2;
        if chunk_size == 0 {
            return Some(out);
        }
        if pos + chunk_size > data.len() {
            return None;
        }
        out.extend_from_slice(&data[pos..pos + chunk_size]);
        pos += chunk_size;
        if pos + 2 <= data.len() && &data[pos..pos + 2] == b"\r\n" {
            pos += 2;
        }
    }
    Some(out)
}

/// Non-blocking 150ms probe of optional local LibreHardwareMonitor Remote Web Server
/// (supports IPv4/IPv6 and chunked HTTP transfer encoding).
#[allow(dead_code)]
pub fn probe_lhm_http() -> Option<DeepSensorSnapshot> {
    let candidates = ["127.0.0.1:8085", "[::1]:8085"];
    let mut stream = None;
    for host in candidates {
        if let Ok(addr) = host.parse::<SocketAddr>() {
            if let Ok(s) = TcpStream::connect_timeout(&addr, Duration::from_millis(160)) {
                stream = Some(s);
                break;
            }
        }
    }
    let mut stream = stream?;
    let _ = stream.set_read_timeout(Some(Duration::from_millis(450)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(200)));

    let req = b"GET /data.json HTTP/1.1\r\nHost: 127.0.0.1:8085\r\nConnection: close\r\n\r\n";
    stream.write_all(req).ok()?;

    let mut raw = Vec::with_capacity(65536);
    let _ = stream.take(4 * 1024 * 1024).read_to_end(&mut raw);
    let sep = raw.windows(4).position(|w| w == b"\r\n\r\n")?;
    let headers = String::from_utf8_lossy(&raw[..sep]).to_lowercase();
    let body_raw = &raw[(sep + 4)..];
    let decoded_owned;
    let body: &[u8] = if headers.contains("transfer-encoding: chunked") {
        decoded_owned = decode_http_chunked(body_raw)?;
        &decoded_owned
    } else {
        body_raw
    };
    let json: serde_json::Value = serde_json::from_slice(body).ok()?;

    let mut snap = DeepSensorSnapshot {
        source_name: Some("LibreHardwareMonitor (Local API)".to_string()),
        lhm_bridge_active: true,
        ..Default::default()
    };
    walk_lhm_node(&json, "", &mut snap);
    Some(snap)
}

#[cfg(target_os = "linux")]
pub fn probe_linux_deep_sensors() -> DeepSensorSnapshot {
    let mut snap = DeepSensorSnapshot {
        source_name: Some("Linux hwmon / sysfs".to_string()),
        ..Default::default()
    };

    // 1. Read motherboard / CPU fan RPM directly from /sys/class/hwmon
    if let Ok(entries) = std::fs::read_dir("/sys/class/hwmon") {
        for entry in entries.flatten() {
            let dir = entry.path();
            let chip = std::fs::read_to_string(dir.join("name"))
                .unwrap_or_default()
                .trim()
                .to_lowercase();
            for idx in 1..=6 {
                let fan_path = dir.join(format!("fan{}_input", idx));
                if let Ok(raw) = std::fs::read_to_string(&fan_path) {
                    if let Ok(rpm) = raw.trim().parse::<u32>() {
                        if rpm >= 100 && rpm < 15000 {
                            if chip.contains("amdgpu") {
                                snap.gpu_fan_fallback_rpm = Some(rpm);
                            } else if snap.fan_rpm.is_none() {
                                snap.fan_rpm = Some(rpm);
                            }
                        }
                    }
                }
            }
        }
    }

    // 2. Read native AMD/Intel GPU metrics directly from /sys/class/drm/card*
    if let Ok(cards) = std::fs::read_dir("/sys/class/drm") {
        for entry in cards.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if !name.starts_with("card") || name.contains('-') {
                continue;
            }
            let dev = entry.path().join("device");
            if let Ok(busy_raw) = std::fs::read_to_string(dev.join("gpu_busy_percent")) {
                if let Ok(pct) = busy_raw.trim().parse::<u32>() {
                    snap.gpu_load_fallback_pct = Some(pct.min(100));
                }
            }
            if let (Ok(used_s), Ok(total_s)) = (
                std::fs::read_to_string(dev.join("mem_info_vram_used")),
                std::fs::read_to_string(dev.join("mem_info_vram_total")),
            ) {
                if let (Ok(u), Ok(t)) = (used_s.trim().parse::<u64>(), total_s.trim().parse::<u64>()) {
                    if t > 0 {
                        snap.gpu_vram_used_fallback_gb = Some((u as f64 / 1_073_741_824.0 * 10.0).round() / 10.0);
                        snap.gpu_vram_total_fallback_gb = Some((t as f64 / 1_073_741_824.0 * 10.0).round() / 10.0);
                    }
                }
            }
            if let Ok(hwmons) = std::fs::read_dir(dev.join("hwmon")) {
                for hw in hwmons.flatten() {
                    let hpath = hw.path();
                    if let Ok(t_s) = std::fs::read_to_string(hpath.join("temp1_input")) {
                        if let Ok(mc) = t_s.trim().parse::<f64>() {
                            if mc > 1000.0 && mc < 130_000.0 {
                                snap.gpu_temp_fallback_c = Some((mc / 100.0).round() / 10.0);
                            }
                        }
                    }
                    if let Ok(p_s) = std::fs::read_to_string(hpath.join("power1_average")) {
                        if let Ok(uw) = p_s.trim().parse::<f64>() {
                            if uw > 0.0 && uw < 1_000_000_000.0 {
                                snap.gpu_power_fallback_w = Some((uw / 100_000.0).round() / 10.0);
                            }
                        }
                    }
                }
            }
        }
    }

    snap
}

#[cfg(target_os = "macos")]
pub fn probe_macos_deep_sensors() -> DeepSensorSnapshot {
    let mut snap = DeepSensorSnapshot::default();
    if let Some(bin) = first_existing_file(&["/opt/homebrew/bin/macmon", "/usr/local/bin/macmon"])
        .or_else(|| find_exe_on_path(&["macmon"]))
    {
        if let Ok(output) = std::process::Command::new(&bin)
            .args(["pipe", "-s", "1"])
            .output()
        {
            if output.status.success() {
                if let Ok(val) = serde_json::from_slice::<serde_json::Value>(&output.stdout) {
                    snap.source_name = Some("macmon (Apple Silicon MIT)".to_string());
                    if let Some(t) = val.get("temp").and_then(|v| v.get("cpu_temp_avg")).and_then(|v| v.as_f64()) {
                        if t > 0.0 && t < 130.0 {
                            snap.cpu_package_temp_c = Some((t * 10.0).round() / 10.0);
                        }
                    }
                    if let Some(g) = val.get("temp").and_then(|v| v.get("gpu_temp_avg")).and_then(|v| v.as_f64()) {
                        if g > 0.0 && g < 130.0 {
                            snap.gpu_temp_fallback_c = Some((g * 10.0).round() / 10.0);
                        }
                    }
                    if let Some(w) = val.get("cpu_power").and_then(|v| v.as_f64()) {
                        if w >= 0.0 && w < 300.0 {
                            snap.cpu_power_w = Some((w * 10.0).round() / 10.0);
                        }
                    }
                    if let Some(gw) = val.get("gpu_power").and_then(|v| v.as_f64()) {
                        if gw >= 0.0 && gw < 300.0 {
                            snap.gpu_power_fallback_w = Some((gw * 10.0).round() / 10.0);
                        }
                    }
                }
            }
        }
    } else if let Some(bin) = first_existing_file(&["/opt/homebrew/bin/osx-cpu-temp", "/usr/local/bin/osx-cpu-temp"])
        .or_else(|| find_exe_on_path(&["osx-cpu-temp"]))
    {
        if let Ok(output) = std::process::Command::new(&bin).output() {
            if output.status.success() {
                let txt = String::from_utf8_lossy(&output.stdout);
                if let Some(num) = parse_lhm_number(&txt) {
                    if num > 0.0 && num < 130.0 {
                        snap.source_name = Some("osx-cpu-temp (MIT)".to_string());
                        snap.cpu_package_temp_c = Some((num * 10.0).round() / 10.0);
                    }
                }
            }
        }
    }
    snap
}

pub fn build_sensor_hub_report(
    platform: &str,
    cpu_vendor: &str,
    gpu_names: &[String],
    nvidia_path: Option<&str>,
    deep: &DeepSensorSnapshot,
) -> HardwareSensorHubReport {
    let gpu_vendors = detect_gpu_vendors(gpu_names);
    let has_nvidia = gpu_vendors.iter().any(|v| v == "NVIDIA");
    let has_amd = gpu_vendors.iter().any(|v| v == "AMD");
    let has_intel_gpu = gpu_vendors.iter().any(|v| v == "Intel");

    #[allow(unused_variables)]
    let pawnio_path = detect_pawnio_installed();
    #[allow(unused_variables)]
    let lhm_path = detect_lhm_exe();
    let mut tools = Vec::new();

    #[cfg(target_os = "windows")]
    {
        tools.push(SensorToolEntry {
            id: "win-pdh".to_string(),
            name: "Win32 PDH Live Counters".to_string(),
            component: "CPU Turbo GHz · Disk R/W · Network".to_string(),
            license: "Built-in OS".to_string(),
            status: "active".to_string(),
            detail: "Automatically running with zero drivers. Measures real Turbo clock % and physical disk bytes/sec.".to_string(),
            detected_path: Some("pdh.dll".to_string()),
            download_url: "https://learn.microsoft.com/en-us/windows/win32/perfctrs/performance-counters-portal".to_string(),
            one_line_cmd: String::new(),
            steps: vec!["Already built into StatDeck and running live.".to_string()],
            unlocks_temps: false,
        });

        let lhm_status = if deep.lhm_bridge_active {
            "active"
        } else if lhm_path.is_some() {
            "installed"
        } else {
            "missing"
        };
        tools.push(SensorToolEntry {
            id: "win-lhm".to_string(),
            name: "LibreHardwareMonitor (Local Sensor Bridge)".to_string(),
            component: format!("{} CPU Die Temp · Power W · NVMe · Fan RPM", cpu_vendor),
            license: "MPL-2.0 (Open Source)".to_string(),
            status: lhm_status.to_string(),
            detail: if deep.lhm_bridge_active {
                "Connected on 127.0.0.1:8085! Streaming real CPU temps, package W, NVMe temp, and motherboard fan RPM.".to_string()
            } else if lhm_path.is_some() {
                "Installed — open it and enable Options → Remote Web Server → Run (port 8085). StatDeck auto-connects.".to_string()
            } else {
                "Recommended optional open-source helper to unlock exact CPU die temperatures, package wattage, VRM, and fan RPM on Windows.".to_string()
            },
            detected_path: lhm_path,
            download_url: "https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases/latest".to_string(),
            one_line_cmd: "winget install --id LibreHardwareMonitor.LibreHardwareMonitor -e".to_string(),
            steps: vec![
                "Install LibreHardwareMonitor (winget command or official GitHub release).".to_string(),
                "Open it as Administrator, then click Options → Remote Web Server → Run.".to_string(),
                "Return to StatDeck — CPU Temp, Package Power, NVMe Temp, and Fan RPM turn live automatically.".to_string(),
            ],
            unlocks_temps: true,
        });

        tools.push(SensorToolEntry {
            id: "win-pawnio".to_string(),
            name: "PawnIO Signed Sensor Driver".to_string(),
            component: "Safe Modern MSR / SuperIO Kernel Driver".to_string(),
            license: "GPL-2.0-or-later · namazso (Official Signed)".to_string(),
            status: if pawnio_path.is_some() { "active" } else { "missing" }.to_string(),
            detail: if pawnio_path.is_some() {
                "Detected official signed PawnIO driver by namazso (GPL-2.0-or-later) — safe Defender-friendly replacement for WinRing0.".to_string()
            } else {
                "Official signed kernel driver by namazso (GPL-2.0-or-later, pawnio.eu) used by LibreHardwareMonitor & FanControl instead of WinRing0.".to_string()
            },
            detected_path: pawnio_path.clone(),
            download_url: "https://pawnio.eu/".to_string(),
            one_line_cmd: "winget install --id namazso.PawnIO -e".to_string(),
            steps: vec![
                "Install PawnIO using winget or from pawnio.eu.".to_string(),
                "LibreHardwareMonitor automatically uses PawnIO to read CPU MSR & motherboard sensors safely.".to_string(),
            ],
            unlocks_temps: true,
        });

        if has_nvidia {
            tools.push(SensorToolEntry {
                id: "win-nvidia".to_string(),
                name: "NVIDIA NVML / nvidia-smi".to_string(),
                component: "NVIDIA GPU Temp · Load · MHz · Fan % · W".to_string(),
                license: "NVIDIA Driver".to_string(),
                status: if nvidia_path.is_some() { "active" } else { "missing" }.to_string(),
                detail: if nvidia_path.is_some() {
                    "Live read-only NVIDIA telemetry active (temp, core/mem clocks, fan duty, power draw & limit, VRAM).".to_string()
                } else {
                    "NVIDIA GPU detected but nvidia-smi.exe was not found. Install the standard NVIDIA Game Ready or Studio driver.".to_string()
                },
                detected_path: nvidia_path.map(|s| s.to_string()),
                download_url: "https://www.nvidia.com/drivers".to_string(),
                one_line_cmd: "nvidia-smi".to_string(),
                steps: vec!["Install or update the official NVIDIA driver for live GPU sensors.".to_string()],
                unlocks_temps: true,
            });
        }

        if has_amd {
            tools.push(SensorToolEntry {
                id: "win-amd".to_string(),
                name: "AMD Adrenalin / Radeon Sensors".to_string(),
                component: "AMD Radeon GPU Temp · Hotspot · Power".to_string(),
                license: "AMD Driver / LHM".to_string(),
                status: if deep.lhm_bridge_active { "active" } else { "missing" }.to_string(),
                detail: "AMD GPU detected. LibreHardwareMonitor reads AMD ADL/OD8 hotspot, fan RPM, VRAM, and board power cleanly.".to_string(),
                detected_path: None,
                download_url: "https://www.amd.com/en/support".to_string(),
                one_line_cmd: "winget install --id LibreHardwareMonitor.LibreHardwareMonitor -e".to_string(),
                steps: vec!["Keep AMD Software: Adrenalin Edition updated and run LibreHardwareMonitor Web Server (port 8085).".to_string()],
                unlocks_temps: true,
            });
        }

        if has_intel_gpu {
            let pm = detect_presentmon_exe();
            tools.push(SensorToolEntry {
                id: "win-presentmon".to_string(),
                name: "Intel PresentMon (Open Source)".to_string(),
                component: "Intel Arc / iGPU + Exact FPS & 1% Low".to_string(),
                license: "MIT (Intel)".to_string(),
                status: if pm.is_some() { "installed" } else { "missing" }.to_string(),
                detail: if pm.is_some() {
                    "PresentMon detected for anti-cheat-safe ETW frame pacing without hooking game DLLs.".to_string()
                } else {
                    "Optional MIT-licensed Intel tool for exact FPS, 1% low, and GPU busy telemetry using Windows ETW (no DLL injection).".to_string()
                },
                detected_path: pm,
                download_url: "https://github.com/GameTechDev/PresentMon/releases/latest".to_string(),
                one_line_cmd: "winget install --id Intel.PresentMon -e".to_string(),
                steps: vec!["Install Intel PresentMon via winget for safe ETW FPS & frame-time metrics.".to_string()],
                unlocks_temps: false,
            });
        }

        let rtss = detect_rtss_exe();
        tools.push(SensorToolEntry {
            id: "win-rtss".to_string(),
            name: "RivaTuner Statistics Server (RTSS)".to_string(),
            component: "Optional Exclusive-Fullscreen In-Game OSD".to_string(),
            license: "Freeware (Separate Download)".to_string(),
            status: if rtss.is_some() { "installed" } else { "missing" }.to_string(),
            detail: if rtss.is_some() {
                "RTSS detected on your PC for optional exclusive-fullscreen DX12/Vulkan OSD injection.".to_string()
            } else {
                "Not required! StatDeck includes a built-in safe floating overlay window. Install RTSS only if you need exclusive-fullscreen game hooks.".to_string()
            },
            detected_path: rtss,
            download_url: "https://www.guru3d.com/download/rtss-rivatuner-statistics-server-download/".to_string(),
            one_line_cmd: String::new(),
            steps: vec!["Download from Guru3D only if you want exclusive-fullscreen DirectX/Vulkan hooking.".to_string()],
            unlocks_temps: false,
        });
    }

    #[cfg(target_os = "linux")]
    {
        tools.push(SensorToolEntry {
            id: "linux-hwmon".to_string(),
            name: "Linux Kernel hwmon & sysfs".to_string(),
            component: "CPU Die Temp · NVMe · Fan RPM · AMD/Intel GPU".to_string(),
            license: "Built-in Kernel".to_string(),
            status: "active".to_string(),
            detail: "Reading native Linux kernel sensors directly (coretemp/k10temp, NVMe, fan*_input, and DRM GPU nodes) with zero drivers.".to_string(),
            detected_path: Some("/sys/class/hwmon".to_string()),
            download_url: "https://github.com/lm-sensors/lm-sensors".to_string(),
            one_line_cmd: String::new(),
            steps: vec!["Already active out of the box on Linux.".to_string()],
            unlocks_temps: true,
        });

        let lm = find_exe_on_path(&["sensors"]);
        tools.push(SensorToolEntry {
            id: "linux-lm-sensors".to_string(),
            name: "lm-sensors".to_string(),
            component: "Extra Motherboard & Chipset Sensors".to_string(),
            license: "GPL / Open Source".to_string(),
            status: if lm.is_some() { "installed" } else { "missing" }.to_string(),
            detail: "Detects additional SuperIO motherboard voltage & fan chips via sensors-detect.".to_string(),
            detected_path: lm,
            download_url: "https://github.com/lm-sensors/lm-sensors".to_string(),
            one_line_cmd: "sudo apt install -y lm-sensors nvme-cli && sudo sensors-detect --auto".to_string(),
            steps: vec!["Run the setup script or command above once to probe extra motherboard chips.".to_string()],
            unlocks_temps: true,
        });

        if has_nvidia {
            tools.push(SensorToolEntry {
                id: "linux-nvidia".to_string(),
                name: "NVIDIA nvidia-smi".to_string(),
                component: "NVIDIA GPU Temp · Fan % · MHz · W".to_string(),
                license: "NVIDIA Driver".to_string(),
                status: if nvidia_path.is_some() { "active" } else { "missing" }.to_string(),
                detail: "Provides full live NVIDIA GPU temperature, power, clocks, fan duty, and VRAM.".to_string(),
                detected_path: nvidia_path.map(|s| s.to_string()),
                download_url: "https://www.nvidia.com/drivers".to_string(),
                one_line_cmd: "sudo apt install -y nvidia-utils-550".to_string(),
                steps: vec!["Install the proprietary NVIDIA driver package matching your distro.".to_string()],
                unlocks_temps: true,
            });
        }

        if has_amd {
            let rocm = find_exe_on_path(&["rocm-smi"]);
            tools.push(SensorToolEntry {
                id: "linux-amd".to_string(),
                name: "AMDGPU sysfs / rocm-smi".to_string(),
                component: "AMD Radeon Temp · VRAM · Power · Fan".to_string(),
                license: "Built-in / MIT".to_string(),
                status: if deep.gpu_temp_fallback_c.is_some() || rocm.is_some() { "active" } else { "missing" }.to_string(),
                detail: "Reads AMD Radeon directly from /sys/class/drm/card*/device/hwmon with optional rocm-smi support.".to_string(),
                detected_path: rocm.or_else(|| Some("/sys/class/drm".to_string())),
                download_url: "https://github.com/ROCm/rocm_smi_lib".to_string(),
                one_line_cmd: "sudo apt install -y rocm-smi".to_string(),
                steps: vec!["Most AMD GPUs work automatically via Linux amdgpu kernel drivers.".to_string()],
                unlocks_temps: true,
            });
        }

        if has_intel_gpu {
            let igt = find_exe_on_path(&["intel_gpu_top"]);
            tools.push(SensorToolEntry {
                id: "linux-intel".to_string(),
                name: "Intel GPU Tools (intel_gpu_top)".to_string(),
                component: "Intel Arc & Iris Engine Load".to_string(),
                license: "MIT".to_string(),
                status: if igt.is_some() { "installed" } else { "missing" }.to_string(),
                detail: "Optional Intel GPU profiler for deeper engine breakdown.".to_string(),
                detected_path: igt,
                download_url: "https://gitlab.freedesktop.org/drm/igt-gpu-tools".to_string(),
                one_line_cmd: "sudo apt install -y intel-gpu-tools".to_string(),
                steps: vec!["Install intel-gpu-tools for Intel Arc/Iris hardware counters.".to_string()],
                unlocks_temps: false,
            });
        }

        let mh = find_exe_on_path(&["mangohud"]);
        tools.push(SensorToolEntry {
            id: "linux-mangohud".to_string(),
            name: "MangoHud (Open Source Game HUD)".to_string(),
            component: "Vulkan / OpenGL In-Game FPS Overlay".to_string(),
            license: "MIT".to_string(),
            status: if mh.is_some() { "installed" } else { "missing" }.to_string(),
            detail: "Best MIT-licensed native Linux in-game Vulkan/OpenGL FPS & frame-time overlay.".to_string(),
            detected_path: mh,
            download_url: "https://github.com/flightlessmango/MangoHud".to_string(),
            one_line_cmd: "sudo apt install -y mangohud".to_string(),
            steps: vec!["Install MangoHud via your package manager and launch games with mangohud %command%.".to_string()],
            unlocks_temps: false,
        });
    }

    #[cfg(target_os = "macos")]
    {
        tools.push(SensorToolEntry {
            id: "mac-sysctl".to_string(),
            name: "macOS sysctl & pmset".to_string(),
            component: "CPU Load · Unified Memory · Battery · Display".to_string(),
            license: "Built-in OS".to_string(),
            status: "active".to_string(),
            detail: "Native read-only macOS system telemetry running automatically with zero sudo.".to_string(),
            detected_path: Some("/usr/sbin/sysctl".to_string()),
            download_url: "https://github.com/Kartiik-Star/StatDeck".to_string(),
            one_line_cmd: String::new(),
            steps: vec!["Already active on macOS.".to_string()],
            unlocks_temps: false,
        });

        if cfg!(target_arch = "aarch64") {
            let macmon = first_existing_file(&["/opt/homebrew/bin/macmon", "/usr/local/bin/macmon"])
                .or_else(|| find_exe_on_path(&["macmon"]));
            tools.push(SensorToolEntry {
                id: "mac-macmon".to_string(),
                name: "macmon (Apple Silicon MIT)".to_string(),
                component: "M1/M2/M3/M4 CPU & GPU Temp + Power (No Sudo)".to_string(),
                license: "MIT".to_string(),
                status: if deep.source_name.as_deref().map_or(false, |s| s.contains("macmon")) {
                    "active"
                } else if macmon.is_some() {
                    "installed"
                } else {
                    "missing"
                }
                .to_string(),
                detail: "Reads real Apple Silicon CPU/GPU temperatures and wattage without sudo via IOReport.".to_string(),
                detected_path: macmon,
                download_url: "https://github.com/vladkens/macmon".to_string(),
                one_line_cmd: "brew install vladkens/tap/macmon".to_string(),
                steps: vec!["Run the Homebrew command above — StatDeck automatically detects macmon on next poll.".to_string()],
                unlocks_temps: true,
            });
        } else {
            let oct = first_existing_file(&["/opt/homebrew/bin/osx-cpu-temp", "/usr/local/bin/osx-cpu-temp"])
                .or_else(|| find_exe_on_path(&["osx-cpu-temp"]));
            tools.push(SensorToolEntry {
                id: "mac-osx-cpu-temp".to_string(),
                name: "osx-cpu-temp (Intel Mac MIT)".to_string(),
                component: "Intel Mac CPU Die Temperature".to_string(),
                license: "MIT".to_string(),
                status: if oct.is_some() { "active" } else { "missing" }.to_string(),
                detail: "Lightweight MIT-licensed SMC temperature reader for Intel Macs.".to_string(),
                detected_path: oct,
                download_url: "https://github.com/lavoiesl/osx-cpu-temp".to_string(),
                one_line_cmd: "brew install osx-cpu-temp".to_string(),
                steps: vec!["Install via Homebrew — StatDeck automatically reads CPU temperature live.".to_string()],
                unlocks_temps: true,
            });
        }
    }

    let gpu_label = if gpu_vendors.is_empty() {
        "Integrated GPU".to_string()
    } else {
        gpu_vendors.join(" + ")
    };

    HardwareSensorHubReport {
        platform: platform.to_string(),
        cpu_vendor: cpu_vendor.to_string(),
        detected_stack: format!("{} CPU · {} GPU", cpu_vendor, gpu_label),
        gpu_vendors,
        deep_source_active: deep.source_name.clone(),
        lhm_bridge_active: deep.lhm_bridge_active,
        pawnio_installed: pawnio_path.is_some(),
        local_pawnio_setup_found: detect_local_pawnio_setup().is_some(),
        tools,
    }
}
