using System.Runtime.Serialization;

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
}