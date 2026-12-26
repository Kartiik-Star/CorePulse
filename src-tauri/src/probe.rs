use serde::Serialize;
use std::time::{Duration, Instant};

#[derive(Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PciGpuDevice {
    pub vendor_id: String, // e.g. "0x10DE", "0x1002", "0x8086", "APPLE"
    pub vendor_name: String,
    pub name: String,
    pub primary_backend: String,
    pub fallback_backend: String,
    pub runtime_lib_loaded: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CollectorChainStatus {
    pub subsystem: String, // "baseline" | "cpu" | "gpu_nvidia" | "gpu_amd" | "gpu_intel" | "gpu_apple"
    pub active_source: String,
    pub precision: String, // "hardware_sensor" | "os_counter" | "os_estimate" | "unavailable"
    pub chain: Vec<String>,
    pub detail: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityProfile {
    pub os: String,
    pub arch: String,
    pub virtualization: String, // "Bare Metal" | "WSL" | "Container" | "Virtual Machine"
    pub elevation: String,      // "admin" | "root" | "standard"
    pub cpu_vendor_id: String,  // "GenuineIntel" | "AuthenticAMD" | "Apple"
    pub cpu_vendor_label: String,
    pub gpu_devices: Vec<PciGpuDevice>,
    pub nvml_runtime_loaded: bool,
    pub adl_runtime_loaded: bool,
    pub igcl_runtime_loaded: bool,
    pub rapl_available: bool,
    pub hwmon_available: bool,
    pub pawnio_present: bool,
    pub lhm_bridge_ready: bool,
    pub collector_chains: Vec<CollectorChainStatus>,
    pub probe_duration_ms: u64,
}

#[derive(Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MetricSourceMeta {
    pub cpu_clock_source: String,
    pub cpu_clock_precision: String,
    pub cpu_temp_source: String,
    pub cpu_temp_precision: String,
    pub cpu_power_source: String,
    pub cpu_power_precision: String,
    pub gpu_source: String,
    pub gpu_precision: String,
    pub disk_io_source: String,
    pub disk_io_precision: String,
    pub fan_source: String,
    pub fan_precision: String,
}

pub fn detect_elevation() -> String {
    #[cfg(target_os = "windows")]
    {
        // Pure Win32 API check via OpenProcessToken + GetTokenInformation(TokenElevation) — zero subprocesses.
        use core::ffi::c_void;
        const TOKEN_QUERY: u32 = 0x0008;
        const TOKEN_ELEVATION_CLASS: u32 = 20;

        #[repr(C)]
        struct TokenElevation {
            token_is_elevated: u32,
        }

        #[link(name = "kernel32")]
        extern "system" {
            fn GetCurrentProcess() -> *mut c_void;
            fn CloseHandle(handle: *mut c_void) -> i32;
        }
        #[link(name = "advapi32")]
        extern "system" {
            fn OpenProcessToken(process_handle: *mut c_void, desired_access: u32, token_handle: *mut *mut c_void) -> i32;
            fn GetTokenInformation(
                token_handle: *mut c_void,
                token_info_class: u32,
                token_info: *mut c_void,
                token_info_length: u32,
                return_length: *mut u32,
            ) -> i32;
        }

        unsafe {
            let mut token: *mut c_void = std::ptr::null_mut();
            if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) != 0 && !token.is_null() {
                let mut elev = TokenElevation { token_is_elevated: 0 };
                let mut ret_len: u32 = 0;
                let ok = GetTokenInformation(
                    token,
                    TOKEN_ELEVATION_CLASS,
                    (&mut elev as *mut TokenElevation).cast::<c_void>(),
                    std::mem::size_of::<TokenElevation>() as u32,
                    &mut ret_len,
                );
                CloseHandle(token);
                if ok != 0 && elev.token_is_elevated != 0 {
                    return "admin".to_string();
                }
            }
        }
        "standard".to_string()
    }
    #[cfg(unix)]
    {
        if std::fs::read_to_string("/proc/self/status")
            .ok()
            .and_then(|s| {
                s.lines()
                    .find(|l| l.starts_with("Uid:"))
                    .and_then(|l| l.split_whitespace().nth(1))
                    .map(|u| u == "0")
            })
            .unwrap_or(false)
        {
            return "root".to_string();
        }
        if std::env::var("USER").ok().as_deref() == Some("root") {
            return "root".to_string();
        }
        "standard".to_string()
    }
}

