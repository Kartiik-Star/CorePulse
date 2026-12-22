import type { CSharpProjectFile } from '../types';

export const CSHARP_CORE_FILES: CSharpProjectFile[] = [
  {
    path: 'CorePulse.csproj',
    folder: 'Root',
    name: 'CorePulse.csproj',
    language: 'xml',
    description: 'SDK-style .NET Framework 4.7.2 WPF + WinForms project targeting x64 for PawnIO compatibility.',
    content: `<Project Sdk="Microsoft.NET.Sdk">

  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net472</TargetFramework>
    <UseWPF>true</UseWPF>
    <UseWindowsForms>true</UseWindowsForms>
    <PlatformTarget>x64</PlatformTarget>
    <Platforms>x64</Platforms>
    <Prefer32Bit>false</Prefer32Bit>
    <LangVersion>7.3</LangVersion>
    <AssemblyName>CorePulse</AssemblyName>
    <RootNamespace>CorePulse</RootNamespace>
    <ApplicationManifest>app.manifest</ApplicationManifest>
    <ApplicationIcon>Assets\\CorePulse.ico</ApplicationIcon>
    <GenerateAssemblyInfo>true</GenerateAssemblyInfo>
    <Version>0.3.0</Version>
    <Authors>CorePulse</Authors>
    <Description>Lightweight Core Temp-inspired hardware monitor for Windows 7 through Windows 11.</Description>
  </PropertyGroup>

  <ItemGroup>
    <Resource Include="Assets\\CorePulse.ico" />
    <Resource Include="Assets\\CorePulse.png" />
  </ItemGroup>

  <ItemGroup>
    <PackageReference Include="LibreHardwareMonitorLib" Version="0.9.6" />
  </ItemGroup>

  <ItemGroup>
    <Reference Include="System.Management" />
    <Reference Include="System.Runtime.Serialization" />
  </ItemGroup>

</Project>`,
  },
  {
    path: 'app.manifest',
    folder: 'Root',
    name: 'app.manifest',
    language: 'xml',
    description: 'PerMonitorV2 DPI awareness with asInvoker default and graceful in-app UAC restart.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1">
  <assemblyIdentity version="0.3.0.0" name="CorePulse.app" />
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v2">
    <security>
      <requestedPrivileges xmlns="urn:schemas-microsoft-com:asm.v3">
        <!-- Default asInvoker: dashboard launches cleanly and offers one-click elevation for MSR/PawnIO -->
        <requestedExecutionLevel level="asInvoker" uiAccess="false" />
      </requestedPrivileges>
    </security>
  </trustInfo>

  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">
    <application>
      <!-- Windows 7 through Windows 11 -->
      <supportedOS Id="{35138b9a-5d96-4fbd-8e2d-a2440225f93a}" />
      <supportedOS Id="{4a2f28e3-53b9-4441-ba9c-d69d4a4a6e38}" />
      <supportedOS Id="{1f676c76-80e1-4239-95bb-83d0f6d0da78}" />
      <supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}" />
    </application>
  </compatibility>

  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
    </windowsSettings>
  </application>
</assembly>`,
  },
  {
    path: 'App.xaml',
    folder: 'Root',
    name: 'App.xaml',
    language: 'xml',
    description: 'WPF application entry with explicit shutdown mode for clean tray lifecycle.',
    content: `<Application x:Class="CorePulse.App"
             xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
             xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
             ShutdownMode="OnExplicitShutdown">
    <Application.Resources>
        <FontFamily x:Key="AppFont">Segoe UI</FontFamily>
    </Application.Resources>
</Application>`,
  },
  {
    path: 'App.xaml.cs',
    folder: 'Root',
    name: 'App.xaml.cs',
    language: 'csharp',
    description: 'Initializes services, handles unhandled exceptions, and guarantees driver disposal on exit.',
    content: `using System;
using System.Diagnostics;
using System.Security.Principal;
using System.Windows;
using CorePulse.Models;
using CorePulse.Services;
using CorePulse.Views;
using WpfApp = System.Windows.Application;
using WpfMessageBox = System.Windows.MessageBox;

namespace CorePulse
{
    public partial class App : WpfApp
    {
        private SettingsService _settingsService;
        private HardwareMonitorService _monitorService;
        private SystemInfoService _systemInfoService;
        private TrayIconService _trayService;
        private DashboardWindow _dashboard;
        private OverlayWindow _overlay;
        private AppSettings _settings;

        protected override void OnStartup(StartupEventArgs e)
        {
            base.OnStartup(e);

            DispatcherUnhandledException += OnUnhandledException;
            AppDomain.CurrentDomain.UnhandledException += (s, args) => Cleanup();

            _settingsService = new SettingsService();
            _settings = _settingsService.Load();

            _monitorService = new HardwareMonitorService();
            _systemInfoService = new SystemInfoService();

            _overlay = new OverlayWindow(_settings, OnSettingsChanged);
            _dashboard = new DashboardWindow(
                _settings,
                _monitorService,
                _systemInfoService,
                _overlay,
                OnSettingsChanged,
                RequestShutdown);

            _trayService = new TrayIconService(
                ShowDashboard,
                ToggleOverlay,
                UnlockOverlayClickThrough,
                ResetStats,
                RequestShutdown);

            _monitorService.SnapshotUpdated += OnSnapshotUpdated;
            _monitorService.Start(_settings.PollingIntervalMs);

            _dashboard.Show();
            if (_settings.OverlayVisible)
            {
                _overlay.Show();
            }
        }

        public static bool IsAdministrator()
        {
            try
            {
                using (WindowsIdentity identity = WindowsIdentity.GetCurrent())
                {
                    WindowsPrincipal principal = new WindowsPrincipal(identity);
                    return principal.IsInRole(WindowsBuiltInRole.Administrator);
                }
            }
            catch
            {
                return false;
            }
        }

        public static void RestartAsAdministrator()
        {
            try
            {
                ProcessStartInfo info = new ProcessStartInfo
                {
                    FileName = Process.GetCurrentProcess().MainModule.FileName,
                    UseShellExecute = true,
                    Verb = "runas"
                };
                Process.Start(info);
                WpfApp.Current.Shutdown();
            }
            catch
            {
                // User cancelled UAC prompt
            }
        }

        private void OnSnapshotUpdated(HardwareSnapshot snapshot)
        {
            _dashboard?.UpdateSnapshot(snapshot);
            _overlay?.UpdateSnapshot(snapshot);
            _trayService?.UpdateTooltip(snapshot, _settings);
        }

        private void OnSettingsChanged(AppSettings updated)
        {
            _settings = updated;
            _settingsService.Save(updated);
            _monitorService.UpdateInterval(updated.PollingIntervalMs);
            _overlay.ApplySettings(updated);
            _dashboard.ApplySettings(updated);
        }

        private void ShowDashboard()
        {
            if (!_dashboard.IsVisible)
            {
                _dashboard.Show();
            }
            if (_dashboard.WindowState == WindowState.Minimized)
            {
                _dashboard.WindowState = WindowState.Normal;
            }
            _dashboard.Activate();
        }

        private void ToggleOverlay()
        {
            _settings.OverlayVisible = !_settings.OverlayVisible;
            if (_settings.OverlayVisible)
            {
                _overlay.Show();
            }
            else
            {
                _overlay.Hide();
            }
            _settingsService.Save(_settings);
        }

        private void UnlockOverlayClickThrough()
        {
            _settings.OverlayClickThrough = false;
            _overlay.ApplySettings(_settings);
            _dashboard.ApplySettings(_settings);
            _settingsService.Save(_settings);
        }

        private void ResetStats()
        {
            _monitorService?.ResetStatistics();
        }

        private void RequestShutdown()
        {
            Cleanup();
            Shutdown();
        }

        private void Cleanup()
        {
            if (_settingsService != null && _settings != null)
            {
                _settingsService.Save(_settings);
            }
            _trayService?.Dispose();
            _monitorService?.Dispose();
            _trayService = null;
            _monitorService = null;
        }

        private void OnUnhandledException(object sender, System.Windows.Threading.DispatcherUnhandledExceptionEventArgs e)
        {
            WpfMessageBox.Show(
                "An unexpected error occurred:\\n" + e.Exception.Message,
                "CorePulse",
                MessageBoxButton.OK,
                MessageBoxImage.Warning);
            e.Handled = true;
        }

        protected override void OnExit(ExitEventArgs e)
        {
            Cleanup();
            base.OnExit(e);
        }
    }
}`,
  },
  {
    path: 'Models/AppSettings.cs',
    folder: 'Models',
    name: 'AppSettings.cs',
    language: 'csharp',
    description: 'DataContract settings model persisted to %AppData%\\CorePulse\\settings.json with zero external packages.',
    content: `using System.Runtime.Serialization;

namespace CorePulse.Models
{
    public enum TemperatureUnit
    {
        Celsius = 0,
        Fahrenheit = 1
    }

    public enum GpuDisplayMode
    {
        Auto = 0,
        DiscreteOnly = 1,
        ShowAll = 2,
        Hidden = 3
    }

    public enum OverlayLayoutMode
    {
        Stacked = 0,
        SingleLineBar = 1
    }

    [DataContract]
    public class AppSettings
    {
        [DataMember]
        public TemperatureUnit Unit { get; set; } = TemperatureUnit.Celsius;

        [DataMember]
        public int PollingIntervalMs { get; set; } = 1000;

        [DataMember]
        public GpuDisplayMode GpuMode { get; set; } = GpuDisplayMode.Auto;

        [DataMember]
        public OverlayLayoutMode OverlayLayout { get; set; } = OverlayLayoutMode.Stacked;

        [DataMember]
        public bool OverlayVisible { get; set; } = false;

        [DataMember]
        public bool OverlayAlwaysOnTop { get; set; } = true;

        [DataMember]
        public bool OverlayClickThrough { get; set; } = false;

        [DataMember]
        public double OverlayOpacity { get; set; } = 0.82;

        [DataMember]
        public bool OverlayAutoColor { get; set; } = true;

        [DataMember]
        public string OverlayTextColorHex { get; set; } = "#E2E8F0";

        [DataMember]
        public double OverlayLeft { get; set; } = 28;

        [DataMember]
        public double OverlayTop { get; set; } = 28;

        [DataMember]
        public bool ShowFpsInOverlay { get; set; } = true;

        [DataMember]
        public bool OverlayShowCpuTemp { get; set; } = true;

        [DataMember]
        public bool OverlayShowCpuUsage { get; set; } = true;

        [DataMember]
        public bool OverlayShowCpuClock { get; set; } = false;

        [DataMember]
        public bool OverlayShowCpuPower { get; set; } = false;

        [DataMember]
        public bool OverlayShowGpuTemp { get; set; } = true;

        [DataMember]
        public bool OverlayShowGpuUsage { get; set; } = true;

        [DataMember]
        public bool OverlayShowRam { get; set; } = true;

        [DataMember]
        public bool OverlayShowBattery { get; set; } = true;

        [DataMember]
        public bool MinimizeToTray { get; set; } = true;
    }
}`,
  },
  {
    path: 'Models/HardwareSnapshot.cs',
    folder: 'Models',
    name: 'HardwareSnapshot.cs',
    language: 'csharp',
    description: 'Immutable snapshot records with thread-safe Min/Max/Average stat tracking.',
    content: `using System;
using System.Collections.Generic;

namespace CorePulse.Models
{
    public sealed class StatTracker
    {
        public double Min { get; private set; }
        public double Max { get; private set; }
        public double Average { get; private set; }
        public int Count { get; private set; }

        public StatTracker(double initial)
        {
            Min = initial;
            Max = initial;
            Average = initial;
            Count = 1;
        }

        public void Record(double sample)
        {
            Count++;
            if (sample < Min) Min = sample;
            if (sample > Max) Max = sample;
            Average += (sample - Average) / Count;
        }

        public void Reset(double current)
        {
            Min = current;
            Max = current;
            Average = current;
            Count = 1;
        }
    }

    public sealed class CoreMetric
    {
        public string Label { get; set; }
        public double TemperatureC { get; set; }
        public double ClockMhz { get; set; }
        public double LoadPct { get; set; }
        public double MinTempC { get; set; }
        public double MaxTempC { get; set; }
        public double AvgTempC { get; set; }
    }

    public sealed class GpuMetric
    {
        public string Name { get; set; }
        public bool IsDiscrete { get; set; }
        public double? TemperatureC { get; set; }
        public double? LoadPct { get; set; }
        public double? ClockMhz { get; set; }
        public double? PowerW { get; set; }
        public double? VramUsedGb { get; set; }
        public double? VramTotalGb { get; set; }
    }

    public sealed class BatteryMetric
    {
        public bool IsPresent { get; set; }
        public int Percent { get; set; }
        public bool IsCharging { get; set; }
        public double? DischargeWatts { get; set; }
    }

    public sealed class HardwareSnapshot
    {
        public string CpuName { get; set; }
        public double? CpuPackageTempC { get; set; }
        public double? CpuClockGhz { get; set; }
        public double? CpuPowerW { get; set; }
        public double? TjMaxC { get; set; }
        public double? CpuLoadPct { get; set; }
        public bool HasPerCoreTemps { get; set; }
        public bool DriverRequiresElevation { get; set; }
        public bool MissingPawnIoDriver { get; set; }
        public string DiagnosticMessage { get; set; }
        public string SensorDebugReport { get; set; }
        public List<CoreMetric> Cores { get; set; } = new List<CoreMetric>();
        public List<GpuMetric> Gpus { get; set; } = new List<GpuMetric>();
        public double? MemoryUsedGb { get; set; }
        public double? MemoryTotalGb { get; set; }
        public double? MemoryLoadPct { get; set; }
        public BatteryMetric Battery { get; set; } = new BatteryMetric();
        public int? Fps { get; set; }
        public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    }
}`,
  },
  {
    path: 'Services/SettingsService.cs',
    folder: 'Services',
    name: 'SettingsService.cs',
    language: 'csharp',
    description: 'Lightweight JSON persistence using System.Runtime.Serialization.Json.',
    content: `using System;
using System.IO;
using System.Runtime.Serialization.Json;
using CorePulse.Models;

namespace CorePulse.Services
{
    public sealed class SettingsService
    {
        private readonly string _filePath;

        public SettingsService()
        {
            // Portable mode: save settings.json right next to CorePulse.exe
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            Directory.CreateDirectory(dir);
            _filePath = Path.Combine(dir, "settings.json");
        }

        public AppSettings Load()
        {
            try
            {
                if (!File.Exists(_filePath))
                {
                    return new AppSettings();
                }

                DataContractJsonSerializer serializer = new DataContractJsonSerializer(typeof(AppSettings));
                using (FileStream fs = File.OpenRead(_filePath))
                {
                    AppSettings loaded = serializer.ReadObject(fs) as AppSettings;
                    return loaded ?? new AppSettings();
                }
            }
            catch
            {
                return new AppSettings();
            }
        }

        public void Save(AppSettings settings)
        {
            try
            {
                DataContractJsonSerializer serializer = new DataContractJsonSerializer(typeof(AppSettings));
                using (FileStream fs = File.Create(_filePath))
                {
                    serializer.WriteObject(fs, settings);
                }
            }
            catch
            {
                // Non-fatal persistence warning
            }
        }
    }
}`,
  },
  {
    path: 'Services/HardwareMonitorService.cs',
    folder: 'Services',
    name: 'HardwareMonitorService.cs',
    language: 'csharp',
    description: 'Wraps LibreHardwareMonitorLib 0.9.6 (PawnIO backend), UpdateVisitor, TjMax fallback, multi-GPU heuristics, and Win32 battery status.',
    content: `using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Threading;
using CorePulse.Models;
using LibreHardwareMonitor.Hardware;

namespace CorePulse.Services
{
    public sealed class UpdateVisitor : IVisitor
    {
        public void VisitComputer(IComputer computer) { computer.Traverse(this); }

        public void VisitHardware(IHardware hardware)
        {
            hardware.Update();
            foreach (IHardware sub in hardware.SubHardware)
            {
                sub.Accept(this);
            }
        }

        public void VisitSensor(ISensor sensor) { }
        public void VisitParameter(IParameter parameter) { }
    }

    public sealed class HardwareMonitorService : IDisposable
    {
        [StructLayout(LayoutKind.Sequential)]
        private struct SYSTEM_POWER_STATUS
        {
            public byte ACLineStatus;
            public byte BatteryFlag;
            public byte BatteryLifePercent;
            public byte SystemStatusFlag;
            public uint BatteryLifeTime;
            public uint BatteryFullLifeTime;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
        private struct MEMORYSTATUSEX
        {
            public uint dwLength;
            public uint dwMemoryLoad;
            public ulong ullTotalPhys;
            public ulong ullAvailPhys;
            public ulong ullTotalPageFile;
            public ulong ullAvailPageFile;
            public ulong ullTotalVirtual;
            public ulong ullAvailVirtual;
            public ulong ullAvailExtendedVirtual;
        }

        [DllImport("kernel32.dll")]
        private static extern bool GetSystemPowerStatus(out SYSTEM_POWER_STATUS lpSystemPowerStatus);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern bool GlobalMemoryStatusEx(ref MEMORYSTATUSEX lpBuffer);

        private readonly Computer _computer;
        private readonly UpdateVisitor _visitor = new UpdateVisitor();
        private readonly RtssReaderService _rtss = new RtssReaderService();
        private readonly NativeNvmlService _nvml = new NativeNvmlService();
        private readonly NativeGpuFallbackService _gpuFallback = new NativeGpuFallbackService();
        private readonly Dictionary<string, StatTracker> _coreTrackers = new Dictionary<string, StatTracker>();
        private DispatcherTimer _timer;
        private string _openError;
        private bool _isPolling;
        private bool _disposed;

        public event Action<HardwareSnapshot> SnapshotUpdated;

        public HardwareMonitorService()
        {
            _computer = new Computer
            {
                IsCpuEnabled = true,
                IsGpuEnabled = true,
                IsMemoryEnabled = true,
                IsBatteryEnabled = true,
                IsMotherboardEnabled = false,
                IsControllerEnabled = false,
                IsNetworkEnabled = false,
                IsStorageEnabled = false
            };

            try
            {
                _computer.Open();
            }
            catch (Exception ex)
            {
                _openError = ex.Message;
            }
        }

        public void Start(int intervalMs)
        {
            _timer = new DispatcherTimer
            {
                Interval = TimeSpan.FromMilliseconds(Math.Max(250, intervalMs))
            };
            _timer.Tick += async (s, e) => await PollOnceAsync();
            _timer.Start();
            var _ = PollOnceAsync();
        }

        public void UpdateInterval(int intervalMs)
        {
            if (_timer != null)
            {
                _timer.Interval = TimeSpan.FromMilliseconds(Math.Max(250, intervalMs));
            }
        }

        public void ResetStatistics()
        {
            lock (_coreTrackers)
            {
                _coreTrackers.Clear();
            }
        }

        private async Task PollOnceAsync()
        {
            if (_isPolling || _disposed) return;
            _isPolling = true;
            try
            {
                HardwareSnapshot snap = await Task.Run(() => CaptureSnapshot());
                SnapshotUpdated?.Invoke(snap);
            }
            finally
            {
                _isPolling = false;
            }
        }

        private HardwareSnapshot CaptureSnapshot()
        {
            HardwareSnapshot snapshot = new HardwareSnapshot();
            bool isAdmin = App.IsAdministrator();
            StringBuilder debug = new StringBuilder();
            debug.AppendLine($"CorePulse Sensor Log · {DateTime.Now:yyyy-MM-dd HH:mm:ss}");
            debug.AppendLine($"Admin: {isAdmin} · OS: {Environment.OSVersion}");
            if (!string.IsNullOrEmpty(_openError))
            {
                debug.AppendLine($"Computer.Open() error: {_openError}");
            }

            try
            {
                _computer.Accept(_visitor);
            }
            catch (Exception ex)
            {
                debug.AppendLine($"Update error: {ex.Message}");
                snapshot.DiagnosticMessage = "Sensor access restricted: " + ex.Message;
            }

            foreach (IHardware hw in _computer.Hardware)
            {
                debug.AppendLine($"[{hw.HardwareType}] {hw.Name} ({hw.Sensors.Length} sensors)");
                foreach (ISensor s in hw.Sensors)
                {
                    string valText = s.Value.HasValue ? s.Value.Value.ToString("0.##") : "null";
                    debug.AppendLine($"   - {s.SensorType}: {s.Name} = {valText}");
                }

                if (hw.HardwareType == HardwareType.Cpu)
                {
                    ParseCpu(hw, snapshot);
                }
                else if (hw.HardwareType == HardwareType.GpuNvidia ||
                         hw.HardwareType == HardwareType.GpuAmd ||
                         hw.HardwareType == HardwareType.GpuIntel)
                {
                    ParseGpu(hw, snapshot);
                }
                else if (hw.HardwareType == HardwareType.Memory)
                {
                    ParseMemory(hw, snapshot);
                }
            }

            // Always enrich or fall back to native NVIDIA NVML (zero driver, zero Admin)
            _nvml.EnrichOrAddNvidiaGpus(snapshot.Gpus, debug);

            // Fall back to WMI + Windows GPU Engine PDH counters for AMD GPUs and Intel iGPUs
            _gpuFallback.EnrichOrAddOtherGpus(snapshot.Gpus, debug);

            // Always fall back to Win32 GlobalMemoryStatusEx if LibreHardwareMonitor returned no RAM data
            if (!snapshot.MemoryTotalGb.HasValue || !snapshot.MemoryLoadPct.HasValue)
            {
                FillMemoryFromWin32(snapshot);
            }

            snapshot.Battery = ReadBatteryStatus();
            snapshot.Fps = _rtss.TryReadForegroundFps();
            snapshot.SensorDebugReport = debug.ToString();

            // Accurate elevation / PawnIO driver diagnostics
            if (!snapshot.CpuPackageTempC.HasValue && snapshot.Cores.Count == 0)
            {
                if (!isAdmin)
                {
                    snapshot.DriverRequiresElevation = true;
                    snapshot.DiagnosticMessage = "Standard user mode: click Restart as Administrator to unlock CPU temperatures, clocks, and power.";
                }
                else
                {
                    snapshot.MissingPawnIoDriver = true;
                    snapshot.DiagnosticMessage = "Running as Administrator, but 0 CPU temperature sensors were returned. Click Install PawnIO (required for LibreHardwareMonitorLib 0.9.6 CPU temps/watts on Windows 11), or check Core Isolation / Memory Integrity, then restart CorePulse.";
                }
            }

            return snapshot;
        }

        private void ParseCpu(IHardware cpu, HardwareSnapshot snapshot)
        {
            snapshot.CpuName = cpu.Name;

            var tempSensors = cpu.Sensors
                .Where(s => s.SensorType == SensorType.Temperature && s.Value.HasValue)
                .ToList();

            var clockSensors = cpu.Sensors
                .Where(s => s.SensorType == SensorType.Clock && s.Value.HasValue && s.Value.Value > 0 &&
                            s.Name.IndexOf("Bus", StringComparison.OrdinalIgnoreCase) < 0)
                .ToList();

            var loadSensors = cpu.Sensors
                .Where(s => s.SensorType == SensorType.Load && s.Value.HasValue)
                .ToList();

            // TjMax extraction from sensor parameters or Distance-to-TjMax fallback
            ISensor distanceSensor = tempSensors.FirstOrDefault(s =>
                s.Name.IndexOf("Distance", StringComparison.OrdinalIgnoreCase) >= 0);

            ISensor pkgTemp = tempSensors.FirstOrDefault(s =>
                s.Name.IndexOf("Package", StringComparison.OrdinalIgnoreCase) >= 0 ||
                s.Name.IndexOf("Tctl", StringComparison.OrdinalIgnoreCase) >= 0 ||
                s.Name.IndexOf("Tdie", StringComparison.OrdinalIgnoreCase) >= 0 ||
                s.Name.IndexOf("Core Max", StringComparison.OrdinalIgnoreCase) >= 0 ||
                s.Name.IndexOf("Core Average", StringComparison.OrdinalIgnoreCase) >= 0);

            if (pkgTemp != null)
            {
                snapshot.CpuPackageTempC = pkgTemp.Value;
                foreach (IParameter p in pkgTemp.Parameters)
                {
                    if (p.Name.IndexOf("TjMax", StringComparison.OrdinalIgnoreCase) >= 0 && p.Value >= 50)
                    {
                        snapshot.TjMaxC = p.Value;
                        break;
                    }
                }
            }

            if (!snapshot.TjMaxC.HasValue && pkgTemp != null && distanceSensor != null)
            {
                double derived = pkgTemp.Value.Value + distanceSensor.Value.Value;
                if (derived >= 50 && derived <= 125)
                {
                    snapshot.TjMaxC = Math.Round(derived);
                }
            }

            // Exclude distance/average/max rows when building individual core cards
            var coreTemps = tempSensors
                .Where(s =>
                    s.Name.IndexOf("Distance", StringComparison.OrdinalIgnoreCase) < 0 &&
                    s.Name.IndexOf("Package", StringComparison.OrdinalIgnoreCase) < 0 &&
                    s.Name.IndexOf("Max", StringComparison.OrdinalIgnoreCase) < 0 &&
                    s.Name.IndexOf("Average", StringComparison.OrdinalIgnoreCase) < 0 &&
                    (s.Name.IndexOf("Core #", StringComparison.OrdinalIgnoreCase) >= 0 ||
                     s.Name.IndexOf("P-Core", StringComparison.OrdinalIgnoreCase) >= 0 ||
                     s.Name.IndexOf("E-Core", StringComparison.OrdinalIgnoreCase) >= 0 ||
                     s.Name.IndexOf("CCD", StringComparison.OrdinalIgnoreCase) >= 0))
                .ToList();

            snapshot.HasPerCoreTemps = coreTemps.Count > 0;

            if (coreTemps.Count > 0)
            {
                for (int i = 0; i < coreTemps.Count; i++)
                {
                    double t = coreTemps[i].Value.Value;
                    StatTracker tracker = RecordCoreStat(coreTemps[i].Name, t);
                    double clockMhz = i < clockSensors.Count ? clockSensors[i].Value.Value : 0;

                    snapshot.Cores.Add(new CoreMetric
                    {
                        Label = coreTemps[i].Name.ToUpperInvariant(),
                        TemperatureC = t,
                        ClockMhz = clockMhz,
                        MinTempC = tracker.Min,
                        MaxTempC = tracker.Max,
                        AvgTempC = tracker.Average
                    });
                }

                if (!snapshot.CpuPackageTempC.HasValue)
                {
                    snapshot.CpuPackageTempC = coreTemps.Max(c => c.Value.Value);
                }
            }
            else if (snapshot.CpuPackageTempC.HasValue)
            {
                double t = snapshot.CpuPackageTempC.Value;
                StatTracker tracker = RecordCoreStat("CPU PACKAGE", t);
                snapshot.Cores.Add(new CoreMetric
                {
                    Label = "CPU PACKAGE",
                    TemperatureC = t,
                    MinTempC = tracker.Min,
                    MaxTempC = tracker.Max,
                    AvgTempC = tracker.Average
                });
            }
            else
            {
                ISensor anyTemp = tempSensors.FirstOrDefault(s =>
                    s.Name.IndexOf("Distance", StringComparison.OrdinalIgnoreCase) < 0);
                if (anyTemp != null)
                {
                    double t = anyTemp.Value.Value;
                    snapshot.CpuPackageTempC = t;
                    StatTracker tracker = RecordCoreStat(anyTemp.Name, t);
                    snapshot.Cores.Add(new CoreMetric
                    {
                        Label = anyTemp.Name.ToUpperInvariant(),
                        TemperatureC = t,
                        MinTempC = tracker.Min,
                        MaxTempC = tracker.Max,
                        AvgTempC = tracker.Average
                    });
                }
            }

            if (clockSensors.Count > 0)
            {
                snapshot.CpuClockGhz = clockSensors.Max(c => c.Value.Value) / 1000.0;
            }

            ISensor totalLoad = loadSensors.FirstOrDefault(s =>
                s.Name.IndexOf("Total", StringComparison.OrdinalIgnoreCase) >= 0) ?? loadSensors.FirstOrDefault();
            if (totalLoad != null)
            {
                snapshot.CpuLoadPct = totalLoad.Value;
            }

            ISensor pkgPower = cpu.Sensors.FirstOrDefault(s =>
                s.SensorType == SensorType.Power && s.Value.HasValue &&
                (s.Name.IndexOf("Package", StringComparison.OrdinalIgnoreCase) >= 0 ||
                 s.Name.IndexOf("PPT", StringComparison.OrdinalIgnoreCase) >= 0 ||
                 s.Name.IndexOf("Total", StringComparison.OrdinalIgnoreCase) >= 0))
                ?? cpu.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Power && s.Value.HasValue);

            if (pkgPower != null)
            {
                snapshot.CpuPowerW = pkgPower.Value;
            }
        }

        private StatTracker RecordCoreStat(string key, double value)
        {
            lock (_coreTrackers)
            {
                StatTracker existing;
                if (!_coreTrackers.TryGetValue(key, out existing))
                {
                    existing = new StatTracker(value);
                    _coreTrackers[key] = existing;
                }
                else
                {
                    existing.Record(value);
                }
                return existing;
            }
        }

        private void ParseGpu(IHardware gpu, HardwareSnapshot snapshot)
        {
            bool isDiscrete = gpu.HardwareType == HardwareType.GpuNvidia ||
                              (gpu.Name.IndexOf("UHD", StringComparison.OrdinalIgnoreCase) < 0 &&
                               gpu.Name.IndexOf("Iris", StringComparison.OrdinalIgnoreCase) < 0 &&
                               gpu.Name.IndexOf("Radeon Graphics", StringComparison.OrdinalIgnoreCase) < 0);

            var temp = gpu.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Temperature && s.Value.HasValue);
            var load = gpu.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Load && s.Value.HasValue && s.Name.Contains("Core"))
                       ?? gpu.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Load && s.Value.HasValue);
            var clock = gpu.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Clock && s.Value.HasValue && s.Name.Contains("Core"))
                        ?? gpu.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Clock && s.Value.HasValue);
            var power = gpu.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Power && s.Value.HasValue);

            snapshot.Gpus.Add(new GpuMetric
            {
                Name = gpu.Name,
                IsDiscrete = isDiscrete,
                TemperatureC = temp?.Value,
                LoadPct = load?.Value,
                ClockMhz = clock?.Value,
                PowerW = power?.Value
            });
        }

        private void ParseMemory(IHardware mem, HardwareSnapshot snapshot)
        {
            var used = mem.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Data && s.Name == "Memory Used");
            var avail = mem.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Data && s.Name == "Memory Available");
            var load = mem.Sensors.FirstOrDefault(s => s.SensorType == SensorType.Load && s.Name == "Memory");

            if (used?.Value != null) snapshot.MemoryUsedGb = used.Value;
            if (used?.Value != null && avail?.Value != null)
            {
                snapshot.MemoryTotalGb = used.Value.Value + avail.Value.Value;
            }
            if (load?.Value != null) snapshot.MemoryLoadPct = load.Value;
        }

        private void FillMemoryFromWin32(HardwareSnapshot snapshot)
        {
            try
            {
                MEMORYSTATUSEX mem = new MEMORYSTATUSEX();
                mem.dwLength = (uint)Marshal.SizeOf(typeof(MEMORYSTATUSEX));
                if (GlobalMemoryStatusEx(ref mem))
                {
                    double totalGb = mem.ullTotalPhys / (1024.0 * 1024.0 * 1024.0);
                    double availGb = mem.ullAvailPhys / (1024.0 * 1024.0 * 1024.0);
                    snapshot.MemoryTotalGb = totalGb;
                    snapshot.MemoryUsedGb = Math.Max(0, totalGb - availGb);
                    snapshot.MemoryLoadPct = mem.dwMemoryLoad;
                }
            }
            catch
            {
                // Ignore P/Invoke failure
            }
        }

        private BatteryMetric ReadBatteryStatus()
        {
            SYSTEM_POWER_STATUS status;
            if (!GetSystemPowerStatus(out status) || (status.BatteryFlag & 128) != 0)
            {
                return new BatteryMetric { IsPresent = false };
            }

            return new BatteryMetric
            {
                IsPresent = status.BatteryLifePercent <= 100,
                Percent = status.BatteryLifePercent <= 100 ? status.BatteryLifePercent : 0,
                IsCharging = (status.BatteryFlag & 8) != 0 || status.ACLineStatus == 1
            };
        }

        public void Dispose()
        {
            if (_disposed) return;
            _disposed = true;
            _timer?.Stop();
            _nvml.Dispose();
            _gpuFallback.Dispose();
            try
            {
                _computer.Close();
            }
            catch
            {
                // Ignore shutdown race
            }
        }
    }
}`,
  },
  {
    path: 'Services/NativeNvmlService.cs',
    folder: 'Services',
    name: 'NativeNvmlService.cs',
    language: 'csharp',
    description: 'Zero-driver, zero-Admin NVIDIA GPU reader (Temp, Watts, Load %, VRAM, Clock) calling the built-in nvml.dll shipped by NVIDIA drivers.',
    content: `using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using CorePulse.Models;

