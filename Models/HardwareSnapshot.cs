using System;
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
}