pub fn detect_virtualization() -> String {
    #[cfg(target_os = "linux")]
    {
        if let Ok(ver) = std::fs::read_to_string("/proc/version") {
            let lower = ver.to_lowercase();
            if lower.contains("microsoft") || lower.contains("wsl") {
                return "WSL".to_string();
            }
        }
        if std::path::Path::new("/.dockerenv").exists()
            || std::path::Path::new("/run/.containerenv").exists()
        {
            return "Container".to_string();
        }
        if let Ok(prod) = std::fs::read_to_string("/sys/class/dmi/id/product_name") {
            let p = prod.to_lowercase();
            if p.contains("virtualbox")
                || p.contains("vmware")
                || p.contains("qemu")
                || p.contains("kvm")
                || p.contains("hyper-v")
                || p.contains("bhyve")
            {
                return "Virtual Machine".to_string();
            }
        }
        "Bare Metal".to_string()
    }
    #[cfg(target_os = "windows")]
    {
        let sys_man = std::env::var("PROCESSOR_IDENTIFIER").unwrap_or_default().to_lowercase();
        if sys_man.contains("virtual") {
            return "Virtual Machine".to_string();
        }
        "Bare Metal".to_string()
    }
    #[cfg(target_os = "macos")]
    {
        "Bare Metal".to_string()
    }
}

pub fn normalize_cpu_vendor_id(cpu_name: &str) -> (&'static str, &'static str) {
    let lower = cpu_name.to_lowercase();
    if lower.contains("amd") || lower.contains("ryzen") || lower.contains("epyc") || lower.contains("threadripper") {
        ("AuthenticAMD", "AMD")
    } else if lower.contains("apple") || cfg!(all(target_os = "macos", target_arch = "aarch64")) {
        ("Apple", "Apple")
    } else {
        ("GenuineIntel", "Intel")
    }
}

/// Runtime-only dynamic library probe (NEVER hard-links vendor DLLs/SOs).
#[cfg(target_os = "windows")]
fn try_load_windows_dll(name: &str) -> bool {
    use core::ffi::c_void;
    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryW(lp_lib_file_name: *const u16) -> *mut c_void;
        fn FreeLibrary(h_lib_module: *mut c_void) -> i32;
    }
    let mut wide: Vec<u16> = name.encode_utf16().collect();
    wide.push(0);
    unsafe {
        let handle = LoadLibraryW(wide.as_ptr());
        if !handle.is_null() {
            FreeLibrary(handle);
            true
        } else {
            false
        }
    }
}

#[cfg(target_os = "linux")]
fn linux_so_exists(candidates: &[&str]) -> bool {
    for c in candidates {
        if std::path::Path::new(c).exists() {
            return true;
        }
    }
    false
}

pub fn probe_runtime_libraries() -> (bool, bool, bool) {
    #[cfg(target_os = "windows")]
    {
        let nvml = try_load_windows_dll("nvml.dll");
        let adl = try_load_windows_dll("atiadlxx.dll") || try_load_windows_dll("atiadlxy.dll");
        let igcl = try_load_windows_dll("ControlLib.dll");
        (nvml, adl, igcl)
    }
    #[cfg(target_os = "linux")]
    {
        let nvml = linux_so_exists(&[
            "/usr/lib/x86_64-linux-gnu/libnvidia-ml.so.1",
            "/usr/lib64/libnvidia-ml.so.1",
            "/usr/lib/libnvidia-ml.so.1",
            "/usr/local/lib/libnvidia-ml.so.1",
        ]);
        let adl = std::path::Path::new("/sys/module/amdgpu").exists();
        let igcl = std::path::Path::new("/sys/module/i915").exists()
            || std::path::Path::new("/sys/module/xe").exists();
        (nvml, adl, igcl)
    }
    #[cfg(target_os = "macos")]
    {
        (false, false, false)
    }
}

pub fn detect_pci_vendor_id(name: &str) -> (&'static str, &'static str) {
    let lower = name.to_lowercase();
    if lower.contains("nvidia") || lower.contains("geforce") || lower.contains("rtx") || lower.contains("gtx") || lower.contains("quadro") {
        ("0x10DE", "NVIDIA")
    } else if lower.contains("amd") || lower.contains("radeon") || lower.contains("rx ") {
        ("0x1002", "AMD")
    } else if lower.contains("intel") || lower.contains("iris") || lower.contains("uhd") || lower.contains("arc ") || lower.contains("hd graphics") {
        ("0x8086", "Intel")
    } else if lower.contains("apple") {
        ("APPLE", "Apple")
    } else {
        ("0x0000", "Generic")
    }
}

