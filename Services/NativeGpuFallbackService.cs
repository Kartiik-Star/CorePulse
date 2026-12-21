using System;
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
}