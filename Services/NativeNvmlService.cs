using System;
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
}