pub fn has_linux_hwmon() -> bool {
    #[cfg(target_os = "linux")]
    {
        std::fs::read_dir("/sys/class/hwmon").map(|mut d| d.next().is_some()).unwrap_or(false)
    }
    #[cfg(not(target_os = "linux"))]
    {
        false
    }
}

pub fn has_linux_rapl() -> bool {
    #[cfg(target_os = "linux")]
    {
        std::fs::read_to_string("/sys/class/powercap/intel-rapl/intel-rapl:0/energy_uj").is_ok()
    }
    #[cfg(not(target_os = "linux"))]
    {
        false
    }
}

/// Computes live Linux RAPL CPU package power (Watts) from microjoules energy counter delta.
#[cfg(target_os = "linux")]
pub struct LinuxRaplSampler {
    last_uj: Option<u64>,
    last_at: Option<Instant>,
}

#[cfg(target_os = "linux")]
impl LinuxRaplSampler {
    pub fn new() -> Self {
        Self { last_uj: None, last_at: None }
    }

    pub fn sample_watts(&mut self) -> Option<f64> {
        let raw = std::fs::read_to_string("/sys/class/powercap/intel-rapl/intel-rapl:0/energy_uj").ok()?;
        let cur_uj = raw.trim().parse::<u64>().ok()?;
        let now = Instant::now();
        let out = match (self.last_uj, self.last_at) {
            (Some(prev), Some(prev_at)) => {
                let dt = now.duration_since(prev_at).as_secs_f64();
                if dt >= 0.25 && cur_uj >= prev {
                    let watts = ((cur_uj - prev) as f64 / 1_000_000.0) / dt;
                    if watts.is_finite() && watts >= 0.0 && watts < 600.0 {
                        Some((watts * 10.0).round() / 10.0)
                    } else {
                        None
                    }
                } else {
                    None
                }
            }
            _ => None,
        };
        self.last_uj = Some(cur_uj);
        self.last_at = Some(now);
        out
    }
}

