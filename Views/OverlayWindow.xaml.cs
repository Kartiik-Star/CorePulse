using System;
using System.Collections.Generic;
using System.Linq;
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
        private HardwareSnapshot _lastSnapshot;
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
            if (_lastSnapshot != null)
            {
                UpdateSnapshot(_lastSnapshot);
            }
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
            _lastSnapshot = snap;

            bool isBar = _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar;
            MetricsPanel.Orientation = isBar ? Orientation.Horizontal : Orientation.Vertical;
            MetricsPanel.Children.Clear();

            double tjMax = snap.TjMaxC ?? 100.0;
            var items = new List<Tuple<string, string, Brush>>();

            var cpuParts = new List<string>();
            if (_settings.OverlayShowCpuTemp && snap.CpuPackageTempC.HasValue)
                cpuParts.Add(ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit));
            if (_settings.OverlayShowCpuUsage && snap.CpuLoadPct.HasValue)
                cpuParts.Add($"{snap.CpuLoadPct.Value:0}%");
            if (_settings.OverlayShowCpuClock && snap.CpuClockGhz.HasValue)
                cpuParts.Add($"{snap.CpuClockGhz.Value:0.0}G");
            if (_settings.OverlayShowCpuPower && snap.CpuPowerW.HasValue)
                cpuParts.Add($"{snap.CpuPowerW.Value:0}W");
            if (cpuParts.Count > 0)
            {
                items.Add(Tuple.Create("CPU", string.Join(" · ", cpuParts),
                    ThermalColorHelper.GetOverlayBrush(snap.CpuPackageTempC ?? 0, tjMax, _settings.OverlayAutoColor, _settings.OverlayTextColorHex)));
            }

            GpuMetric gpu = null;
            if (_settings.GpuMode != GpuDisplayMode.Hidden && snap.Gpus.Count > 0)
            {
                gpu = _settings.GpuMode == GpuDisplayMode.DiscreteOnly
                    ? snap.Gpus.FirstOrDefault(g => g.IsDiscrete)
                    : (snap.Gpus.FirstOrDefault(g => g.IsDiscrete) ?? snap.Gpus[0]);
            }

            var gpuParts = new List<string>();
            if (gpu != null)
            {
                if (_settings.OverlayShowGpuTemp && gpu.TemperatureC.HasValue)
                    gpuParts.Add(ThermalColorHelper.FormatTemp(gpu.TemperatureC.Value, _settings.Unit));
                if (_settings.OverlayShowGpuUsage && gpu.LoadPct.HasValue)
                    gpuParts.Add($"{gpu.LoadPct.Value:0}%");
                if (gpuParts.Count > 0)
                {
                    items.Add(Tuple.Create(gpu.IsDiscrete ? "GPU" : "iGPU", string.Join(" · ", gpuParts),
                        ThermalColorHelper.GetOverlayBrush(gpu.TemperatureC ?? 0, 95, _settings.OverlayAutoColor, _settings.OverlayTextColorHex)));
                }
            }

            if (_settings.OverlayShowRam && snap.MemoryLoadPct.HasValue)
            {
                items.Add(Tuple.Create("RAM", $"{snap.MemoryLoadPct.Value:0}%", Brushes.White));
            }
            if (_settings.OverlayShowBattery && snap.Battery != null && snap.Battery.IsPresent)
            {
                items.Add(Tuple.Create("BAT", $"{snap.Battery.Percent}%",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));
            }
            if (_settings.ShowFpsInOverlay && snap.Fps.HasValue)
            {
                items.Add(Tuple.Create("FPS", $"{snap.Fps.Value}",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));
            }

            if (items.Count == 0)
            {
                MetricsPanel.Children.Add(new TextBlock
                {
                    Text = "CorePulse — no metrics selected",
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = 11.5,
                    Foreground = Brushes.SlateGray
                });
                return;
            }

            for (int i = 0; i < items.Count; i++)
            {
                if (isBar && i > 0)
                {
                    MetricsPanel.Children.Add(new TextBlock
                    {
                        Text = "|",
                        FontFamily = new FontFamily("Consolas"),
                        FontSize = 12,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#475569")),
                        Margin = new Thickness(10, 0, 10, 0)
                    });
                }

                StackPanel row = new StackPanel
                {
                    Orientation = Orientation.Horizontal,
                    Margin = isBar ? new Thickness(0) : new Thickness(0, i == 0 ? 0 : 4, 0, 0)
                };
                row.Children.Add(new TextBlock
                {
                    Text = items[i].Item1,
                    Width = isBar ? double.NaN : 42,
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = 12,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8")),
                    Margin = new Thickness(0, 0, isBar ? 6 : 12, 0)
                });
                row.Children.Add(new TextBlock
                {
                    Text = items[i].Item2,
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = 12,
                    FontWeight = FontWeights.Bold,
                    Foreground = items[i].Item3
                });
                MetricsPanel.Children.Add(row);
            }
        }

        private void Overlay_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (_settings.OverlayClickThrough || e.LeftButton != MouseButtonState.Pressed) return;
            try
            {
                DragMove();
            }
            catch
            {
                return;
            }
            _settings.OverlayLeft = Left;
            _settings.OverlayTop = Top;
            _onSettingsChanged(_settings);
        }
    }
}