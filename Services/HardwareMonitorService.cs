using System;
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
}