namespace CorePulse.Services
{
    public sealed class NativeNvmlService : IDisposable
    {
        [StructLayout(LayoutKind.Sequential)]
        private struct NvmlUtilization
        {
            public uint Gpu;
            public uint Memory;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct NvmlMemory
        {
            public ulong Total;
            public ulong Free;
            public ulong Used;
        }

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlInit_v2")]
        private static extern int NvmlInit();

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlShutdown")]
        private static extern int NvmlShutdown();

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetCount_v2")]
        private static extern int NvmlGetDeviceCount(out uint count);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetHandleByIndex_v2")]
        private static extern int NvmlGetHandle(uint index, out IntPtr device);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetName")]
        private static extern int NvmlGetName(IntPtr device, StringBuilder name, uint length);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetTemperature")]
        private static extern int NvmlGetTemperature(IntPtr device, int sensorType, out uint tempC);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetPowerUsage")]
        private static extern int NvmlGetPowerUsage(IntPtr device, out uint powerMw);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetUtilizationRates")]
        private static extern int NvmlGetUtilization(IntPtr device, out NvmlUtilization util);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetMemoryInfo")]
        private static extern int NvmlGetMemoryInfo(IntPtr device, out NvmlMemory mem);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl, EntryPoint = "nvmlDeviceGetClockInfo")]
        private static extern int NvmlGetClockInfo(IntPtr device, int clockType, out uint clockMhz);

