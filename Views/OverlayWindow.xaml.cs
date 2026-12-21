using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using CorePulse.Helpers;
using CorePulse.Models;

namespace CorePulse.Views
{
    public partial class OverlayWindow : Window
    {
        private const int GWL_EXSTYLE = -20;
        private const int WS_EX_TRANSPARENT = 0x00000020;

        [DllImport("user32.dll")]
        private static extern int GetWindowLong(IntPtr hwnd, int index);

        [DllImport("user32.dll")]
        private static extern int SetWindowLong(IntPtr hwnd, int index, int newStyle);

        private AppSettings _settings;
        private readonly Action<AppSettings> _onSettingsChanged;

        public OverlayWindow(AppSettings settings, Action<AppSettings> onSettingsChanged)
        {
            InitializeComponent();
            _settings = settings;
            _onSettingsChanged = onSettingsChanged;
            Left = settings.OverlayLeft;
            Top = settings.OverlayTop;
            SourceInitialized += (s, e) => ApplyClickThrough(settings.OverlayClickThrough);
            ApplySettings(settings);
        }

        public void ApplySettings(AppSettings settings)
        {
            _settings = settings;
            Topmost = settings.OverlayAlwaysOnTop;
            MetricsPanel.Orientation = settings.OverlayLayout == OverlayLayoutMode.SingleLineBar
                ? Orientation.Horizontal
                : Orientation.Vertical;

            byte alpha = (byte)(Math.Max(0.15, Math.Min(1.0, settings.OverlayOpacity)) * 255);
            OverlayRoot.Background = new SolidColorBrush(Color.FromArgb(alpha, 14, 29, 48));

            ApplyClickThrough(settings.OverlayClickThrough);
        }

        private void ApplyClickThrough(bool enabled)
        {
            IntPtr hwnd = new WindowInteropHelper(this).Handle;
            if (hwnd == IntPtr.Zero) return;

            int style = GetWindowLong(hwnd, GWL_EXSTYLE);
            if (enabled) SetWindowLong(hwnd, GWL_EXSTYLE, style | WS_EX_TRANSPARENT);
            else SetWindowLong(hwnd, GWL_EXSTYLE, style & ~WS_EX_TRANSPARENT);
        }

        public void UpdateSnapshot(HardwareSnapshot snap)
        {
            if (snap == null) return;

            string sep = _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar ? "  |  " : "";
            double tjMax = snap.TjMaxC ?? 100.0;
            double cpuTemp = snap.CpuPackageTempC ?? 0;

            var cpuParts = new List<string>();
            if (_settings.OverlayShowCpuTemp && snap.CpuPackageTempC.HasValue)
                cpuParts.Add(ThermalColorHelper.FormatTemp(cpuTemp, _settings.Unit));
            if (_settings.OverlayShowCpuUsage && snap.CpuLoadPct.HasValue)
                cpuParts.Add($"{snap.CpuLoadPct.Value:0}%");
            if (_settings.OverlayShowCpuClock && snap.CpuClockGhz.HasValue)
                cpuParts.Add($"{snap.CpuClockGhz.Value:0.0}G");
            if (_settings.OverlayShowCpuPower && snap.CpuPowerW.HasValue)
                cpuParts.Add($"{snap.CpuPowerW.Value:0}W");

            if (cpuParts.Count > 0)
            {
                CpuLine.Visibility = Visibility.Visible;
                CpuLine.Text = "CPU " + string.Join(" ", cpuParts);
                CpuLine.Foreground = ThermalColorHelper.GetOverlayBrush(
                    cpuTemp, tjMax, _settings.OverlayAutoColor, _settings.OverlayTextColorHex);
            }
            else
            {
                CpuLine.Visibility = Visibility.Collapsed;
            }

            var gpu = snap.Gpus.Find(g => g.IsDiscrete) ?? (snap.Gpus.Count > 0 ? snap.Gpus[0] : null);
            var gpuParts = new List<string>();
            if (gpu != null)
            {
                if (_settings.OverlayShowGpuTemp && gpu.TemperatureC.HasValue)
                    gpuParts.Add(ThermalColorHelper.FormatTemp(gpu.TemperatureC.Value, _settings.Unit));
                if (_settings.OverlayShowGpuUsage && gpu.LoadPct.HasValue)
                    gpuParts.Add($"{gpu.LoadPct.Value:0}%");
            }

            if (gpu != null && gpuParts.Count > 0)
            {
                GpuLine.Visibility = Visibility.Visible;
                GpuLine.Text = $"{sep}{(gpu.IsDiscrete ? "GPU" : "iGPU")} {string.Join(" ", gpuParts)}";
                GpuLine.Foreground = ThermalColorHelper.GetOverlayBrush(
                    gpu.TemperatureC ?? 0, 95, _settings.OverlayAutoColor, _settings.OverlayTextColorHex);
            }
            else
            {
                GpuLine.Visibility = Visibility.Collapsed;
            }

            if (_settings.OverlayShowRam && snap.MemoryLoadPct.HasValue)
            {
                RamLine.Visibility = Visibility.Visible;
                RamLine.Text = $"{sep}RAM {snap.MemoryLoadPct.Value:0}%";
            }
            else
            {
                RamLine.Visibility = Visibility.Collapsed;
            }

            if (_settings.OverlayShowBattery && snap.Battery != null && snap.Battery.IsPresent)
            {
                BatLine.Visibility = Visibility.Visible;
                BatLine.Text = $"{sep}BAT {snap.Battery.Percent}%";
            }
            else
            {
                BatLine.Visibility = Visibility.Collapsed;
            }

            if (_settings.ShowFpsInOverlay && snap.Fps.HasValue)
            {
                FpsLine.Visibility = Visibility.Visible;
                FpsLine.Text = $"{sep}{snap.Fps.Value} FPS";
            }
            else
            {
                FpsLine.Visibility = Visibility.Collapsed;
            }
        }

        private void Overlay_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (_settings.OverlayClickThrough) return;
            DragMove();
            _settings.OverlayLeft = Left;
            _settings.OverlayTop = Top;
            _onSettingsChanged(_settings);
        }
    }
}