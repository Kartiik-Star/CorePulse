use serde::Serialize;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream, UdpSocket};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use sysinfo::{Components, Disks, Networks, ProcessesToUpdate, System};
use tauri::{Emitter, Manager};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

mod probe;
mod sensor_hub;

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
    pub mem_clock_mhz: Option<u32>,
    pub fan_pct: Option<u32>,
    pub power_w: Option<f64>,
    pub power_limit_w: Option<f64>,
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
    pub cpu_base_ghz: f64,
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
    pub source_meta: probe::MetricSourceMeta,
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

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PhoneHudStatus {
    pub running: bool,
    pub url: String,
    pub port: u16,
    pub lan_ip: String,
}

#[derive(Clone)]
struct StaticOsDetails {
    gpu_names: Vec<(String, Option<f64>)>,
    motherboard: String,
    bios_version: String,
    ram_speed_hint: String,
    display_summary: String,
    storage_summary: String,
    network_summary: String,
    audio_summary: String,
    fallback_cpu_ghz: f64,
}

// =========================================================================
// Zero-dependency Win32 PDH live counters (dynamic CPU Turbo GHz + Disk I/O)
// =========================================================================
#[cfg(target_os = "windows")]
mod win_pdh {
    use core::ffi::c_void;

    const PDH_FMT_DOUBLE: u32 = 0x0000_0200;

    #[repr(C)]
    struct PdhFmtCounterValueDouble {
        c_status: u32,
        _pad: u32,
        double_value: f64,
    }

    #[link(name = "pdh")]
    extern "system" {
        fn PdhOpenQueryW(data_source: *const u16, user_data: usize, query: *mut *mut c_void) -> u32;
        fn PdhAddEnglishCounterW(
            query: *mut c_void,
            counter_path: *const u16,
            user_data: usize,
            counter: *mut *mut c_void,
        ) -> u32;
        fn PdhCollectQueryData(query: *mut c_void) -> u32;
        fn PdhGetFormattedCounterValue(
            counter: *mut c_void,
            format: u32,
            counter_type: *mut u32,
            value: *mut PdhFmtCounterValueDouble,
        ) -> u32;
        fn PdhCloseQuery(query: *mut c_void) -> u32;
    }

    fn to_wide(s: &str) -> Vec<u16> {
        let mut v: Vec<u16> = s.encode_utf16().collect();
        v.push(0);
        v
    }

    pub struct WinPdhMonitor {
        query: *mut c_void,
        cpu_perf_counter: *mut c_void,
        disk_read_counter: *mut c_void,
        disk_write_counter: *mut c_void,
        thermal_counters: Vec<*mut c_void>,
        primed: bool,
    }

    unsafe impl Send for WinPdhMonitor {}

    impl WinPdhMonitor {
        pub fn new() -> Option<Self> {
            let mut query: *mut c_void = std::ptr::null_mut();
            if unsafe { PdhOpenQueryW(std::ptr::null(), 0, &mut query) } != 0 || query.is_null() {
                return None;
            }

            let mut cpu_perf_counter: *mut c_void = std::ptr::null_mut();
            let mut disk_read_counter: *mut c_void = std::ptr::null_mut();
            let mut disk_write_counter: *mut c_void = std::ptr::null_mut();

            let cpu_path = to_wide(r"\Processor Information(_Total)\% Processor Performance");
            let _ = unsafe { PdhAddEnglishCounterW(query, cpu_path.as_ptr(), 0, &mut cpu_perf_counter) };

            let read_path = to_wide(r"\PhysicalDisk(_Total)\Disk Read Bytes/sec");
            let _ = unsafe { PdhAddEnglishCounterW(query, read_path.as_ptr(), 0, &mut disk_read_counter) };

            let write_path = to_wide(r"\PhysicalDisk(_Total)\Disk Write Bytes/sec");
            let _ = unsafe { PdhAddEnglishCounterW(query, write_path.as_ptr(), 0, &mut disk_write_counter) };

            // Optional zero-driver ACPI thermal zones (reported in Kelvin by Windows).
            let mut thermal_counters = Vec::new();
            for zone in [
                r"\Thermal Zone Information(\_TZ.TZ00)\Temperature",
                r"\Thermal Zone Information(\_TZ.TZ01)\Temperature",
                r"\Thermal Zone Information(\_TZ.THRM)\Temperature",
                r"\Thermal Zone Information(\_TZ.THM0)\Temperature",
            ] {
                let mut tc: *mut c_void = std::ptr::null_mut();
                let zpath = to_wide(zone);
                if unsafe { PdhAddEnglishCounterW(query, zpath.as_ptr(), 0, &mut tc) } == 0 && !tc.is_null() {
                    thermal_counters.push(tc);
                }
            }

            // Prime first baseline sample immediately.
            let _ = unsafe { PdhCollectQueryData(query) };

            Some(Self {
                query,
                cpu_perf_counter,
                disk_read_counter,
                disk_write_counter,
                thermal_counters,
                primed: true,
            })
        }

        fn read_double(counter: *mut c_void) -> Option<f64> {
            if counter.is_null() {
                return None;
            }
            let mut val = PdhFmtCounterValueDouble {
                c_status: 1,
                _pad: 0,
                double_value: 0.0,
            };
            let st = unsafe {
                PdhGetFormattedCounterValue(counter, PDH_FMT_DOUBLE, std::ptr::null_mut(), &mut val)
            };
            if st == 0 && val.c_status == 0 && val.double_value.is_finite() && val.double_value >= 0.0 {
                Some(val.double_value)
            } else {
                None
            }
        }

        /// Returns (cpu_perf_pct, disk_read_mbs, disk_write_mbs, acpi_temp_c)
        pub fn sample(&mut self) -> (Option<f64>, Option<f64>, Option<f64>, Option<f64>) {
            if !self.primed || self.query.is_null() {
                return (None, None, None, None);
            }
            if unsafe { PdhCollectQueryData(self.query) } != 0 {
                return (None, None, None, None);
            }
            let cpu_perf = Self::read_double(self.cpu_perf_counter);
            let read_mbs = Self::read_double(self.disk_read_counter).map(|b| (b / 1_048_576.0 * 100.0).round() / 100.0);
            let write_mbs = Self::read_double(self.disk_write_counter).map(|b| (b / 1_048_576.0 * 100.0).round() / 100.0);
            let mut best_temp_c: Option<f64> = None;
            for tc in &self.thermal_counters {
                if let Some(k) = Self::read_double(*tc) {
                    let c = if k > 200.0 { k - 273.15 } else { k };
                    if c > 5.0 && c < 120.0 {
                        best_temp_c = Some(best_temp_c.map_or(c, |p| p.max(c)));
                    }
                }
            }
            (cpu_perf, read_mbs, write_mbs, best_temp_c.map(|t| (t * 10.0).round() / 10.0))
        }
    }

    impl Drop for WinPdhMonitor {
        fn drop(&mut self) {
            if !self.query.is_null() {
                unsafe {
                    PdhCloseQuery(self.query);
                }
                self.query = std::ptr::null_mut();
            }
        }
    }

    /// Direct Win32 GetSystemTimes CPU % sampler matching Windows Task Manager accurately.
    pub struct WinCpuUsageSampler {
        prev_idle: u64,
        prev_kernel: u64,
        prev_user: u64,
        has_prev: bool,
    }

    impl WinCpuUsageSampler {
        pub fn new() -> Self {
            Self {
                prev_idle: 0,
                prev_kernel: 0,
                prev_user: 0,
                has_prev: false,
            }
        }