        private bool _available;
        private bool _triedInit;

        private bool EnsureInitialized()
        {
            if (_triedInit) return _available;
            _triedInit = true;
            try
            {
                _available = NvmlInit() == 0;
            }
            catch
            {
                _available = false; // No NVIDIA driver / nvml.dll installed
            }
            return _available;
        }

        public void EnrichOrAddNvidiaGpus(List<GpuMetric> gpus, StringBuilder debug)
        {
            if (!EnsureInitialized()) return;

            try
            {
                uint count;
                if (NvmlGetDeviceCount(out count) != 0 || count == 0) return;

                for (uint i = 0; i < count; i++)
                {
                    IntPtr handle;
                    if (NvmlGetHandle(i, out handle) != 0) continue;

                    StringBuilder nameBuf = new StringBuilder(96);
                    string name = NvmlGetName(handle, nameBuf, 96) == 0 ? nameBuf.ToString() : "NVIDIA GPU";

                    uint tempC;
                    double? tempVal = NvmlGetTemperature(handle, 0, out tempC) == 0 ? (double?)tempC : null;

                    uint powerMw;
                    double? powerW = NvmlGetPowerUsage(handle, out powerMw) == 0 ? (double?)(powerMw / 1000.0) : null;

                    NvmlUtilization util;
                    double? loadPct = NvmlGetUtilization(handle, out util) == 0 ? (double?)util.Gpu : null;

                    uint clockMhz;
                    double? clockVal = NvmlGetClockInfo(handle, 0, out clockMhz) == 0 ? (double?)clockMhz : null;

                    NvmlMemory mem;
                    double? vramUsed = null;
                    double? vramTotal = null;
                    if (NvmlGetMemoryInfo(handle, out mem) == 0)
                    {
                        vramUsed = mem.Used / (1024.0 * 1024.0 * 1024.0);
                        vramTotal = mem.Total / (1024.0 * 1024.0 * 1024.0);
                    }

                    debug?.AppendLine($"[NVML] {name}: Temp={tempVal}, PowerW={powerW}, Load={loadPct}%, Clock={clockVal}MHz");

                    GpuMetric existing = gpus.FirstOrDefault(g =>
                        !string.IsNullOrEmpty(g.Name) &&
                        g.Name.IndexOf("NVIDIA", StringComparison.OrdinalIgnoreCase) >= 0);

                    if (existing != null)
                    {
                        if (!existing.TemperatureC.HasValue) existing.TemperatureC = tempVal;
                        if (!existing.PowerW.HasValue) existing.PowerW = powerW;
                        if (!existing.LoadPct.HasValue) existing.LoadPct = loadPct;
                        if (!existing.ClockMhz.HasValue) existing.ClockMhz = clockVal;
                        if (!existing.VramUsedGb.HasValue) existing.VramUsedGb = vramUsed;
                        if (!existing.VramTotalGb.HasValue) existing.VramTotalGb = vramTotal;
                    }
                    else
                    {
                        gpus.Add(new GpuMetric
                        {
                            Name = name,
                            IsDiscrete = true,
                            TemperatureC = tempVal,
                            PowerW = powerW,
                            LoadPct = loadPct,
                            ClockMhz = clockVal,
                            VramUsedGb = vramUsed,
                            VramTotalGb = vramTotal
                        });
                    }
                }
            }
            catch
            {
                // Non-fatal NVML fallback failure
            }
        }