pub fn build_capability_profile(
    os: &str,
    cpu_name: &str,
    gpu_names: &[String],
    nvidia_smi_found: bool,
    pawnio_present: bool,
    lhm_bridge_ready: bool,
    macos_temp_source: Option<&str>,
) -> CapabilityProfile {
    let start = Instant::now();
    let arch = std::env::consts::ARCH.to_string();
    let elevation = detect_elevation();
    let virtualization = detect_virtualization();
    let (cpu_vendor_id, cpu_vendor_label) = normalize_cpu_vendor_id(cpu_name);
    let (nvml_loaded, adl_loaded, igcl_loaded) = probe_runtime_libraries();
    let hwmon_available = has_linux_hwmon();
    let rapl_available = has_linux_rapl();

    let mut gpu_devices = Vec::new();
    for gname in gpu_names {
        let (vid, vname) = detect_pci_vendor_id(gname);
        let (primary, fallback, loaded) = match (os, vid) {
            ("windows", "0x10DE") => (
                "NVML (nvml.dll)".to_string(),
                "nvidia-smi CSV / LHM / DXGI".to_string(),
                nvml_loaded || nvidia_smi_found,
            ),
            ("windows", "0x1002") => (
                "AMD ADL / ADLX (atiadlxx.dll)".to_string(),
                "LHM AMD Provider / DXGI".to_string(),
                adl_loaded || lhm_bridge_ready,
            ),
            ("windows", "0x8086") => (
                "Intel Control Library (IGCL)".to_string(),
                "LHM Intel Provider / DXGI".to_string(),
                igcl_loaded || lhm_bridge_ready,
            ),
            ("linux", "0x10DE") => (
                "NVML (libnvidia-ml.so.1)".to_string(),
                "nvidia-smi CSV poller".to_string(),
                nvml_loaded || nvidia_smi_found,
            ),
            ("linux", "0x1002") => (
                "/sys/class/drm + amdgpu hwmon".to_string(),
                "DRM gpu_busy_percent / rocm-smi".to_string(),
                adl_loaded || hwmon_available,
            ),
            ("linux", "0x8086") => (
                "/sys/class/drm + i915/xe hwmon".to_string(),
                "intel_gpu_top".to_string(),
                igcl_loaded || hwmon_available,
            ),
            ("macos-arm", _) => (
                "IOHIDEventSystem / IOReport (macmon)".to_string(),
                "sysctl / Metal IOAccelerator".to_string(),
                macos_temp_source.is_some(),
            ),
            ("macos-intel", "0x1002") => (
                "IOKit / Metal IOAccelerator".to_string(),
                "sysctl / IOPMrootDomain".to_string(),
                true,
            ),
            ("macos-intel", _) => (
                "IOKit / osx-cpu-temp / Intel Power Gadget".to_string(),
                "sysctl / IOPMrootDomain".to_string(),
                macos_temp_source.is_some(),
            ),
            _ => ("OS Display Driver".to_string(), "sysinfo".to_string(), false),
        };
        gpu_devices.push(PciGpuDevice {
            vendor_id: vid.to_string(),
            vendor_name: vname.to_string(),
            name: gname.clone(),
            primary_backend: primary,
            fallback_backend: fallback,
            runtime_lib_loaded: loaded,
        });
    }

    let mut chains = Vec::new();
    // Baseline chain
    let baseline_src = match os {
        "windows" => "sysinfo + Win32 PDH",
        "linux" => "sysinfo + /proc + netlink",
        _ => "sysinfo + sysctl + IOKit",
    };
    chains.push(CollectorChainStatus {
        subsystem: "baseline".to_string(),
        active_source: baseline_src.to_string(),
        precision: "os_counter".to_string(),
        chain: vec![baseline_src.to_string(), "sysinfo".to_string()],
        detail: format!("OS={} · Arch={} · Privilege={} · {}", os, arch, elevation, virtualization),
    });

    // CPU chain
    let (cpu_active, cpu_prec, cpu_chain, cpu_detail) = match os {
        "windows" => {
            if lhm_bridge_ready {
                (
                    "LibreHardwareMonitor (PawnIO bridge)".to_string(),
                    "hardware_sensor".to_string(),
                    vec!["LibreHardwareMonitor (127.0.0.1:8085)".to_string(), "Win32 PDH".to_string(), "sysinfo".to_string()],
                    "Live CPU die temp, per-core temps, package W, and fan RPM active.".to_string(),
                )
            } else {
                (
                    "Win32 PDH (clocks/load)".to_string(),
                    "os_counter".to_string(),
                    vec!["LibreHardwareMonitor + PawnIO".to_string(), "Win32 PDH".to_string(), "sysinfo".to_string()],
                    if pawnio_present {
                        "PawnIO detected! Open LibreHardwareMonitor Web Server (port 8085) to activate die temps.".to_string()
                    } else {
                        "Using dynamic Turbo GHz from PDH. Install PawnIO + LibreHardwareMonitor for die temps & fan RPM.".to_string()
                    },
                )
            }
        }
        "linux" => (
            if rapl_available { "hwmon + intel-rapl".to_string() } else { "sysfs hwmon".to_string() },
            if hwmon_available { "hardware_sensor".to_string() } else { "os_counter".to_string() },
            vec!["hwmon (coretemp/k10temp/zenpower)".to_string(), "intel-rapl".to_string(), "sysinfo".to_string()],
            if rapl_available {
                "Direct kernel hwmon temps + live RAPL package wattage active.".to_string()
            } else {
                "Direct kernel hwmon active. Run as root / cap_sys_rawio for RAPL energy counters.".to_string()
            },
        ),
        _ => (
            macos_temp_source.unwrap_or("sysctl + Mach host_info").to_string(),
            if macos_temp_source.is_some() { "hardware_sensor".to_string() } else { "os_counter".to_string() },
            vec!["IOHIDEventSystem / iSMC / macmon".to_string(), "sysctl".to_string()],
            if macos_temp_source.is_some() {
                "Live Apple die temperature sensor active.".to_string()
            } else {
                "Using sysctl/pmset. Install macmon (Apple Silicon) or osx-cpu-temp (Intel) for die temps.".to_string()
            },
        ),
    };
    chains.push(CollectorChainStatus {
        subsystem: "cpu".to_string(),
        active_source: cpu_active,
        precision: cpu_prec,
        chain: cpu_chain,
        detail: cpu_detail,
    });

    let elapsed_ms = start.elapsed().as_millis().min(Duration::from_secs(10).as_millis()) as u64;

    CapabilityProfile {
        os: os.to_string(),
        arch,
        virtualization,
        elevation,
        cpu_vendor_id: cpu_vendor_id.to_string(),
        cpu_vendor_label: cpu_vendor_label.to_string(),
        gpu_devices,
        nvml_runtime_loaded: nvml_loaded,
        adl_runtime_loaded: adl_loaded,
        igcl_runtime_loaded: igcl_loaded,
        rapl_available,
        hwmon_available,
        pawnio_present,
        lhm_bridge_ready,
        collector_chains: chains,
        probe_duration_ms: elapsed_ms,
    }
}