        pub fn sample(&mut self) -> Option<u32> {
            #[repr(C)]
            struct FileTime {
                dw_low_date_time: u32,
                dw_high_date_time: u32,
            }
            #[link(name = "kernel32")]
            extern "system" {
                fn GetSystemTimes(
                    lp_idle_time: *mut FileTime,
                    lp_kernel_time: *mut FileTime,
                    lp_user_time: *mut FileTime,
                ) -> i32;
            }
            let to_u64 = |ft: &FileTime| ((ft.dw_high_date_time as u64) << 32) | (ft.dw_low_date_time as u64);
            let mut idle = FileTime { dw_low_date_time: 0, dw_high_date_time: 0 };
            let mut kernel = FileTime { dw_low_date_time: 0, dw_high_date_time: 0 };
            let mut user = FileTime { dw_low_date_time: 0, dw_high_date_time: 0 };
            if unsafe { GetSystemTimes(&mut idle, &mut kernel, &mut user) } == 0 {
                return None;
            }
            let cur_idle = to_u64(&idle);
            let cur_kernel = to_u64(&kernel);
            let cur_user = to_u64(&user);

            let out = if self.has_prev {
                let d_idle = cur_idle.saturating_sub(self.prev_idle);
                let d_kernel = cur_kernel.saturating_sub(self.prev_kernel);
                let d_user = cur_user.saturating_sub(self.prev_user);
                let total = d_kernel.saturating_add(d_user);
                if total > 0 {
                    let busy = total.saturating_sub(d_idle);
                    let pct = ((busy as f64 / total as f64) * 100.0).round().clamp(0.0, 100.0) as u32;
                    Some(pct)
                } else {
                    None
                }
            } else {
                None
            };
            self.prev_idle = cur_idle;
            self.prev_kernel = cur_kernel;
            self.prev_user = cur_user;
            self.has_prev = true;
            out
        }
    }
}

struct MonitorState {
    sys: System,
    components: Components,
    disks: Disks,
    networks: Networks,
    static_details: StaticOsDetails,
    last_poll: Instant,
    nvidia_path: Option<String>,
    cached_nvidia: Vec<NativeGpuReading>,
    cached_battery: NativeBatteryReading,
    last_proc_check: Option<Instant>,
    cached_top_procs: Vec<NativeProcessReading>,
    cached_proc_count: usize,
    cached_disk_read_mbs: f64,
    cached_disk_write_mbs: f64,
    cached_disks: Vec<NativeDiskReading>,
    last_disk_check: Option<Instant>,
    first_poll_done: bool,
    #[cfg(target_os = "windows")]
    pdh: Option<win_pdh::WinPdhMonitor>,
    #[cfg(target_os = "windows")]
    win_cpu: win_pdh::WinCpuUsageSampler,
    cached_cpu_perf_pct: Option<f64>,
    cached_pdh_disk_read_mbs: Option<f64>,
    cached_pdh_disk_write_mbs: Option<f64>,
    cached_acpi_temp_c: Option<f64>,
    cached_deep: sensor_hub::DeepSensorSnapshot,
    #[cfg(target_os = "linux")]
    rapl: probe::LinuxRaplSampler,
}

struct AppRuntimeState {
    monitor: Arc<Mutex<MonitorState>>,
    latest_payload: Arc<Mutex<Option<NativeTelemetryPayload>>>,
    hud_running: Arc<AtomicBool>,
    hud_port: Arc<Mutex<u16>>,
    overlay_settings_json: Arc<Mutex<Option<String>>>,
}

fn hidden_cmd(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);
    cmd
}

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
                std::thread::sleep(Duration::from_millis(20));
            }
            Err(_) => break None,
        }
    };

    let bytes = reader.and_then(|h| h.join().ok()).unwrap_or_default();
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
        std::env::var_os("LOCALAPPDATA")
            .map(|v| std::path::PathBuf::from(v).join("io.github.kartiikstar.statdeck"))
    }
    #[cfg(target_os = "macos")]
    {
        std::env::var_os("HOME").map(|v| {
            std::path::PathBuf::from(v)
                .join("Library")
                .join("Application Support")
                .join("io.github.kartiikstar.statdeck")
        })
    }
    #[cfg(target_os = "linux")]
    {
        std::env::var_os("XDG_DATA_HOME")
            .map(std::path::PathBuf::from)
            .or_else(|| std::env::var_os("HOME").map(|h| std::path::PathBuf::from(h).join(".local/share")))
            .map(|v| v.join("io.github.kartiikstar.statdeck"))
    }
}

fn log_startup_message(msg: &str) {
    if let Some(dir) = default_data_dir() {
        let _ = std::fs::create_dir_all(&dir);
        let path = dir.join("startup.log");
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
            let ts = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let _ = writeln!(f, "[{}] {}", ts, msg);
        }
    }
}

#[cfg(target_os = "windows")]
fn show_native_error_box(title: &str, message: &str) {
    #[link(name = "user32")]
    extern "system" {
        fn MessageBoxW(hwnd: *mut core::ffi::c_void, text: *const u16, caption: *const u16, u_type: u32) -> i32;
    }
    let mut wide_title: Vec<u16> = title.encode_utf16().collect();
    wide_title.push(0);
    let mut wide_msg: Vec<u16> = message.encode_utf16().collect();
    wide_msg.push(0);
    const MB_OK_ICONERROR: u32 = 0x0000_0010;
    unsafe {
        MessageBoxW(std::ptr::null_mut(), wide_msg.as_ptr(), wide_title.as_ptr(), MB_OK_ICONERROR);
    }
}

#[cfg(not(target_os = "windows"))]
fn show_native_error_box(_title: &str, _message: &str) {}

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
        || lower.contains("hd graphics")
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

fn detect_nvidia_smi_path() -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        let candidates = [
            r"C:\Windows\System32\nvidia-smi.exe",
            r"C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe",
        ];
        for c in candidates {
            if std::path::Path::new(c).is_file() {
                return Some(c.to_string());
            }
        }
        None
    }
    #[cfg(target_os = "linux")]
    {
        for c in ["/usr/bin/nvidia-smi", "/usr/local/bin/nvidia-smi"] {
            if std::path::Path::new(c).is_file() {
                return Some(c.to_string());
            }
        }
        None
    }
    #[cfg(target_os = "macos")]
    {
        None
    }
}

fn parse_opt_f64(s: &str) -> Option<f64> {
    let t = s.trim();
    if t.is_empty() || t.eq_ignore_ascii_case("[N/A]") || t.eq_ignore_ascii_case("N/A") {
        return None;
    }
    t.parse::<f64>().ok().filter(|v| v.is_finite())
}

fn query_nvidia_smi(bin_path: &str) -> Vec<NativeGpuReading> {
    let args = [
        "--query-gpu=name,temperature.gpu,utilization.gpu,clocks.current.graphics,clocks.current.memory,fan.speed,power.draw,power.limit,memory.used,memory.total",
        "--format=csv,noheader,nounits",
    ];
    let Some(stdout) = run_cmd_with_timeout(bin_path, &args, Duration::from_secs(2)) else {
        return Vec::new();
    };
    let text = String::from_utf8_lossy(&stdout);
    let mut gpus = Vec::new();
    for (idx, line) in text.lines().enumerate() {
        let parts: Vec<&str> = line.split(',').map(|s| s.trim()).collect();
        if parts.len() < 10 {
            continue;
        }
        let name = parts[0].to_string();
        if name.is_empty() {
            continue;
        }
        let temp_c = parse_opt_f64(parts[1]);
        let load_pct = parse_opt_f64(parts[2]).map(|v| v.round().clamp(0.0, 100.0) as u32);
        let clock_mhz = parse_opt_f64(parts[3]).map(|v| v.round() as u32);
        let mem_clock_mhz = parse_opt_f64(parts[4]).map(|v| v.round() as u32);
        let fan_pct = parse_opt_f64(parts[5]).map(|v| v.round().clamp(0.0, 100.0) as u32);
        let power_w = parse_opt_f64(parts[6]);
        let power_limit_w = parse_opt_f64(parts[7]);
        let vram_used_gb = parse_opt_f64(parts[8]).map(|mib| (mib / 1024.0 * 10.0).round() / 10.0);
        let vram_total_gb = parse_opt_f64(parts[9]).map(|mib| (mib / 1024.0 * 10.0).round() / 10.0);
        gpus.push(NativeGpuReading {
            id: format!("nvidia-{}", idx),
            name,
            is_discrete: true,
            temp_c,
            load_pct,
            clock_mhz,
            mem_clock_mhz,
            fan_pct,
            power_w,
            power_limit_w,
            vram_used_gb,
            vram_total_gb,
        });
    }
    gpus
}