        public void Dispose()
        {
            if (!_available) return;
            _available = false;
            try
            {
                NvmlShutdown();
            }
            catch
            {
                // Ignore shutdown failure
            }
        }
    }
}`,
  },
  {
    path: 'Services/NativeGpuFallbackService.cs',
    folder: 'Services',
    name: 'NativeGpuFallbackService.cs',
    language: 'csharp',
    description: 'Zero-driver, zero-Admin WMI + Windows GPU Engine PDH fallback for AMD GPUs and Intel iGPUs (name, VRAM, live 3D usage %).',
    content: `using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Management;
using System.Text;
using CorePulse.Models;

namespace CorePulse.Services
{
    public sealed class NativeGpuFallbackService : IDisposable
    {
        private sealed class WmiGpuInfo
        {
            public string Name { get; set; }
            public string NormalizedName { get; set; }
            public bool IsDiscrete { get; set; }
            public double? VramTotalGb { get; set; }
        }

        private readonly object _sync = new object();
        private readonly List<WmiGpuInfo> _cachedAdapters = new List<WmiGpuInfo>();
        private readonly List<PerformanceCounter> _gpuEngineCounters = new List<PerformanceCounter>();
        private readonly Dictionary<string, List<PerformanceCounter>> _countersByLuid = new Dictionary<string, List<PerformanceCounter>>(StringComparer.OrdinalIgnoreCase);
        private bool _adaptersLoaded;
        private DateTime _lastCounterRefreshUtc = DateTime.MinValue;
        private bool _pdhUnavailable;
        private bool _disposed;

        public void EnrichOrAddOtherGpus(List<GpuMetric> gpus, StringBuilder debug)
        {
            if (_disposed || gpus == null) return;

            lock (_sync)
            {
                if (!_adaptersLoaded)
                {
                    LoadWmiAdapters(debug);
                    _adaptersLoaded = true;
                }

                if (_cachedAdapters.Count == 0) return;

                // Ensure every physical GPU reported by Windows exists in the snapshot list
                foreach (WmiGpuInfo adapter in _cachedAdapters)
                {
                    GpuMetric existing = gpus.FirstOrDefault(g =>
                        NamesMatch(NormalizeName(g.Name), adapter.NormalizedName));

                    if (existing != null)
                    {
                        if (!existing.VramTotalGb.HasValue && adapter.VramTotalGb.HasValue)
                        {
                            existing.VramTotalGb = adapter.VramTotalGb;
                        }
                    }
                    else
                    {
                        gpus.Add(new GpuMetric
                        {
                            Name = adapter.Name,
                            IsDiscrete = adapter.IsDiscrete,
                            VramTotalGb = adapter.VramTotalGb
                        });
                    }
                }

                // Only query Windows GPU Engine PDH counters if at least one GPU is still missing LoadPct
                List<GpuMetric> gpusMissingLoad = gpus.Where(g => !g.LoadPct.HasValue).ToList();
                if (gpusMissingLoad.Count == 0 || _pdhUnavailable) return;

                Dictionary<string, double> usageByLuid = ReadGpu3DUsageByLuid(debug);
                if (usageByLuid.Count == 0) return;

                if (gpusMissingLoad.Count == 1)
                {
                    // Single GPU missing Load%: use highest active 3D engine utilization (clamped 0-100)
                    double maxPct = usageByLuid.Values.Max();
                    gpusMissingLoad[0].LoadPct = ClampPct(maxPct);
                }
                else
                {
                    // Multiple GPUs missing Load%: assign sorted LUID utilization values best-effort
                    List<double> sortedUsage = usageByLuid.Values.OrderByDescending(v => v).ToList();
                    for (int i = 0; i < gpusMissingLoad.Count && i < sortedUsage.Count; i++)
                    {
                        gpusMissingLoad[i].LoadPct = ClampPct(sortedUsage[i]);
                    }
                }
            }
        }