#[cfg(target_os = "windows")]
fn read_win_reg_value(key: &str, value_name: &str) -> Option<String> {
    let stdout = run_cmd_with_timeout(
        "reg",
        &["query", key, "/v", value_name],
        Duration::from_secs(2),
    )?;
    let text = String::from_utf8_lossy(&stdout);
    for line in text.lines() {
        let trimmed = line.trim();
        if !trimmed.is_char_boundary(value_name.len()) || trimmed.len() <= value_name.len() {
            continue;
        }
        if !trimmed[..value_name.len()].eq_ignore_ascii_case(value_name) {
            continue;
        }
        let after_name = &trimmed[value_name.len()..];
        let rest = after_name.trim_start();
        if after_name.len() == rest.len() {
            continue;
        }
        if let Some((_reg_type, val)) = rest.split_once(|c: char| c.is_whitespace()) {
            let cleaned = val.trim().to_string();
            if !cleaned.is_empty() {
                return Some(cleaned);
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn parse_reg_hex_or_dec_u64(raw: &str) -> Option<u64> {
    let s = raw.trim();
    if let Some(hex) = s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")) {
        u64::from_str_radix(hex, 16).ok()
    } else {
        s.parse::<u64>().ok()
    }
}

#[cfg(target_os = "windows")]
fn read_windows_display_summary() -> String {
    #[link(name = "user32")]
    extern "system" {
        fn GetSystemMetrics(n_index: i32) -> i32;
        fn GetDC(hwnd: *mut core::ffi::c_void) -> *mut core::ffi::c_void;
        fn ReleaseDC(hwnd: *mut core::ffi::c_void, hdc: *mut core::ffi::c_void) -> i32;
    }
    #[link(name = "gdi32")]
    extern "system" {
        fn GetDeviceCaps(hdc: *mut core::ffi::c_void, index: i32) -> i32;
    }
    const SM_CXSCREEN: i32 = 0;
    const SM_CYSCREEN: i32 = 1;
    const VREFRESH: i32 = 116;
    unsafe {
        let w = GetSystemMetrics(SM_CXSCREEN);
        let h = GetSystemMetrics(SM_CYSCREEN);
        let hdc = GetDC(std::ptr::null_mut());
        let hz = if !hdc.is_null() {
            let rate = GetDeviceCaps(hdc, VREFRESH);
            ReleaseDC(std::ptr::null_mut(), hdc);
            rate
        } else {
            0
        };
        if w > 0 && h > 0 {
            if hz > 1 {
                format!("{} × {} @ {} Hz", w, h, hz)
            } else {
                format!("{} × {}", w, h)
            }
        } else {
            "Primary Desktop Display".to_string()
        }
    }
}

#[cfg(target_os = "windows")]
fn probe_windows_static() -> StaticOsDetails {
    let mut gpu_names: Vec<(String, Option<f64>)> = Vec::new();
    for slot in ["0000", "0001", "0002", "0003"] {
        let key = format!(
            r"HKLM\SYSTEM\CurrentControlSet\Control\Class\{{4d36e968-e325-11ce-bfc1-08002be10318}}\{}",
            slot
        );
        if let Some(name) = read_win_reg_value(&key, "DriverDesc") {
            let lower = name.to_lowercase();
            if lower.contains("microsoft basic") || lower.contains("mirror") {
                continue;
            }
            if !gpu_names.iter().any(|(existing, _)| existing.eq_ignore_ascii_case(&name)) {
                let vram_gb = read_win_reg_value(&key, "HardwareInformation.qwMemorySize")
                    .or_else(|| read_win_reg_value(&key, "HardwareInformation.MemorySize"))
                    .and_then(|v| parse_reg_hex_or_dec_u64(&v))
                    .filter(|&b| b >= 64 * 1024 * 1024)
                    .map(|b| ((b as f64 / 1_073_741_824.0) * 10.0).round() / 10.0);
                gpu_names.push((name, vram_gb));
            }
        }
    }

    let board_vendor = read_win_reg_value(r"HKLM\HARDWARE\DESCRIPTION\System\BIOS", "BaseBoardManufacturer")
        .unwrap_or_default();
    let board_product = read_win_reg_value(r"HKLM\HARDWARE\DESCRIPTION\System\BIOS", "BaseBoardProduct")
        .unwrap_or_default();
    let board_combined = format!("{} {}", board_vendor, board_product).trim().to_string();

    let bios_vendor = read_win_reg_value(r"HKLM\HARDWARE\DESCRIPTION\System\BIOS", "BIOSVendor")
        .unwrap_or_default();
    let bios_ver = read_win_reg_value(r"HKLM\HARDWARE\DESCRIPTION\System\BIOS", "BIOSVersion")
        .unwrap_or_default();
    let bios_combined = format!("{} {}", bios_vendor, bios_ver).trim().to_string();

    let fallback_cpu_ghz = read_win_reg_value(
        r"HKLM\HARDWARE\DESCRIPTION\System\CentralProcessor\0",
        "~MHz",
    )
    .and_then(|v| parse_reg_hex_or_dec_u64(&v))
    .filter(|&m| m >= 200)
    .map(|m| ((m as f64 / 1000.0) * 100.0).round() / 100.0)
    .unwrap_or(0.0);

    StaticOsDetails {
        gpu_names,
        motherboard: if board_combined.is_empty() {
            "Windows Motherboard".to_string()
        } else {
            board_combined
        },
        bios_version: if bios_combined.is_empty() {
            "UEFI / BIOS".to_string()
        } else {
            bios_combined
        },
        ram_speed_hint: "Physical System Memory".to_string(),
        display_summary: read_windows_display_summary(),
        storage_summary: read_disk_summary_from_sysinfo(),
        network_summary: read_network_summary_from_sysinfo(),
        audio_summary: "Windows Audio Subsystem".to_string(),
        fallback_cpu_ghz,
    }
}

#[cfg(target_os = "macos")]
fn probe_macos_static() -> StaticOsDetails {
    let model = run_cmd_with_timeout("sysctl", &["-n", "hw.model"], Duration::from_secs(2))
        .map(|o| String::from_utf8_lossy(&o).trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Apple Mac".to_string());

    let mut gpu_names = Vec::new();
    let mut display_summary = "Primary Mac Display".to_string();
    if let Some(out) = run_cmd_with_timeout("system_profiler", &["SPDisplaysDataType"], Duration::from_secs(5)) {
        let txt = String::from_utf8_lossy(&out);
        for line in txt.lines() {
            let trimmed = line.trim();
            if let Some(rest) = trimmed.strip_prefix("Chipset Model:") {
                let name = rest.trim().to_string();
                if !name.is_empty() {
                    gpu_names.push((name, None));
                }
            } else if let Some(rest) = trimmed.strip_prefix("Resolution:") {
                let res = rest.trim().to_string();
                if !res.is_empty() {
                    display_summary = res;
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
        display_summary,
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
    if let Some(out) = run_cmd_with_timeout("lspci", &[], Duration::from_secs(3)) {
        let txt = String::from_utf8_lossy(&out);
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
        display_summary: "Primary Linux Display".to_string(),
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

fn is_virtual_network_name(name: &str) -> bool {
    let lower = name.to_lowercase();
    lower.contains("loopback")
        || lower == "lo"
        || lower.contains("vethernet")
        || lower.contains("teredo")
        || lower.contains("isatap")
        || lower.contains("pseudo-interface")
        || lower.contains("npcap")
        || lower.contains("filter")
        || lower.contains("qos")
        || lower.contains("wfp")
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
        if labels.len() >= 4 {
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
        .filter(|n| !is_virtual_network_name(n))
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
        #[repr(C)]
        struct SystemPowerStatus {
            ac_line_status: u8,
            battery_flag: u8,
            battery_life_percent: u8,
            system_status_flag: u8,
            battery_life_time: u32,
            battery_full_life_time: u32,
        }
        #[link(name = "kernel32")]
        extern "system" {
            fn GetSystemPowerStatus(lp_system_power_status: *mut SystemPowerStatus) -> i32;
        }
        let mut sps = SystemPowerStatus {
            ac_line_status: 1,
            battery_flag: 128,
            battery_life_percent: 255,
            system_status_flag: 0,
            battery_life_time: u32::MAX,
            battery_full_life_time: u32::MAX,
        };
        let ok = unsafe { GetSystemPowerStatus(&mut sps) };
        if ok != 0 && sps.battery_flag != 128 && sps.battery_flag != 255 && sps.battery_life_percent <= 100 {
            let charging = sps.ac_line_status == 1 || (sps.battery_flag & 8) != 0;
            return NativeBatteryReading {
                present: true,
                percent: sps.battery_life_percent as u32,
                charging,
                discharge_w: 0.0,
            };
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
        if let Some(out) = run_cmd_with_timeout("pmset", &["-g", "batt"], Duration::from_secs(2)) {
            let txt = String::from_utf8_lossy(&out);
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
        display_summary: "Primary Desktop Display".to_string(),
        storage_summary: "Local Storage".to_string(),
        network_summary: "System Network Interface".to_string(),
        audio_summary: "System Audio".to_string(),
        fallback_cpu_ghz: 0.0,
    }
}

impl MonitorState {
    fn new() -> Self {
        Self {
            sys: System::new(),
            components: Components::new(),
            disks: Disks::new(),
            networks: Networks::new(),
            static_details: default_static_details(),
            last_poll: Instant::now(),
            nvidia_path: detect_nvidia_smi_path(),
            cached_nvidia: Vec::new(),
            cached_battery: NativeBatteryReading {
                present: false,
                percent: 100,
                charging: true,
                discharge_w: 0.0,
            },
            last_proc_check: None,
            cached_top_procs: Vec::new(),
            cached_proc_count: 0,
            cached_disk_read_mbs: 0.0,
            cached_disk_write_mbs: 0.0,
            cached_disks: Vec::new(),
            last_disk_check: None,
            first_poll_done: false,
            #[cfg(target_os = "windows")]
            pdh: win_pdh::WinPdhMonitor::new(),
            #[cfg(target_os = "windows")]
            win_cpu: win_pdh::WinCpuUsageSampler::new(),
            cached_cpu_perf_pct: None,
            cached_pdh_disk_read_mbs: None,
            cached_pdh_disk_write_mbs: None,
            cached_acpi_temp_c: None,
            cached_deep: sensor_hub::DeepSensorSnapshot::default(),
            #[cfg(target_os = "linux")]
            rapl: probe::LinuxRaplSampler::new(),
        }
    }
}

fn sample_telemetry(state: &Arc<Mutex<MonitorState>>) -> Result<NativeTelemetryPayload, String> {
    let mut guard = state.lock().map_err(|_| "Monitor state lock failed".to_string())?;
    let elapsed_sec = guard.last_poll.elapsed().as_secs_f64().max(0.25);
    guard.last_poll = Instant::now();

    guard.sys.refresh_cpu_all();
    guard.sys.refresh_memory();
    guard.networks.refresh(true);

    // Sample real Windows PDH Turbo Clock %, PhysicalDisk Read/Write, ACPI thermal zones, and GetSystemTimes CPU %.
    #[cfg(target_os = "windows")]
    let exact_win_cpu_pct = guard.win_cpu.sample();
    #[cfg(not(target_os = "windows"))]
    let exact_win_cpu_pct: Option<u32> = None;

    #[cfg(target_os = "windows")]
    if guard.first_poll_done {
        if let Some(ref mut pdh) = guard.pdh {
            let (cpu_perf, r_mbs, w_mbs, acpi_c) = pdh.sample();
            if cpu_perf.is_some() {
                guard.cached_cpu_perf_pct = cpu_perf;
            }
            if r_mbs.is_some() {
                guard.cached_pdh_disk_read_mbs = r_mbs;
            }
            if w_mbs.is_some() {
                guard.cached_pdh_disk_write_mbs = w_mbs;
            }
            if acpi_c.is_some() {
                guard.cached_acpi_temp_c = acpi_c;
            }
        }
    }

    if guard.last_disk_check.map_or(true, |t| t.elapsed() >= Duration::from_secs(4)) {
        guard.components.refresh(true);
        guard.disks.refresh(true);
        guard.cached_disks = collect_disk_readings(&guard.disks);
        guard.last_disk_check = Some(Instant::now());
    }

    let mut net_rx_bytes: u64 = 0;
    let mut net_tx_bytes: u64 = 0;
    for (name, data) in &guard.networks {
        if is_virtual_network_name(name) {
            continue;
        }
        net_rx_bytes = net_rx_bytes.saturating_add(data.received());
        net_tx_bytes = net_tx_bytes.saturating_add(data.transmitted());
    }
    let net_rx_kbps = ((net_rx_bytes as f64 / 1024.0) / elapsed_sec * 10.0).round() / 10.0;
    let net_tx_kbps = ((net_tx_bytes as f64 / 1024.0) / elapsed_sec * 10.0).round() / 10.0;

    let logical_threads = guard.sys.cpus().len().max(1) as f64;

    if guard.first_poll_done
        && guard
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
                // Normalize sysinfo's multi-core sum to match Windows Task Manager (0..100%).
                let norm_cpu = ((p.cpu_usage() as f64 / logical_threads).clamp(0.0, 100.0) * 10.0).round() / 10.0;
                NativeProcessReading {
                    pid: pid.as_u32(),
                    name: p.name().to_string_lossy().to_string(),
                    cpu_pct: norm_cpu,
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
        list.truncate(14);
        guard.cached_top_procs = list;
        guard.last_proc_check = Some(Instant::now());
    }
    guard.first_poll_done = true;

    let (sys_cpu_temp, sys_storage_temp, mut per_core_temps) = find_component_temps(&guard.components);
    let deep = guard.cached_deep.clone();
    let cpu_package_temp_c = deep
        .cpu_package_temp_c
        .or(sys_cpu_temp)
        .or(guard.cached_acpi_temp_c);
    let storage_temp_c = deep.storage_temp_c.or(sys_storage_temp);
    #[cfg(target_os = "linux")]
    let rapl_watts = guard.rapl.sample_watts();
    #[cfg(not(target_os = "linux"))]
    let rapl_watts: Option<f64> = None;
    let cpu_power_w = deep.cpu_power_w.or(rapl_watts);
    let fan_rpm = deep.fan_rpm;
    for (idx, t) in deep.per_core_temps {
        if idx >= per_core_temps.len() {
            per_core_temps.resize(idx + 1, None);
        }
        if per_core_temps[idx].is_none() {
            per_core_temps[idx] = Some(t);
        }
    }

    let cpus = guard.sys.cpus();
    let cpu_name = cpus
        .first()
        .map(|c| c.brand().trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "System Processor".to_string());
    let cpu_short_name = shorten_cpu_name(&cpu_name);
    let cpu_vendor = detected_vendor(&cpu_name).to_string();
    let cpu_load_pct = exact_win_cpu_pct
        .unwrap_or_else(|| guard.sys.global_cpu_usage().round().clamp(0.0, 100.0) as u32);

    let raw_base_mhz = cpus.first().map(|c| c.frequency()).unwrap_or(0);
    let cpu_base_ghz = if raw_base_mhz > 0 {
        (raw_base_mhz as f64 / 1000.0 * 100.0).round() / 100.0
    } else {
        guard.static_details.fallback_cpu_ghz
    };

    // Real dynamic effective Turbo clock using Windows PDH % Processor Performance.
    let live_pdh_ghz = guard
        .cached_cpu_perf_pct
        .filter(|&p| p > 5.0 && p < 400.0 && cpu_base_ghz > 0.2)
        .map(|pct| ((cpu_base_ghz * (pct / 100.0)) * 100.0).round() / 100.0);

    let mut max_freq_mhz: u64 = 0;
    let mut cores = Vec::with_capacity(cpus.len());
    for (idx, cpu) in cpus.iter().enumerate() {
        let freq_mhz = cpu.frequency();
        if freq_mhz > max_freq_mhz {
            max_freq_mhz = freq_mhz;
        }
        let sys_clock_ghz = if freq_mhz > 0 {
            (freq_mhz as f64 / 1000.0 * 100.0).round() / 100.0
        } else {
            cpu_base_ghz
        };
        let load_pct = cpu.cpu_usage().round().clamp(0.0, 100.0) as u32;
        let clock_ghz = live_pdh_ghz.unwrap_or(sys_clock_ghz);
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

    let cpu_clock_ghz = live_pdh_ghz.unwrap_or_else(|| {
        if max_freq_mhz > 0 {
            (max_freq_mhz as f64 / 1000.0 * 100.0).round() / 100.0
        } else {
            cpu_base_ghz
        }
    });

    let disk_read_mbs = guard.cached_pdh_disk_read_mbs.unwrap_or(guard.cached_disk_read_mbs);
    let disk_write_mbs = guard.cached_pdh_disk_write_mbs.unwrap_or(guard.cached_disk_write_mbs);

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
                let is_disc = is_discrete_gpu_name(name);
                combined.push(NativeGpuReading {
                    id: format!("gpu-os-{}", idx),
                    name: name.clone(),
                    is_discrete: is_disc,
                    temp_c: if is_disc { deep.gpu_temp_fallback_c } else { None },
                    load_pct: if is_disc { deep.gpu_load_fallback_pct } else { None },
                    clock_mhz: None,
                    mem_clock_mhz: None,
                    fan_pct: None,
                    power_w: if is_disc { deep.gpu_power_fallback_w } else { None },
                    power_limit_w: None,
                    vram_used_gb: if is_disc { deep.gpu_vram_used_fallback_gb } else { None },
                    vram_total_gb: vram.or(if is_disc { deep.gpu_vram_total_fallback_gb } else { None }),
                });
            }
        }
        combined
    } else {
        guard
            .static_details
            .gpu_names
            .iter()
            .enumerate()
            .map(|(idx, (name, vram))| {
                let primary_fallback = idx == 0;
                NativeGpuReading {
                    id: format!("gpu-os-{}", idx),
                    name: name.clone(),
                    is_discrete: is_discrete_gpu_name(name),
                    temp_c: if primary_fallback { deep.gpu_temp_fallback_c } else { None },
                    load_pct: if primary_fallback { deep.gpu_load_fallback_pct } else { None },
                    clock_mhz: None,
                    mem_clock_mhz: None,
                    fan_pct: None,
                    power_w: if primary_fallback { deep.gpu_power_fallback_w } else { None },
                    power_limit_w: None,
                    vram_used_gb: if primary_fallback { deep.gpu_vram_used_fallback_gb } else { None },
                    vram_total_gb: vram.or(if primary_fallback { deep.gpu_vram_total_fallback_gb } else { None }),
                }
            })
            .collect()
    };

    let os_label = System::long_os_version().unwrap_or_else(|| "Desktop OS".to_string());
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let source_meta = probe::MetricSourceMeta {
        cpu_clock_source: if live_pdh_ghz.is_some() {
            "pdh".to_string()
        } else {
            "sysinfo".to_string()
        },
        cpu_clock_precision: if live_pdh_ghz.is_some() {
            "os_counter".to_string()
        } else {
            "os_estimate".to_string()
        },
        cpu_temp_source: if deep.lhm_bridge_active && deep.cpu_package_temp_c.is_some() {
            "lhm_pawnio".to_string()
        } else if sys_cpu_temp.is_some() {
            "hwmon".to_string()
        } else if deep.cpu_package_temp_c.is_some() && deep.source_name.is_some() {
            deep.source_name.clone().unwrap_or_else(|| "native".to_string())
        } else if guard.cached_acpi_temp_c.is_some() {
            "acpi_thermal".to_string()
        } else {
            "unavailable".to_string()
        },
        cpu_temp_precision: if (deep.lhm_bridge_active && deep.cpu_package_temp_c.is_some())
            || sys_cpu_temp.is_some()
            || deep.cpu_package_temp_c.is_some()
        {
            "hardware_sensor".to_string()
        } else if guard.cached_acpi_temp_c.is_some() {
            "os_estimate".to_string()
        } else {
            "unavailable".to_string()
        },
        cpu_power_source: if deep.lhm_bridge_active && deep.cpu_power_w.is_some() {
            "lhm_pawnio".to_string()
        } else if rapl_watts.is_some() {
            "intel_rapl".to_string()
        } else if deep.cpu_power_w.is_some() {
            "macmon".to_string()
        } else {
            "unavailable".to_string()
        },
        cpu_power_precision: if cpu_power_w.is_some() {
            "hardware_sensor".to_string()
        } else {
            "unavailable".to_string()
        },
        gpu_source: if !guard.cached_nvidia.is_empty() {
            "nvml_smi".to_string()
        } else if deep.gpu_temp_fallback_c.is_some() || deep.gpu_load_fallback_pct.is_some() {
            if cfg!(target_os = "linux") {
                "drm_hwmon".to_string()
            } else {
                "lhm_or_vendor".to_string()
            }
        } else {
            "os_adapter".to_string()
        },
        gpu_precision: if gpus.iter().any(|g| g.temp_c.is_some()) {
            "hardware_sensor".to_string()
        } else {
            "os_counter".to_string()
        },
        disk_io_source: if guard.cached_pdh_disk_read_mbs.is_some() {
            "pdh".to_string()
        } else {
            "sysinfo".to_string()
        },
        disk_io_precision: "os_counter".to_string(),
        fan_source: if fan_rpm.is_some() {
            if deep.lhm_bridge_active {
                "lhm_pawnio".to_string()
            } else {
                "hwmon".to_string()
            }
        } else {
            "unavailable".to_string()
        },
        fan_precision: if fan_rpm.is_some() {
            "hardware_sensor".to_string()
        } else {
            "unavailable".to_string()
        },
    };

    Ok(NativeTelemetryPayload {
        is_desktop: true,
        platform: detected_platform().to_string(),
        os_label,
        cpu_name,
        cpu_short_name,
        cpu_vendor,
        cpu_clock_ghz,
        cpu_base_ghz,
        cpu_load_pct,
        cpu_package_temp_c: cpu_package_temp_c.map(|t| (t * 10.0).round() / 10.0),
        cpu_power_w: cpu_power_w.map(|w| (w * 10.0).round() / 10.0),
        storage_temp_c: storage_temp_c.map(|t| (t * 10.0).round() / 10.0),
        fan_rpm,
        is_unified_memory: cfg!(all(target_os = "macos", target_arch = "aarch64")),
        cores,
        gpus,
        mem_used_gb,
        mem_total_gb,
        mem_load_pct,
        battery: guard.cached_battery.clone(),
        net_rx_kbps,
        net_tx_kbps,
        disk_read_mbs,
        disk_write_mbs,
        disks: guard.cached_disks.clone(),
        process_count: guard.cached_proc_count,
        top_processes: guard.cached_top_procs.clone(),
        uptime_seconds: System::uptime(),
        timestamp,
        source_meta,
    })
}

fn spawn_background_probe_loop(
    state: Arc<Mutex<MonitorState>>,
    latest_payload: Arc<Mutex<Option<NativeTelemetryPayload>>>,
) {
    // Dedicated 1s telemetry sampler so Main, Floating Overlay, and Phone HUD
    // never collide or reset sysinfo/GetSystemTimes CPU deltas.
    let tele_state = Arc::clone(&state);
    let tele_latest = Arc::clone(&latest_payload);
    std::thread::spawn(move || {
        loop {
            if let Ok(payload) = sample_telemetry(&tele_state) {
                if let Ok(mut slot) = tele_latest.lock() {
                    *slot = Some(payload);
                }
            }
            std::thread::sleep(Duration::from_millis(1000));
        }
    });

    // Dedicated slow probe loop for static OS metadata, NVIDIA, deep sensors (LHM/hwmon/macmon), and battery.
    std::thread::spawn(move || {
        let details = probe_static_details();
        let nvidia_bin = if let Ok(mut guard) = state.lock() {
            guard.static_details = details;
            guard.nvidia_path.clone()
        } else {
            None
        };

        let mut last_battery = Instant::now() - Duration::from_secs(60);
        let mut last_nvidia = Instant::now() - Duration::from_secs(10);
        let mut last_deep = Instant::now() - Duration::from_secs(10);

        loop {
            if let Some(ref bin) = nvidia_bin {
                if last_nvidia.elapsed() >= Duration::from_secs(2) {
                    let gpus = query_nvidia_smi(bin);
                    last_nvidia = Instant::now();
                    if let Ok(mut guard) = state.lock() {
                        if !gpus.is_empty() {
                            guard.cached_nvidia = gpus;
                        }
                    }
                }
            }

            if last_deep.elapsed() >= Duration::from_secs(2) {
                #[cfg(target_os = "windows")]
                let deep = sensor_hub::probe_lhm_http().unwrap_or_default();
                #[cfg(target_os = "linux")]
                let deep = sensor_hub::probe_linux_deep_sensors();
                #[cfg(target_os = "macos")]
                let deep = sensor_hub::probe_macos_deep_sensors();
                last_deep = Instant::now();
                if let Ok(mut guard) = state.lock() {
                    guard.cached_deep = deep;
                }
            }

            if last_battery.elapsed() >= Duration::from_secs(10) {
                let batt = query_battery_state();
                last_battery = Instant::now();
                if let Ok(mut guard) = state.lock() {
                    guard.cached_battery = batt;
                }
            }

            std::thread::sleep(Duration::from_secs(1));
        }
    });
}

// =========================================================================
// Zero-dependency Local LAN HTTP Server for Second-Screen / Phone HUD
// =========================================================================
fn detect_local_lan_ip() -> String {
    if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
        // connect() on UDP does NOT send packets; it queries the OS routing table.
        if sock.connect("1.1.1.1:80").is_ok() {
            if let Ok(addr) = sock.local_addr() {
                let ip = addr.ip().to_string();
                if !ip.starts_with("127.") && ip != "0.0.0.0" {
                    return ip;
                }
            }
        }
    }
    "127.0.0.1".to_string()
}

const PHONE_HUD_HTML: &str = r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<title>StatDeck Live HUD</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; background: #0B1522; color: #F1F5F9; padding: 14px; min-height: 100vh; }
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #1E2E42; }
  .brand { font-weight: 800; font-size: 16px; letter-spacing: -0.02em; color: #FFFFFF; }
  .dot { display: inline-block; width: 8px; height: 8px; border-radius: 99px; background: #22C55E; margin-right: 6px; box-shadow: 0 0 8px #22C55E; }
  .meta { font-size: 11px; color: #94A3B8; font-family: ui-monospace, Menlo, monospace; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 12px; }
  .card { background: #112236; border: 1px solid #1F3552; border-radius: 12px; padding: 12px; }
  .label { font-size: 11px; color: #94A3B8; font-weight: 600; margin-bottom: 4px; }
  .val { font-size: 26px; font-weight: 800; font-family: ui-monospace, Menlo, monospace; font-variant-numeric: tabular-nums; }
  .sub { font-size: 11px; color: #CBD5E1; margin-top: 3px; font-family: ui-monospace, Menlo, monospace; }
  .bar { height: 5px; background: #1E324B; border-radius: 99px; overflow: hidden; margin-top: 8px; }
  .fill { height: 100%; background: #3B82F6; border-radius: 99px; transition: width 0.3s; }
  .wide { grid-column: span 2; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; font-family: ui-monospace, Menlo, monospace; }
  th { text-align: left; color: #64748B; font-size: 10px; padding-bottom: 6px; border-bottom: 1px solid #1E2E42; }
  td { padding: 6px 0; border-bottom: 1px solid #16293F; }
  .right { text-align: right; }
</style>
</head>
<body>
<header>
  <div><span class="dot" id="dot"></span><span class="brand">StatDeck Live HUD</span></div>
  <div class="meta" id="uptime">Connecting…</div>
</header>
<div class="meta" id="host" style="margin-bottom:10px;">Waiting for telemetry…</div>
<div class="grid">
  <div class="card">
    <div class="label">CPU LOAD</div>
    <div class="val" id="cpuLoad">--%</div>
    <div class="sub" id="cpuClk">-- GHz</div>
    <div class="bar"><div class="fill" id="cpuBar" style="width:0%"></div></div>
  </div>
  <div class="card">
    <div class="label">MEMORY (RAM)</div>
    <div class="val" id="memPct">--%</div>
    <div class="sub" id="memGb">-- / -- GB</div>
    <div class="bar"><div class="fill" id="memBar" style="width:0%;background:#38BDF8"></div></div>
  </div>
  <div class="card wide" id="gpuCard">
    <div class="label">GRAPHICS (GPU)</div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
      <div class="val" id="gpuTemp" style="color:#4ADE80">--</div>
      <div class="sub" id="gpuLoad" style="font-size:14px;font-weight:700">--%</div>
    </div>
    <div class="sub" id="gpuMeta">Detecting GPU…</div>
    <div class="bar"><div class="fill" id="gpuBar" style="width:0%;background:#22C55E"></div></div>
  </div>
  <div class="card">
    <div class="label">DISK I/O</div>
    <div class="sub" id="diskR" style="font-size:13px;font-weight:700;color:#fff">R -- MB/s</div>
    <div class="sub" id="diskW">W -- MB/s</div>
  </div>
  <div class="card">
    <div class="label">NETWORK</div>
    <div class="sub" id="netD" style="font-size:13px;font-weight:700;color:#fff">↓ -- KB/s</div>
    <div class="sub" id="netU">↑ -- KB/s</div>
  </div>
  <div class="card wide">
    <div class="label" style="margin-bottom:6px">TOP PROCESSES</div>
    <table><thead><tr><th>Process</th><th class="right">CPU</th><th class="right">RAM</th></tr></thead><tbody id="procs"></tbody></table>
  </div>
</div>
<script>
const fmtNet = k => k >= 1024 ? (k/1024).toFixed(2)+' MB/s' : Math.round(k)+' KB/s';
const fmtUp = s => { if(!s) return '—'; const h=Math.floor(s/3600), m=Math.floor((s%3600)/60); return h>0 ? h+'h '+m+'m' : m+'m'; };
async function tick(){
  try{
    const r = await fetch('/api/telemetry', {cache:'no-store'});
    const d = await r.json();
    document.getElementById('dot').style.background = '#22C55E';
    document.getElementById('host').textContent = (d.cpuShortName||d.cpuName) + ' · ' + (d.osLabel||'');
    document.getElementById('uptime').textContent = 'Up ' + fmtUp(d.uptimeSeconds);
    document.getElementById('cpuLoad').textContent = d.cpuLoadPct + '%';
    document.getElementById('cpuClk').textContent = Number(d.cpuClockGhz||0).toFixed(2) + ' GHz';
    document.getElementById('cpuBar').style.width = Math.min(100, d.cpuLoadPct) + '%';
    document.getElementById('memPct').textContent = d.memLoadPct + '%';
    document.getElementById('memGb').textContent = d.memUsedGb.toFixed(1) + ' / ' + d.memTotalGb.toFixed(1) + ' GB';
    document.getElementById('memBar').style.width = Math.min(100, d.memLoadPct) + '%';
    const g = (d.gpus && d.gpus[0]) || null;
    if(g){
      const gt = g.tempC;
      document.getElementById('gpuTemp').textContent = gt != null ? Math.round(gt)+'°C' : 'Active';
      document.getElementById('gpuTemp').style.color = gt >= 80 ? '#F87171' : gt >= 65 ? '#FBBF24' : '#4ADE80';
      document.getElementById('gpuLoad').textContent = g.loadPct != null ? g.loadPct + '% load' : '';
      const parts = [g.name];
      if(g.clockMhz != null) parts.push(g.clockMhz+' MHz');
      if(g.powerW != null) parts.push(Math.round(g.powerW)+'W');
      if(g.fanPct != null) parts.push('Fan '+g.fanPct+'%');
      if(g.vramTotalGb != null && g.vramUsedGb != null) parts.push(g.vramUsedGb.toFixed(1)+'/'+g.vramTotalGb.toFixed(0)+' GB');
      document.getElementById('gpuMeta').textContent = parts.join(' · ');
      document.getElementById('gpuBar').style.width = Math.min(100, g.loadPct||0) + '%';
    }
    document.getElementById('diskR').textContent = 'R ' + Number(d.diskReadMbs||0).toFixed(2) + ' MB/s';
    document.getElementById('diskW').textContent = 'W ' + Number(d.diskWriteMbs||0).toFixed(2) + ' MB/s';
    document.getElementById('netD').textContent = '↓ ' + fmtNet(d.netRxKbps||0);
    document.getElementById('netU').textContent = '↑ ' + fmtNet(d.netTxKbps||0);
    const tb = document.getElementById('procs');
    tb.innerHTML = (d.topProcesses||[]).slice(0,6).map(p =>
      '<tr><td>'+String(p.name).replace(/[<>&]/g,'')+'</td><td class="right">'+Number(p.cpuPct).toFixed(1)+'%</td><td class="right">'+(p.memoryMb>=1024?(p.memoryMb/1024).toFixed(1)+'G':Math.round(p.memoryMb)+'M')+'</td></tr>'
    ).join('');
  }catch(e){
    document.getElementById('dot').style.background = '#EF4444';
    document.getElementById('uptime').textContent = 'Offline';
  }
}
tick();
setInterval(tick, 1000);
</script>
</body>
</html>"#;

fn handle_http_client(mut stream: TcpStream, latest: &Arc<Mutex<Option<NativeTelemetryPayload>>>, monitor: &Arc<Mutex<MonitorState>>) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
    let mut buf = [0u8; 2048];
    let n = match stream.read(&mut buf) {
        Ok(n) if n > 0 => n,
        _ => return,
    };
    let req = String::from_utf8_lossy(&buf[..n]);
    let first_line = req.lines().next().unwrap_or("");
    let path = first_line.split_whitespace().nth(1).unwrap_or("/");

    if path.starts_with("/api/telemetry") {
        let payload = latest
            .lock()
            .ok()
            .and_then(|g| g.clone())
            .or_else(|| sample_telemetry(monitor).ok());
        let body = match payload {
            Some(p) => serde_json::to_string(&p).unwrap_or_else(|_| "{}".to_string()),
            None => "{}".to_string(),
        };
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
    } else if path == "/" || path.starts_with("/hud") {
        let body = PHONE_HUD_HTML.as_bytes();
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            body.len()
        );
        let _ = stream.write_all(resp.as_bytes());
        let _ = stream.write_all(body);
    } else {
        let resp = "HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nNot Found";
        let _ = stream.write_all(resp.as_bytes());
    }
}

fn current_phone_hud_status(rt: &AppRuntimeState) -> PhoneHudStatus {
    let running = rt.hud_running.load(Ordering::SeqCst);
    let port = rt.hud_port.lock().map(|p| *p).unwrap_or(9480);
    let lan_ip = detect_local_lan_ip();
    PhoneHudStatus {
        running,
        url: if running {
            format!("http://{}:{}/hud", lan_ip, port)
        } else {
            String::new()
        },
        port,
        lan_ip,
    }
}

// =========================================================================
// Tauri Commands
// =========================================================================
#[tauri::command]
fn get_native_telemetry(rt: tauri::State<'_, AppRuntimeState>) -> Result<NativeTelemetryPayload, String> {
    // Serve cached snapshot from the single dedicated 1s background sampler (instant & contention-free).
    if let Ok(latest) = rt.latest_payload.lock() {
        if let Some(ref cached) = *latest {
            return Ok(cached.clone());
        }
    }
    let payload = sample_telemetry(&rt.monitor)?;
    if let Ok(mut latest) = rt.latest_payload.lock() {
        *latest = Some(payload.clone());
    }
    Ok(payload)
}

#[tauri::command]
fn launch_sensor_helper() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        if let Some(exe) = sensor_hub::detect_lhm_exe() {
            Command::new(&exe)
                .spawn()
                .map_err(|e| format!("Failed to start LibreHardwareMonitor: {}", e))?;
            return Ok(format!("Launched {}", exe));
        }
        return Err("LibreHardwareMonitor is not installed yet.".to_string());
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Sensor helper launch is for Windows LibreHardwareMonitor.".to_string())
    }
}

#[tauri::command]
fn launch_pawnio_installer() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        if let Some(setup_path) = sensor_hub::detect_local_pawnio_setup() {
            #[link(name = "shell32")]
            extern "system" {
                fn ShellExecuteW(
                    hwnd: *mut core::ffi::c_void,
                    operation: *const u16,
                    file: *const u16,
                    parameters: *const u16,
                    directory: *const u16,
                    show_cmd: i32,
                ) -> isize;
            }
            let mut op: Vec<u16> = "runas".encode_utf16().collect();
            op.push(0);
            let mut wide_path: Vec<u16> = setup_path.encode_utf16().collect();
            wide_path.push(0);
            let code = unsafe {
                ShellExecuteW(
                    std::ptr::null_mut(),
                    op.as_ptr(),
                    wide_path.as_ptr(),
                    std::ptr::null(),
                    std::ptr::null(),
                    1,
                )
            };
            if code <= 32 {
                return Err(format!("Could not start PawnIO_setup.exe (code {}).", code));
            }
            return Ok("Started local PawnIO_setup.exe installer.".to_string());
        }
        return Err("NO_LOCAL_SETUP".to_string());
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("PawnIO is a Windows sensor driver.".to_string())
    }
}

#[tauri::command]
fn get_capability_profile(
    rt: tauri::State<'_, AppRuntimeState>,
) -> Result<probe::CapabilityProfile, String> {
    let guard = rt.monitor.lock().map_err(|_| "Monitor state lock failed".to_string())?;
    let cpu_name = guard
        .sys
        .cpus()
        .first()
        .map(|c| c.brand().trim().to_string())
        .unwrap_or_default();
    let mut gpu_names: Vec<String> = guard.cached_nvidia.iter().map(|g| g.name.clone()).collect();
    for (name, _) in &guard.static_details.gpu_names {
        if !gpu_names.iter().any(|existing| existing.eq_ignore_ascii_case(name)) {
            gpu_names.push(name.clone());
        }
    }
    let pawnio_present = sensor_hub::detect_pawnio_installed().is_some();
    Ok(probe::build_capability_profile(
        detected_platform(),
        &cpu_name,
        &gpu_names,
        guard.nvidia_path.is_some(),
        pawnio_present,
        guard.cached_deep.lhm_bridge_active,
        guard.cached_deep.source_name.as_deref(),
    ))
}

#[tauri::command]
fn get_hardware_sensor_hub(
    rt: tauri::State<'_, AppRuntimeState>,
) -> Result<sensor_hub::HardwareSensorHubReport, String> {
    let guard = rt.monitor.lock().map_err(|_| "Monitor state lock failed".to_string())?;
    let cpu_name = guard
        .sys
        .cpus()
        .first()
        .map(|c| c.brand().trim().to_string())
        .unwrap_or_default();
    let cpu_vendor = detected_vendor(&cpu_name);
    let mut gpu_names: Vec<String> = guard.cached_nvidia.iter().map(|g| g.name.clone()).collect();
    for (name, _) in &guard.static_details.gpu_names {
        if !gpu_names.iter().any(|existing| existing.eq_ignore_ascii_case(name)) {
            gpu_names.push(name.clone());
        }
    }
    Ok(sensor_hub::build_sensor_hub_report(
        detected_platform(),
        cpu_vendor,
        &gpu_names,
        guard.nvidia_path.as_deref(),
        &guard.cached_deep,
    ))
}

#[tauri::command]
fn get_native_specs(rt: tauri::State<'_, AppRuntimeState>) -> Result<NativeSystemSpecs, String> {
    let mut guard = rt.monitor.lock().map_err(|_| "Monitor state lock failed".to_string())?;
    if guard.sys.cpus().is_empty() {
        guard.sys.refresh_cpu_all();
    }
    if guard.sys.total_memory() == 0 {
        guard.sys.refresh_memory();
    }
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
        display_summary: guard.static_details.display_summary.clone(),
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
        driver_backend: "Native Tauri 2 + Win32 PDH + sysinfo 0.33 + NVML Read-Only".to_string(),
        elevation_status: "Standard Read-Only User Telemetry".to_string(),
        anti_cheat_mode: "ON · Zero DLL injection, zero DXGI/Vulkan hooks, read-only OS queries".to_string(),
    })
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http/https links are allowed.".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        #[link(name = "shell32")]
        extern "system" {
            fn ShellExecuteW(
                hwnd: *mut core::ffi::c_void,
                operation: *const u16,
                file: *const u16,
                parameters: *const u16,
                directory: *const u16,
                show_cmd: i32,
            ) -> isize;
        }
        let mut op: Vec<u16> = "open".encode_utf16().collect();
        op.push(0);
        let mut wide_url: Vec<u16> = trimmed.encode_utf16().collect();
        wide_url.push(0);
        let code = unsafe {
            ShellExecuteW(
                std::ptr::null_mut(),
                op.as_ptr(),
                wide_url.as_ptr(),
                std::ptr::null(),
                std::ptr::null(),
                1,
            )
        };
        if code <= 32 {
            return Err(format!("Could not open browser (code {}).", code));
        }
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open link: {}", e))?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open link: {}", e))?;
        return Ok(());
    }
}

#[tauri::command]
fn start_phone_hud(rt: tauri::State<'_, AppRuntimeState>) -> Result<PhoneHudStatus, String> {
    if rt.hud_running.load(Ordering::SeqCst) {
        return Ok(current_phone_hud_status(&rt));
    }

    let listener = TcpListener::bind("0.0.0.0:9480")
        .or_else(|_| TcpListener::bind("0.0.0.0:0"))
        .map_err(|e| format!("Could not start LAN HUD server: {}", e))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Could not read HUD port: {}", e))?
        .port();
    let _ = listener.set_nonblocking(true);

    if let Ok(mut p) = rt.hud_port.lock() {
        *p = port;
    }
    rt.hud_running.store(true, Ordering::SeqCst);

    let running = Arc::clone(&rt.hud_running);
    let latest = Arc::clone(&rt.latest_payload);
    let monitor = Arc::clone(&rt.monitor);

    std::thread::spawn(move || {
        while running.load(Ordering::SeqCst) {
            match listener.accept() {
                Ok((stream, _addr)) => {
                    let latest_c = Arc::clone(&latest);
                    let mon_c = Arc::clone(&monitor);
                    std::thread::spawn(move || handle_http_client(stream, &latest_c, &mon_c));
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(120));
                }
                Err(_) => {
                    std::thread::sleep(Duration::from_millis(200));
                }
            }
        }
    });

    Ok(current_phone_hud_status(&rt))
}

#[tauri::command]
fn stop_phone_hud(rt: tauri::State<'_, AppRuntimeState>) -> PhoneHudStatus {
    rt.hud_running.store(false, Ordering::SeqCst);
    current_phone_hud_status(&rt)
}

#[tauri::command]
fn get_phone_hud_status(rt: tauri::State<'_, AppRuntimeState>) -> PhoneHudStatus {
    current_phone_hud_status(&rt)
}

#[tauri::command]
async fn open_overlay_window(
    app: tauri::AppHandle,
    rt: tauri::State<'_, AppRuntimeState>,
    settings_json: Option<String>,
) -> Result<bool, String> {
    if let Some(json) = settings_json {
        if let Ok(mut g) = rt.overlay_settings_json.lock() {
            *g = Some(json.clone());
        }
        let _ = app.emit("statdeck-overlay-update", json);
    }

    if let Some(win) = app.get_webview_window("overlay") {
        let _ = win.show();
        let _ = win.set_always_on_top(true);
        let _ = win.set_focus();
        return Ok(true);
    }

    log_startup_message("Creating floating overlay window (async)...");
    let build_res = tauri::WebviewWindowBuilder::new(
        &app,
        "overlay",
        tauri::WebviewUrl::App("index.html".into()),
    )
    .initialization_script("window.__STATDECK_OVERLAY__ = true;")
    .title("StatDeck Overlay")
    .inner_size(520.0, 140.0)
    .min_inner_size(200.0, 56.0)
    .position(36.0, 36.0)
    .decorations(false)
    .transparent(true)
    .always_on_top(true)
    .skip_taskbar(true)
    .resizable(true)
    .build();

    match build_res {
        Ok(win) => {
            let _ = win.show();
            let _ = win.set_always_on_top(true);
            log_startup_message("Floating overlay window created successfully.");
            Ok(true)
        }
        Err(e) => {
            let msg = format!("Could not open overlay window: {}", e);
            log_startup_message(&msg);
            Err(msg)
        }
    }
}

#[tauri::command]
async fn close_overlay_window(app: tauri::AppHandle) -> Result<bool, String> {
    if let Some(win) = app.get_webview_window("overlay") {
        win.close().map_err(|e| format!("Failed to close overlay: {}", e))?;
    }
    Ok(false)
}

#[tauri::command]
fn is_overlay_open(app: tauri::AppHandle) -> bool {
    app.get_webview_window("overlay").is_some()
}

#[tauri::command]
async fn set_overlay_click_through(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("overlay") {
        win.set_ignore_cursor_events(enabled)
            .map_err(|e| format!("Failed to set click-through: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
fn sync_overlay_state(
    app: tauri::AppHandle,
    rt: tauri::State<'_, AppRuntimeState>,
    settings_json: String,
) -> Result<(), String> {
    if let Ok(mut g) = rt.overlay_settings_json.lock() {
        *g = Some(settings_json.clone());
    }
    let _ = app.emit("statdeck-overlay-update", settings_json);
    Ok(())
}

#[tauri::command]
fn get_overlay_state(rt: tauri::State<'_, AppRuntimeState>) -> Option<String> {
    rt.overlay_settings_json.lock().ok().and_then(|g| g.clone())
}

#[tauri::command]
fn window_minimize(window: tauri::WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_toggle_maximize(window: tauri::WebviewWindow) -> Result<bool, String> {
    let maximized = window.is_maximized().unwrap_or(false);
    if maximized {
        window.unmaximize().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.maximize().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[tauri::command]
fn window_is_maximized(window: tauri::WebviewWindow) -> bool {
    window.is_maximized().unwrap_or(false)
}

#[tauri::command]
fn window_close(window: tauri::WebviewWindow) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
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

    let data_path = default_data_dir();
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
        let msg = format!("PANIC: {}", info);
        log_startup_message(&msg);
        show_native_error_box(
            "StatDeck Startup Error",
            &format!(
                "StatDeck encountered an unexpected error while starting:\n\n{}\n\nDetails were saved to your StatDeck data folder (startup.log).",
                info
            ),
        );
    }));

    log_startup_message(&format!(
        "Starting StatDeck v{} on {}",
        env!("CARGO_PKG_VERSION"),
        detected_platform()
    ));

    let monitor = Arc::new(Mutex::new(MonitorState::new()));
    let bg_monitor = Arc::clone(&monitor);
    let latest_payload = Arc::new(Mutex::new(None));
    let bg_latest = Arc::clone(&latest_payload);

    let runtime = AppRuntimeState {
        monitor,
        latest_payload,
        hud_running: Arc::new(AtomicBool::new(false)),
        hud_port: Arc::new(Mutex::new(9480)),
        overlay_settings_json: Arc::new(Mutex::new(None)),
    };

    let result = tauri::Builder::default()
        .manage(runtime)
        .setup(move |_app| {
            log_startup_message("Tauri setup complete; spawning dedicated 1s telemetry & sensor probe loops.");
            spawn_background_probe_loop(bg_monitor, bg_latest);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_native_telemetry,
            get_native_specs,
            get_hardware_sensor_hub,
            get_capability_profile,
            launch_sensor_helper,
            launch_pawnio_installer,
            open_external_url,
            start_phone_hud,
            stop_phone_hud,
            get_phone_hud_status,
            open_overlay_window,
            close_overlay_window,
            is_overlay_open,
            set_overlay_click_through,
            sync_overlay_state,
            get_overlay_state,
            window_minimize,
            window_toggle_maximize,
            window_is_maximized,
            window_close,
            set_always_on_top,
            get_install_info
        ])
        .run(tauri::generate_context!());

    if let Err(err) = result {
        let msg = format!("TAURI RUN ERROR: {}", err);
        log_startup_message(&msg);
        show_native_error_box(
            "StatDeck Could Not Start",
            &format!(
                "StatDeck could not open its window:\n\n{}\n\nOn Windows, make sure Microsoft Edge WebView2 Runtime is installed and try running StatDeck-v0.3-Windows-Setup.exe to repair.",
                err
            ),
        );
    }
}