        private void LoadWmiAdapters(StringBuilder debug)
        {
            try
            {
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(
                    "SELECT Name, AdapterRAM FROM Win32_VideoController"))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        string name = Convert.ToString(obj["Name"]);
                        if (string.IsNullOrWhiteSpace(name)) continue;

                        if (IsVirtualAdapter(name)) continue;

                        double? vramGb = null;
                        object ramObj = obj["AdapterRAM"];
                        if (ramObj != null)
                        {
                            ulong rawBytes;
                            if (ulong.TryParse(ramObj.ToString(), out rawBytes) &&
                                rawBytes > 0 && rawBytes < 4000000000UL)
                            {
                                // WMI AdapterRAM is uint32 and saturates near 4 GB on larger GPUs;
                                // skip saturated values so we never display an inaccurate 4.0 GB cap.
                                vramGb = rawBytes / (1024.0 * 1024.0 * 1024.0);
                            }
                        }

                        _cachedAdapters.Add(new WmiGpuInfo
                        {
                            Name = name.Trim(),
                            NormalizedName = NormalizeName(name),
                            IsDiscrete = GuessIsDiscrete(name),
                            VramTotalGb = vramGb
                        });
                    }
                }

                if (debug != null && _cachedAdapters.Count > 0)
                {
                    debug.AppendLine("WMI VideoControllers: " + string.Join(", ", _cachedAdapters.Select(a => a.Name)));
                }
            }
            catch (Exception ex)
            {
                if (debug != null)
                {
                    debug.AppendLine("WMI VideoController fallback error: " + ex.Message);
                }
            }
        }

        private Dictionary<string, double> ReadGpu3DUsageByLuid(StringBuilder debug)
        {
            Dictionary<string, double> totals = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);

            try
            {
                // Refresh dynamic GPU Engine process instances at most every 5 seconds
                if ((DateTime.UtcNow - _lastCounterRefreshUtc).TotalSeconds >= 5.0 || _gpuEngineCounters.Count == 0)
                {
                    RebuildCounters(debug);
                    _lastCounterRefreshUtc = DateTime.UtcNow;
                }

                foreach (var kv in _countersByLuid)
                {
                    double sum = 0;
                    List<PerformanceCounter> counters = kv.Value;
                    for (int i = counters.Count - 1; i >= 0; i--)
                    {
                        try
                        {
                            sum += counters[i].NextValue();
                        }
                        catch
                        {
                            // Instance disappeared (app closed) — prune cleanly
                            DisposeCounter(counters[i]);
                            _gpuEngineCounters.Remove(counters[i]);
                            counters.RemoveAt(i);
                        }
                    }
                    totals[kv.Key] = ClampPct(sum);
                }
            }
            catch (Exception ex)
            {
                _pdhUnavailable = true;
                if (debug != null)
                {
                    debug.AppendLine("GPU Engine PDH counters unavailable: " + ex.Message);
                }
            }

            return totals;
        }

        private void RebuildCounters(StringBuilder debug)
        {
            ClearCounters();

            if (!PerformanceCounterCategory.Exists("GPU Engine"))
            {
                _pdhUnavailable = true;
                if (debug != null)
                {
                    debug.AppendLine("GPU Engine PDH category not present on this Windows version.");
                }
                return;
            }

            PerformanceCounterCategory category = new PerformanceCounterCategory("GPU Engine");
            string[] instances = category.GetInstanceNames();

            foreach (string instance in instances)
            {
                if (instance.IndexOf("engtype_3D", StringComparison.OrdinalIgnoreCase) < 0)
                {
                    continue;
                }

                string luidKey = ExtractLuidKey(instance);
                try
                {
                    PerformanceCounter counter = new PerformanceCounter("GPU Engine", "Utilization Percentage", instance, true);
                    // Prime counter so subsequent samples return real delta utilization
                    counter.NextValue();
                    _gpuEngineCounters.Add(counter);

                    List<PerformanceCounter> bucket;
                    if (!_countersByLuid.TryGetValue(luidKey, out bucket))
                    {
                        bucket = new List<PerformanceCounter>();
                        _countersByLuid[luidKey] = bucket;
                    }
                    bucket.Add(counter);
                }
                catch
                {
                    // Skip short-lived instances that exit mid-enumeration
                }
            }
        }

        private static string ExtractLuidKey(string instanceName)
        {
            int idx = instanceName.IndexOf("luid_", StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return "default";
            int endIdx = instanceName.IndexOf("_phys_", idx, StringComparison.OrdinalIgnoreCase);
            return endIdx > idx ? instanceName.Substring(idx, endIdx - idx) : instanceName.Substring(idx);
        }

        private static bool IsVirtualAdapter(string name)
        {
            string lower = name.ToLowerInvariant();
            return lower.Contains("microsoft basic") ||
                   lower.Contains("remote display") ||
                   lower.Contains("rdp") ||
                   lower.Contains("citrix") ||
                   lower.Contains("parsec virtual") ||
                   lower.Contains("virtual display");
        }

        private static bool GuessIsDiscrete(string name)
        {
            string lower = name.ToLowerInvariant();
            if (lower.Contains("uhd") || lower.Contains("iris") || lower.Contains("hd graphics"))
            {
                return false;
            }
            if (lower.Contains("radeon graphics") && !lower.Contains("rx ") && !lower.Contains("pro "))
            {
                return false;
            }
            return lower.Contains("nvidia") || lower.Contains("geforce") || lower.Contains("rtx") ||
                   lower.Contains("gtx") || lower.Contains("rx ") || lower.Contains("arc ") ||
                   lower.Contains("quadro") || lower.Contains("radeon pro");
        }

        private static string NormalizeName(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return string.Empty;
            return name
                .Replace("(R)", string.Empty)
                .Replace("(TM)", string.Empty)
                .Replace("(r)", string.Empty)
                .Replace("(tm)", string.Empty)
                .Trim()
                .ToLowerInvariant();
        }

        private static bool NamesMatch(string a, string b)
        {
            if (string.IsNullOrEmpty(a) || string.IsNullOrEmpty(b)) return false;
            return string.Equals(a, b, StringComparison.OrdinalIgnoreCase) ||
                   a.Contains(b) || b.Contains(a);
        }

        private static double ClampPct(double value)
        {
            if (double.IsNaN(value) || double.IsInfinity(value) || value < 0) return 0;
            return value > 100 ? 100 : value;
        }

        private void ClearCounters()
        {
            for (int i = 0; i < _gpuEngineCounters.Count; i++)
            {
                DisposeCounter(_gpuEngineCounters[i]);
            }
            _gpuEngineCounters.Clear();
            _countersByLuid.Clear();
        }

        private static void DisposeCounter(PerformanceCounter counter)
        {
            try
            {
                counter.Dispose();
            }
            catch
            {
                // Ignore counter disposal race
            }
        }

        public void Dispose()
        {
            lock (_sync)
            {
                if (_disposed) return;
                _disposed = true;
                ClearCounters();
            }
        }
    }
}`,
  },
  {
    path: 'Services/RtssReaderService.cs',
    folder: 'Services',
    name: 'RtssReaderService.cs',
    language: 'csharp',
    description: 'Non-invasive read-only memory-mapped reader for RTSSSharedMemoryV2 (anti-cheat safe, zero DLL injection).',
    content: `using System;
using System.IO.MemoryMappedFiles;

namespace CorePulse.Services
{
    public sealed class RtssReaderService
    {
        private const string SharedMemoryName = "RTSSSharedMemoryV2";
        private const uint Signature = 0x52545353; // "RTSS"

        public int? TryReadForegroundFps()
        {
            try
            {
                using (MemoryMappedFile mmf = MemoryMappedFile.OpenExisting(
                    SharedMemoryName,
                    MemoryMappedFileRights.Read))
                using (MemoryMappedViewAccessor accessor = mmf.CreateViewAccessor(
                    0,
                    0,
                    MemoryMappedFileAccess.Read))
                {
                    uint sig = accessor.ReadUInt32(0);
                    if (sig != Signature) return null;

                    uint version = accessor.ReadUInt32(4);
                    if (version < 0x00020000) return null;

                    uint appEntrySize = accessor.ReadUInt32(8);
                    uint appArrOffset = accessor.ReadUInt32(12);
                    uint appArrSize = accessor.ReadUInt32(16);

                    for (uint i = 0; i < appArrSize; i++)
                    {
                        long entryOffset = appArrOffset + (i * appEntrySize);
                        uint pid = accessor.ReadUInt32(entryOffset);
                        if (pid == 0) continue;

                        uint statFrameTime = accessor.ReadUInt32(entryOffset + 276);
                        if (statFrameTime > 0)
                        {
                            double fps = 1000000.0 / statFrameTime;
                            if (fps >= 1 && fps <= 999)
                            {
                                return (int)Math.Round(fps);
                            }
                        }
                    }
                }
            }
            catch
            {
                // RTSS not running or shared memory unavailable
            }

            return null;
        }
    }
}`,
  },
  {
    path: 'Services/SystemInfoService.cs',
    folder: 'Services',
    name: 'SystemInfoService.cs',
    language: 'csharp',
    description: 'Background WMI and Registry system specification reader.',
    content: `using System;
using System.Collections.Generic;
using System.Management;
using System.Threading.Tasks;

namespace CorePulse.Services
{
    public sealed class SystemInfoService
    {
        public Task<Dictionary<string, string>> CollectAsync()
        {
            return Task.Run(() =>
            {
                var info = new Dictionary<string, string>();
                info["Operating System"] = QueryFirst("SELECT Caption, BuildNumber FROM Win32_OperatingSystem",
                    obj => $"{obj["Caption"]} (Build {obj["BuildNumber"]})");
                info["Processor"] = QueryFirst("SELECT Name, NumberOfCores, NumberOfLogicalProcessors FROM Win32_Processor",
                    obj => $"{obj["Name"]} · {obj["NumberOfCores"]}C/{obj["NumberOfLogicalProcessors"]}T");
                info["Motherboard"] = QueryFirst("SELECT Manufacturer, Product FROM Win32_BaseBoard",
                    obj => $"{obj["Manufacturer"]} {obj["Product"]}");
                info["BIOS Version"] = QueryFirst("SELECT SMBIOSBIOSVersion FROM Win32_BIOS",
                    obj => Convert.ToString(obj["SMBIOSBIOSVersion"]));
                info["Sensor Backend"] = "LibreHardwareMonitorLib 0.9.6 (PawnIO x64)";
                info["Elevation"] = App.IsAdministrator() ? "Administrator" : "Standard User";
                return info;
            });
        }

        private string QueryFirst(string wql, Func<ManagementObject, string> formatter)
        {
            try
            {
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(wql))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        return formatter(obj).Trim();
                    }
                }
            }
            catch
            {
                // WMI unavailable
            }
            return "Unavailable";
        }
    }
}`,
  },
  {
    path: 'Services/TrayIconService.cs',
    folder: 'Services',
    name: 'TrayIconService.cs',
    language: 'csharp',
    description: 'WinForms NotifyIcon integration using the embedded CorePulse.ico icon and click-through unlock safety.',
    content: `using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Resources;
using CorePulse.Helpers;
using CorePulse.Models;
using WinForms = System.Windows.Forms;
using WpfApp = System.Windows.Application;

namespace CorePulse.Services
{
    public sealed class TrayIconService : IDisposable
    {
        private readonly WinForms.NotifyIcon _notifyIcon;
        private readonly Icon _customIcon;

        public TrayIconService(
            Action onOpenDashboard,
            Action onToggleOverlay,
            Action onUnlockOverlay,
            Action onResetStats,
            Action onExit)
        {
            WinForms.ContextMenuStrip menu = new WinForms.ContextMenuStrip();
            menu.Items.Add("Open Dashboard", null, (s, e) => onOpenDashboard?.Invoke());
            menu.Items.Add("Toggle Overlay", null, (s, e) => onToggleOverlay?.Invoke());
            menu.Items.Add("Unlock Click-Through", null, (s, e) => onUnlockOverlay?.Invoke());
            menu.Items.Add("Reset Min/Max/Avg", null, (s, e) => onResetStats?.Invoke());
            menu.Items.Add(new WinForms.ToolStripSeparator());
            menu.Items.Add("Exit CorePulse", null, (s, e) => onExit?.Invoke());

            _customIcon = LoadCorePulseIcon();
            _notifyIcon = new WinForms.NotifyIcon
            {
                Icon = _customIcon ?? SystemIcons.Application,
                Text = "CorePulse Hardware Monitor",
                ContextMenuStrip = menu,
                Visible = true
            };
            _notifyIcon.DoubleClick += (s, e) => onOpenDashboard?.Invoke();
        }

        private static Icon LoadCorePulseIcon()
        {
            try
            {
                Uri iconUri = new Uri("pack://application:,,,/Assets/CorePulse.ico", UriKind.Absolute);
                StreamResourceInfo resource = WpfApp.GetResourceStream(iconUri);
                if (resource != null)
                {
                    using (Stream stream = resource.Stream)
                    {
                        return new Icon(stream);
                    }
                }
            }
            catch
            {
                // Fall back to executable icon
            }

            try
            {
                string exePath = Assembly.GetExecutingAssembly().Location;
                if (!string.IsNullOrEmpty(exePath))
                {
                    return Icon.ExtractAssociatedIcon(exePath);
                }
            }
            catch
            {
                // Fall back to system default
            }

            return null;
        }

        public void UpdateTooltip(HardwareSnapshot snapshot, AppSettings settings)
        {
            if (snapshot?.CpuPackageTempC == null) return;
            string temp = ThermalColorHelper.FormatTemp(snapshot.CpuPackageTempC.Value, settings.Unit);
            string text = $"CorePulse · CPU {temp}";
            _notifyIcon.Text = text.Length > 63 ? text.Substring(0, 63) : text;
        }

        public void Dispose()
        {
            _notifyIcon.Visible = false;
            _notifyIcon.Dispose();
            _customIcon?.Dispose();
        }
    }
}`,
  },
  {
    path: 'Helpers/ThermalColorHelper.cs',
    folder: 'Helpers',
    name: 'ThermalColorHelper.cs',
    language: 'csharp',
    description: 'Unit conversion and dynamic thermal color mapping for dashboard cards and overlay.',
    content: `using System;
using System.Windows.Media;
using CorePulse.Models;

namespace CorePulse.Helpers
{
    public static class ThermalColorHelper
    {
        public static string FormatTemp(double tempC, TemperatureUnit unit)
        {
            if (unit == TemperatureUnit.Fahrenheit)
            {
                double f = (tempC * 9.0 / 5.0) + 32.0;
                return $"{Math.Round(f):0}°F";
            }
            return $"{Math.Round(tempC):0}°C";
        }

        public static SolidColorBrush GetDashboardBrush(double tempC, double tjMaxC)
        {
            double ratio = tjMaxC > 0 ? tempC / tjMaxC : tempC / 100.0;
            if (tempC >= tjMaxC - 10 || ratio >= 0.90)
                return CreateFrozen("#B91C1C"); // Crimson
            if (tempC >= 70 || ratio >= 0.72)
                return CreateFrozen("#B45309"); // Amber
            if (tempC >= 50 || ratio >= 0.52)
                return CreateFrozen("#0B3F7A"); // Cobalt Navy
            return CreateFrozen("#1F7A4C");     // Emerald
        }

        public static SolidColorBrush GetOverlayBrush(double tempC, double tjMaxC, bool autoColor, string customHex)
        {
            if (!autoColor)
            {
                try
                {
                    return CreateFrozen(customHex);
                }
                catch
                {
                    return Brushes.White;
                }
            }

            if (tempC >= tjMaxC - 10) return CreateFrozen("#F87171");
            if (tempC >= 70) return CreateFrozen("#FBBF24");
            if (tempC >= 50) return CreateFrozen("#60A5FA");
            return CreateFrozen("#34D399");
        }

        private static SolidColorBrush CreateFrozen(string hex)
        {
            Color color = (Color)ColorConverter.ConvertFromString(hex);
            SolidColorBrush brush = new SolidColorBrush(color);
            brush.Freeze();
            return brush;
        }
    }
}`,
  },
];
