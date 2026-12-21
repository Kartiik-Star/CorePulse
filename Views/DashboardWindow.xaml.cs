using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shapes;
using Microsoft.Win32;
using CorePulse.Helpers;
using CorePulse.Models;
using CorePulse.Services;

namespace CorePulse.Views
{
    public partial class DashboardWindow : Window
    {
        private class HistoryPoint
        {
            public DateTime Timestamp;
            public double CpuTempC;
            public double CpuLoadPct;
            public double CpuPowerW;
            public double? GpuTempC;
        }

        private const int MaxHistory = 60;
        private readonly List<HistoryPoint> _history = new List<HistoryPoint>();
        private AppSettings _settings;
        private readonly HardwareMonitorService _monitor;
        private readonly SystemInfoService _sysInfo;
        private readonly OverlayWindow _overlay;
        private readonly Action<AppSettings> _onSettingsChanged;
        private readonly Action _onExitRequested;
        private HardwareSnapshot _lastSnapshot;
        private Dictionary<string, string> _sysInfoMap = new Dictionary<string, string>();
        private bool _loadingSettingsUi;
        private string _coreFilter = "all";
        private string _chartMetric = "cpuTemp";

        public DashboardWindow(
            AppSettings settings,
            HardwareMonitorService monitor,
            SystemInfoService sysInfo,
            OverlayWindow overlay,
            Action<AppSettings> onSettingsChanged,
            Action onExitRequested)
        {
            _loadingSettingsUi = true;
            try
            {
                InitializeComponent();
            }
            finally
            {
                _loadingSettingsUi = false;
            }
            _settings = settings;
            _monitor = monitor;
            _sysInfo = sysInfo;
            _overlay = overlay;
            _onSettingsChanged = onSettingsChanged;
            _onExitRequested = onExitRequested;
            SyncSettingsUi();
            LoadSystemInfoAsync();
        }

        public void ApplySettings(AppSettings settings)
        {
            _settings = settings;
            SyncSettingsUi();
            if (_lastSnapshot != null)
            {
                UpdateSnapshot(_lastSnapshot);
            }
        }

        private void SyncSettingsUi()
        {
            _loadingSettingsUi = true;
            try
            {
                OvCpuTempBox.IsChecked = _settings.OverlayShowCpuTemp;
                OvCpuUsageBox.IsChecked = _settings.OverlayShowCpuUsage;
                OvCpuClockBox.IsChecked = _settings.OverlayShowCpuClock;
                OvCpuPowerBox.IsChecked = _settings.OverlayShowCpuPower;
                OvGpuTempBox.IsChecked = _settings.OverlayShowGpuTemp;
                OvGpuUsageBox.IsChecked = _settings.OverlayShowGpuUsage;
                OvRamBox.IsChecked = _settings.OverlayShowRam;
                OvBatteryBox.IsChecked = _settings.OverlayShowBattery;
                OvFpsBox.IsChecked = _settings.ShowFpsInOverlay;

                ClickThroughBox.IsChecked = _settings.OverlayClickThrough;
                AutoColorBox.IsChecked = _settings.OverlayAutoColor;
                OpacitySlider.Value = Math.Max(0.15, Math.Min(1.0, _settings.OverlayOpacity));
                OpacityPctText.Text = $"{Math.Round(_settings.OverlayOpacity * 100):0}%";
                CustomColorBox.Text = string.IsNullOrWhiteSpace(_settings.OverlayTextColorHex)
                    ? "#E2E8F0"
                    : _settings.OverlayTextColorHex;
                CustomColorBox.IsEnabled = !_settings.OverlayAutoColor;
                PreviewPosText.Text = $"POS ({Math.Round(_settings.OverlayLeft):0}, {Math.Round(_settings.OverlayTop):0})";

                AlwaysOnTopBox.IsChecked = _settings.OverlayAlwaysOnTop;
                MinimizeToTrayBox.IsChecked = _settings.MinimizeToTray;
                string ovLabel = _settings.OverlayVisible ? "Hide Overlay" : "Show Overlay";
                ShowHideOverlayBtn.Content = ovLabel;
                SidebarOverlayBtn.Content = ovLabel;

                SetSegmentActive(LayoutStackedBtn, _settings.OverlayLayout == OverlayLayoutMode.Stacked);
                SetSegmentActive(LayoutBarBtn, _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar);
                SetSegmentActive(UnitCBtn, _settings.Unit == TemperatureUnit.Celsius);
                SetSegmentActive(UnitFBtn, _settings.Unit == TemperatureUnit.Fahrenheit);
                SetSegmentActive(Poll500Btn, _settings.PollingIntervalMs <= 500);
                SetSegmentActive(Poll1000Btn, _settings.PollingIntervalMs > 500 && _settings.PollingIntervalMs <= 1000);
                SetSegmentActive(Poll2000Btn, _settings.PollingIntervalMs > 1000);

                foreach (ComboBoxItem item in GpuModeCombo.Items)
                {
                    if (string.Equals(Convert.ToString(item.Tag), _settings.GpuMode.ToString(), StringComparison.OrdinalIgnoreCase))
                    {
                        GpuModeCombo.SelectedItem = item;
                        break;
                    }
                }
            }
            finally
            {
                _loadingSettingsUi = false;
            }
        }

        private async void LoadSystemInfoAsync()
        {
            SysInfoRows.Children.Clear();
            try
            {
                _sysInfoMap = await _sysInfo.CollectAsync();
                int i = 0;
                foreach (var kv in _sysInfoMap)
                {
                    Border row = new Border
                    {
                        BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#EDF1F5")),
                        BorderThickness = new Thickness(0, i == 0 ? 0 : 1, 0, 0),
                        Padding = new Thickness(0, 11, 0, 11)
                    };
                    DockPanel dp = new DockPanel();
                    TextBlock keyTb = new TextBlock
                    {
                        Text = kv.Key,
                        Width = 190,
                        FontSize = 12,
                        FontWeight = FontWeights.SemiBold,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#5B6B7F")),
                        VerticalAlignment = VerticalAlignment.Center
                    };
                    DockPanel.SetDock(keyTb, Dock.Left);
                    dp.Children.Add(keyTb);
                    dp.Children.Add(new TextBlock
                    {
                        Text = kv.Value,
                        FontFamily = new FontFamily("Consolas"),
                        FontSize = 12,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                        TextWrapping = TextWrapping.Wrap,
                        VerticalAlignment = VerticalAlignment.Center
                    });
                    row.Child = dp;
                    SysInfoRows.Children.Add(row);
                    i++;
                }
            }
            catch
            {
                SysInfoRows.Children.Add(new TextBlock
                {
                    Text = "System information unavailable.",
                    Foreground = Brushes.SlateGray,
                    Margin = new Thickness(0, 12, 0, 12)
                });
            }
        }

        public void UpdateSnapshot(HardwareSnapshot snap)
        {
            if (snap == null) return;
            _lastSnapshot = snap;

            List<GpuMetric> visibleGpus = FilterVisibleGpus(snap.Gpus);
            GpuMetric primaryGpu = visibleGpus.FirstOrDefault();

            // Record rolling telemetry sample
            if (_history.Count == 0 || (snap.Timestamp - _history[_history.Count - 1].Timestamp).TotalMilliseconds >= 400)
            {
                if (_history.Count >= MaxHistory) _history.RemoveAt(0);
                _history.Add(new HistoryPoint
                {
                    Timestamp = snap.Timestamp,
                    CpuTempC = snap.CpuPackageTempC ?? 0,
                    CpuLoadPct = snap.CpuLoadPct ?? 0,
                    CpuPowerW = snap.CpuPowerW ?? 0,
                    GpuTempC = primaryGpu != null ? primaryGpu.TemperatureC : null
                });
            }

            bool showBanner = snap.DriverRequiresElevation || snap.MissingPawnIoDriver || !string.IsNullOrEmpty(snap.DiagnosticMessage);
            ElevationBanner.Visibility = showBanner ? Visibility.Visible : Visibility.Collapsed;
            DiagnosticText.Text = string.IsNullOrEmpty(snap.DiagnosticMessage)
                ? "Low-level CPU sensors unavailable."
                : snap.DiagnosticMessage;
            ElevateBtn.Visibility = snap.DriverRequiresElevation ? Visibility.Visible : Visibility.Collapsed;
            InstallPawnIoBtn.Visibility = snap.MissingPawnIoDriver ? Visibility.Visible : Visibility.Collapsed;

            double tjMax = snap.TjMaxC ?? 100.0;
            string cpuTitle = string.IsNullOrWhiteSpace(snap.CpuName) ? "Processor" : snap.CpuName;
            HeaderSubText.Text = $"{cpuTitle} · Polling {_settings.PollingIntervalMs}ms · {_history.Count} samples";

            // Hero KPI 1: CPU Package
            PkgTempText.Text = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit)
                : "--";
            Brush pkgBrush = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.GetDashboardBrush(snap.CpuPackageTempC.Value, tjMax)
                : new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"));
            PkgTempText.Foreground = pkgBrush;
            KpiCpuStatusText.Text = snap.CpuPackageTempC.HasValue ? GetThermalStatus(snap.CpuPackageTempC.Value) : "Restricted";
            KpiCpuStatusText.Foreground = pkgBrush;
            if (snap.TjMaxC.HasValue && snap.CpuPackageTempC.HasValue)
            {
                double headroom = Math.Max(0, snap.TjMaxC.Value - snap.CpuPackageTempC.Value);
                TjMaxSubText.Text = $"Tj. Max {ThermalColorHelper.FormatTemp(snap.TjMaxC.Value, _settings.Unit)} · {ThermalColorHelper.FormatTemp(headroom, _settings.Unit)} left";
            }
            else
            {
                TjMaxSubText.Text = snap.TjMaxC.HasValue ? $"Tj. Max {ThermalColorHelper.FormatTemp(snap.TjMaxC.Value, _settings.Unit)}" : "Needs PawnIO";
            }

            // Hero KPI 2: CPU Load
            CpuClockText.Text = snap.CpuClockGhz.HasValue ? $"{snap.CpuClockGhz.Value:0.0} GHz" : "-- GHz";
            double loadVal = snap.CpuLoadPct.HasValue ? Math.Max(0, Math.Min(100, snap.CpuLoadPct.Value)) : 0;
            LoadText.Text = snap.CpuLoadPct.HasValue ? $"{Math.Round(loadVal):0}%" : "--";
            double loadRatio = Math.Max(0.02, Math.Min(1.0, loadVal / 100.0));
            LoadBarFillCol.Width = new GridLength(loadRatio, GridUnitType.Star);
            LoadBarRestCol.Width = new GridLength(Math.Max(0.001, 1.0 - loadRatio), GridUnitType.Star);

            // Hero KPI 3: Package Power
            PowerText.Text = snap.CpuPowerW.HasValue ? $"{Math.Round(snap.CpuPowerW.Value):0}W" : "--";
            PowerSubText.Text = snap.CpuPowerW.HasValue ? "Live RAPL" : "Unavailable";
            double pwrRatio = snap.CpuPowerW.HasValue ? Math.Max(0.02, Math.Min(1.0, snap.CpuPowerW.Value / 180.0)) : 0.02;
            PowerBarFillCol.Width = new GridLength(pwrRatio, GridUnitType.Star);
            PowerBarRestCol.Width = new GridLength(Math.Max(0.001, 1.0 - pwrRatio), GridUnitType.Star);

            // Hero KPI 4: Primary GPU or System Memory
            if (primaryGpu != null)
            {
                KpiFourthTitle.Text = primaryGpu.IsDiscrete ? "Discrete GPU" : "Integrated GPU";
                KpiFourthBadge.Text = primaryGpu.LoadPct.HasValue ? $"{primaryGpu.LoadPct.Value:0}%" : "Active";
                KpiFourthValue.Text = primaryGpu.TemperatureC.HasValue
                    ? ThermalColorHelper.FormatTemp(primaryGpu.TemperatureC.Value, _settings.Unit)
                    : "--";
                KpiFourthValue.Foreground = primaryGpu.TemperatureC.HasValue
                    ? ThermalColorHelper.GetDashboardBrush(primaryGpu.TemperatureC.Value, 95)
                    : new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"));
                KpiFourthSub.Text = primaryGpu.VramUsedGb.HasValue && primaryGpu.VramTotalGb.HasValue
                    ? $"{primaryGpu.VramUsedGb.Value:0.0}/{primaryGpu.VramTotalGb.Value:0} GB VRAM"
                    : primaryGpu.Name;
            }
            else
            {
                KpiFourthTitle.Text = "System Memory";
                KpiFourthBadge.Text = snap.MemoryTotalGb.HasValue ? $"{snap.MemoryTotalGb.Value:0} GB" : "RAM";
                KpiFourthValue.Text = snap.MemoryLoadPct.HasValue ? $"{snap.MemoryLoadPct.Value:0}%" : "--";
                KpiFourthValue.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"));
                KpiFourthSub.Text = snap.MemoryUsedGb.HasValue ? $"{snap.MemoryUsedGb.Value:0.0} GB in use" : "Physical memory";
            }

            // Hybrid P/E Filter & Per-Core Grid
            int pCount = snap.Cores.Count(c => c.Label.IndexOf("(P)", StringComparison.OrdinalIgnoreCase) >= 0);
            int eCount = snap.Cores.Count(c => c.Label.IndexOf("(E)", StringComparison.OrdinalIgnoreCase) >= 0);
            bool hasHybrid = pCount > 0 && eCount > 0;
            CoreFilterBar.Visibility = hasHybrid ? Visibility.Visible : Visibility.Collapsed;
            if (hasHybrid)
            {
                FilterAllBtn.Content = $"All ({snap.Cores.Count})";
                FilterPBtn.Content = $"P-Cores ({pCount})";
                FilterEBtn.Content = $"E-Cores ({eCount})";
                SetSegmentActive(FilterAllBtn, _coreFilter == "all");
                SetSegmentActive(FilterPBtn, _coreFilter == "p");
                SetSegmentActive(FilterEBtn, _coreFilter == "e");
            }
            else
            {
                _coreFilter = "all";
            }

            CpuSubText.Text = snap.Cores.Count > 0
                ? (hasHybrid
                    ? $"{snap.Cores.Count} cores tracked ({pCount}P + {eCount}E) · Relative to {ThermalColorHelper.FormatTemp(tjMax, _settings.Unit)} Tj. Max"
                    : $"{snap.Cores.Count} CPU sensor(s) active · Relative to {ThermalColorHelper.FormatTemp(tjMax, _settings.Unit)} Tj. Max")
                : "No per-core temperature sensors returned — check banner above";

            List<CoreMetric> visibleCores = snap.Cores;
            if (hasHybrid && _coreFilter == "p")
                visibleCores = snap.Cores.Where(c => c.Label.IndexOf("(P)", StringComparison.OrdinalIgnoreCase) >= 0).ToList();
            else if (hasHybrid && _coreFilter == "e")
                visibleCores = snap.Cores.Where(c => c.Label.IndexOf("(E)", StringComparison.OrdinalIgnoreCase) >= 0).ToList();

            CoreGrid.Columns = visibleCores.Count > 4 ? 4 : Math.Max(1, Math.Min(4, visibleCores.Count));
            CoreGrid.Children.Clear();
            foreach (CoreMetric core in visibleCores)
            {
                CoreGrid.Children.Add(BuildCoreCard(core, tjMax));
            }

            // Secondary Subsystems Grid
            List<Border> cards = new List<Border>();
            foreach (GpuMetric gpu in visibleGpus)
            {
                string tempStr = gpu.TemperatureC.HasValue ? ThermalColorHelper.FormatTemp(gpu.TemperatureC.Value, _settings.Unit) : "--";
                string status = gpu.TemperatureC.HasValue ? GetThermalStatus(gpu.TemperatureC.Value) : "Active";
                Brush tempBrush = gpu.TemperatureC.HasValue
                    ? ThermalColorHelper.GetDashboardBrush(gpu.TemperatureC.Value, 95)
                    : new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"));

                var parts = new List<string>();
                if (gpu.LoadPct.HasValue) parts.Add($"{gpu.LoadPct.Value:0}%");
                if (gpu.ClockMhz.HasValue) parts.Add($"{gpu.ClockMhz.Value:0} MHz");
                if (gpu.PowerW.HasValue) parts.Add($"{gpu.PowerW.Value:0}W");
                if (gpu.VramUsedGb.HasValue && gpu.VramTotalGb.HasValue)
                    parts.Add($"{gpu.VramUsedGb.Value:0.0}/{gpu.VramTotalGb.Value:0} GB VRAM");
                else if (gpu.VramTotalGb.HasValue)
                    parts.Add($"{gpu.VramTotalGb.Value:0} GB VRAM");

                double vramRatio = (gpu.VramUsedGb.HasValue && gpu.VramTotalGb.HasValue && gpu.VramTotalGb.Value > 0)
                    ? gpu.VramUsedGb.Value / gpu.VramTotalGb.Value
                    : 0;
                cards.Add(BuildSecondaryCard(
                    gpu.IsDiscrete ? "GPU" : "iGPU", "#EEF2FF", "#4338CA",
                    gpu.IsDiscrete ? "Discrete GPU" : "Integrated GPU",
                    gpu.Name, parts.Count > 0 ? string.Join(" · ", parts) : "Graphics adapter detected",
                    tempStr, status, tempBrush, vramRatio, "#1652A8"));
            }

            if (snap.MemoryUsedGb.HasValue || snap.MemoryTotalGb.HasValue)
            {
                string ramVal = snap.MemoryLoadPct.HasValue ? $"{snap.MemoryLoadPct.Value:0}%" : "--";
                string ramTitle = snap.MemoryUsedGb.HasValue && snap.MemoryTotalGb.HasValue
                    ? $"{snap.MemoryUsedGb.Value:0.0} / {snap.MemoryTotalGb.Value:0.0} GB"
                    : "System RAM";
                double ramRatio = snap.MemoryLoadPct.HasValue ? snap.MemoryLoadPct.Value / 100.0 : 0;
                cards.Add(BuildSecondaryCard(
                    "RAM", "#ECFDF5", "#047857",
                    "System Memory", ramTitle, "Physical RAM committed & active",
                    ramVal, "In use",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                    ramRatio, "#0B3F7A"));
            }

            if (snap.Battery != null && snap.Battery.IsPresent)
            {
                string state = snap.Battery.IsCharging ? "Charging on AC" : "Discharging";
                cards.Add(BuildSecondaryCard(
                    "BAT", "#FEF3C7", "#B45309",
                    "Battery", state, "Windows Power Status",
                    $"{snap.Battery.Percent}%", snap.Battery.IsCharging ? "Plugged in" : "On battery",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1F7A4C")),
                    snap.Battery.Percent / 100.0, "#1F7A4C"));
            }

            if (snap.Fps.HasValue)
            {
                cards.Add(BuildSecondaryCard(
                    "FPS", "#F0FDF4", "#15803D",
                    "Game FPS", "Foreground App", "RTSS Shared Memory · Zero DLL injection",
                    $"{snap.Fps.Value}", "FPS",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1F7A4C")),
                    0, "#1F7A4C"));
            }

            BuildSecondaryGrid(cards);
            RenderHistoryChart();
            UpdateSensorsTable(snap, visibleGpus);
            UpdateOverlayPreview(snap);
        }

        private void RenderHistoryChart()
        {
            if (TelemetryCanvas == null) return;
            TelemetryCanvas.Children.Clear();

            double w = TelemetryCanvas.ActualWidth;
            double h = TelemetryCanvas.ActualHeight;
            if (w < 80 || h < 60) return;

            SetSegmentActive(ChartCpuTempBtn, _chartMetric == "cpuTemp");
            SetSegmentActive(ChartCpuLoadBtn, _chartMetric == "cpuLoad");
            SetSegmentActive(ChartPowerBtn, _chartMetric == "cpuPower");
            SetSegmentActive(ChartGpuTempBtn, _chartMetric == "gpuTemp");

            double padL = 46;
            double padR = 14;
            double padT = 14;
            double padB = 22;
            double plotW = w - padL - padR;
            double plotH = h - padT - padB;

            List<double> vals = new List<double>();
            string unit = "%";
            double minScale = 0;
            double maxScale = 100;
            string strokeHex = "#1652A8";
            byte fillA = 34, fillR = 22, fillG = 82, fillB = 168;

            foreach (HistoryPoint p in _history)
            {
                if (_chartMetric == "cpuLoad") vals.Add(p.CpuLoadPct);
                else if (_chartMetric == "cpuPower") vals.Add(p.CpuPowerW);
                else if (_chartMetric == "gpuTemp") vals.Add(ToDisplayTemp(p.GpuTempC ?? 0));
                else vals.Add(ToDisplayTemp(p.CpuTempC));
            }

            if (_chartMetric == "cpuTemp" || _chartMetric == "gpuTemp")
            {
                unit = _settings.Unit == TemperatureUnit.Fahrenheit ? "°F" : "°C";
                minScale = _settings.Unit == TemperatureUnit.Fahrenheit ? 68 : 20;
                maxScale = _settings.Unit == TemperatureUnit.Fahrenheit ? 220 : 105;
            }
            else if (_chartMetric == "cpuPower")
            {
                unit = "W";
                strokeHex = "#B45309";
                fillR = 180; fillG = 83; fillB = 9;
                double peak = vals.Count > 0 ? Math.Max(100, vals.Max() * 1.25) : 120;
                maxScale = Math.Ceiling(peak / 20.0) * 20.0;
            }

            // Grid lines & Y-axis labels
            for (int step = 0; step <= 4; step++)
            {
                double t = step / 4.0;
                double y = padT + plotH - (t * plotH);
                double labelVal = minScale + (maxScale - minScale) * t;

                Line gridLine = new Line
                {
                    X1 = padL, X2 = w - padR, Y1 = y, Y2 = y,
                    Stroke = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E8EEF5")),
                    StrokeThickness = 1
                };
                TelemetryCanvas.Children.Add(gridLine);

                TextBlock lbl = new TextBlock
                {
                    Text = $"{Math.Round(labelVal):0}{unit}",
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = 10,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#7B8A9C"))
                };
                Canvas.SetLeft(lbl, 2);
                Canvas.SetTop(lbl, y - 7);
                TelemetryCanvas.Children.Add(lbl);
            }

            if (vals.Count == 0) return;
            ChartSummaryText.Text = $"Current {Math.Round(vals.Last()):0}{unit} · Min {Math.Round(vals.Min()):0}{unit} · Avg {Math.Round(vals.Average()):0}{unit} · Max {Math.Round(vals.Max()):0}{unit} ({vals.Count} samples)";

            PointCollection linePts = new PointCollection();
            PointCollection areaPts = new PointCollection();
            areaPts.Add(new Point(padL, padT + plotH));

            for (int i = 0; i < vals.Count; i++)
            {
                double x = vals.Count <= 1 ? padL + plotW : padL + (i / (double)(vals.Count - 1)) * plotW;
                double clamped = Math.Max(minScale, Math.Min(maxScale, vals[i]));
                double ratio = (clamped - minScale) / Math.Max(1.0, maxScale - minScale);
                double y = padT + plotH - ratio * plotH;
                linePts.Add(new Point(x, y));
                areaPts.Add(new Point(x, y));
            }
            areaPts.Add(new Point(padL + plotW, padT + plotH));

            Polygon area = new Polygon
            {
                Points = areaPts,
                Fill = new SolidColorBrush(Color.FromArgb(fillA, fillR, fillG, fillB))
            };
            TelemetryCanvas.Children.Add(area);

            Polyline line = new Polyline
            {
                Points = linePts,
                Stroke = new SolidColorBrush((Color)ColorConverter.ConvertFromString(strokeHex)),
                StrokeThickness = 2.2,
                StrokeLineJoin = PenLineJoin.Round
            };
            TelemetryCanvas.Children.Add(line);
        }

        private void UpdateSensorsTable(HardwareSnapshot snap, List<GpuMetric> visibleGpus)
        {
            if (SensorRowsPanel == null) return;
            SensorRowsPanel.Children.Clear();
            int count = 0;

            void AddRow(string name, string group, string cur, string min, string max, string status, Brush statusBrush)
            {
                Border row = new Border
                {
                    BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#EEF2F6")),
                    BorderThickness = new Thickness(0, count == 0 ? 0 : 1, 0, 0),
                    Padding = new Thickness(18, 9, 18, 9)
                };
                Grid g = new Grid();
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(3, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

                TextBlock t0 = new TextBlock { Text = name, FontSize = 12, FontWeight = FontWeights.Medium, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")), TextTrimming = TextTrimming.CharacterEllipsis };
                TextBlock t1 = new TextBlock { Text = group, FontSize = 11.5, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")) };
                TextBlock t2 = new TextBlock { Text = cur, FontFamily = new FontFamily("Consolas"), FontSize = 12, FontWeight = FontWeights.Bold, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")), HorizontalAlignment = HorizontalAlignment.Right };
                TextBlock t3 = new TextBlock { Text = min, FontFamily = new FontFamily("Consolas"), FontSize = 11.5, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")), HorizontalAlignment = HorizontalAlignment.Right };
                TextBlock t4 = new TextBlock { Text = max, FontFamily = new FontFamily("Consolas"), FontSize = 11.5, Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")), HorizontalAlignment = HorizontalAlignment.Right };
                TextBlock t5 = new TextBlock { Text = status, FontSize = 11.5, FontWeight = FontWeights.SemiBold, Foreground = statusBrush, HorizontalAlignment = HorizontalAlignment.Right };

                Grid.SetColumn(t0, 0); Grid.SetColumn(t1, 1); Grid.SetColumn(t2, 2);
                Grid.SetColumn(t3, 3); Grid.SetColumn(t4, 4); Grid.SetColumn(t5, 5);
                g.Children.Add(t0); g.Children.Add(t1); g.Children.Add(t2);
                g.Children.Add(t3); g.Children.Add(t4); g.Children.Add(t5);
                row.Child = g;
                SensorRowsPanel.Children.Add(row);
                count++;
            }

            Brush okBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1F7A4C"));
            double tjMax = snap.TjMaxC ?? 100;

            if (snap.CpuPackageTempC.HasValue)
                AddRow("CPU Package Temperature", "CPU", ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit), "—", ThermalColorHelper.FormatTemp(tjMax, _settings.Unit), GetThermalStatus(snap.CpuPackageTempC.Value), ThermalColorHelper.GetDashboardBrush(snap.CpuPackageTempC.Value, tjMax));
            if (snap.CpuLoadPct.HasValue)
                AddRow("CPU Total Utilization", "CPU", $"{snap.CpuLoadPct.Value:0}%", "—", "100%", snap.CpuLoadPct.Value >= 85 ? "Heavy" : "Nominal", okBrush);
            if (snap.CpuPowerW.HasValue)
                AddRow("CPU Package Power", "Power", $"{snap.CpuPowerW.Value:0} W", "—", "—", "Live", okBrush);

            foreach (CoreMetric c in snap.Cores)
            {
                AddRow($"{c.Label} ({c.ClockMhz / 1000.0:0.0} GHz · {c.LoadPct:0}%)", "CPU",
                    ThermalColorHelper.FormatTemp(c.TemperatureC, _settings.Unit),
                    ThermalColorHelper.FormatTemp(c.MinTempC, _settings.Unit),
                    ThermalColorHelper.FormatTemp(c.MaxTempC, _settings.Unit),
                    GetThermalStatus(c.TemperatureC),
                    ThermalColorHelper.GetDashboardBrush(c.TemperatureC, tjMax));
            }
            foreach (GpuMetric g in visibleGpus)
            {
                if (g.TemperatureC.HasValue)
                    AddRow($"{g.Name} — Temperature", "GPU", ThermalColorHelper.FormatTemp(g.TemperatureC.Value, _settings.Unit), "—", "95°C", GetThermalStatus(g.TemperatureC.Value), ThermalColorHelper.GetDashboardBrush(g.TemperatureC.Value, 95));
                if (g.LoadPct.HasValue)
                    AddRow($"{g.Name} — 3D Engine", "GPU", $"{g.LoadPct.Value:0}%", "—", "100%", "Active", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0B3F7A")));
            }
            if (snap.MemoryUsedGb.HasValue && snap.MemoryTotalGb.HasValue)
            {
                AddRow("Physical System Memory", "Memory", $"{snap.MemoryUsedGb.Value:0.0} GB", "—", $"{snap.MemoryTotalGb.Value:0.0} GB", $"{snap.MemoryLoadPct:0}%", okBrush);
            }

            SensorsCountText.Text = $"{count} active sensor channels · {_history.Count} rolling samples ready for CSV export.";
        }

        private Border BuildCoreCard(CoreMetric core, double tjMax)
        {
            SolidColorBrush accent = ThermalColorHelper.GetDashboardBrush(core.TemperatureC, tjMax);
            double ratio = Math.Max(0.03, Math.Min(1.0, core.TemperatureC / Math.Max(tjMax, 50)));

            Border card = new Border
            {
                Background = Brushes.White,
                CornerRadius = new CornerRadius(11),
                BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#DCE3EC")),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(15, 13, 15, 12),
                Margin = new Thickness(5)
            };

            StackPanel stack = new StackPanel();
            DockPanel topRow = new DockPanel();
            TextBlock loadTb = new TextBlock
            {
                Text = $"{Math.Round(core.LoadPct):0}%",
                FontFamily = new FontFamily("Consolas"),
                FontSize = 11,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0B3F7A"))
            };
            DockPanel.SetDock(loadTb, Dock.Right);
            topRow.Children.Add(loadTb);
            topRow.Children.Add(new TextBlock
            {
                Text = core.Label,
                FontSize = 10.5,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#5B6B7F"))
            });
            stack.Children.Add(topRow);

            DockPanel midRow = new DockPanel { Margin = new Thickness(0, 5, 0, 8) };
            if (core.ClockMhz > 0)
            {
                TextBlock clkTb = new TextBlock
                {
                    Text = $"{core.ClockMhz / 1000.0:0.0} GHz",
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = 11,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
                    VerticalAlignment = VerticalAlignment.Bottom,
                    Margin = new Thickness(0, 0, 0, 3)
                };
                DockPanel.SetDock(clkTb, Dock.Right);
                midRow.Children.Add(clkTb);
            }
            midRow.Children.Add(new TextBlock
            {
                Text = ThermalColorHelper.FormatTemp(core.TemperatureC, _settings.Unit),
                FontFamily = new FontFamily("Consolas"),
                FontSize = 24,
                FontWeight = FontWeights.Bold,
                Foreground = accent
            });
            stack.Children.Add(midRow);

            Border track = new Border
            {
                Height = 5,
                CornerRadius = new CornerRadius(2.5),
                Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E8EEF5")),
                Margin = new Thickness(0, 0, 0, 8)
            };
            Grid barGrid = new Grid();
            barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(ratio, GridUnitType.Star) });
            barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(Math.Max(0.001, 1.0 - ratio), GridUnitType.Star) });
            Border fill = new Border { CornerRadius = new CornerRadius(2.5), Background = accent };
            Grid.SetColumn(fill, 0);
            barGrid.Children.Add(fill);
            track.Child = barGrid;
            stack.Children.Add(track);

            stack.Children.Add(new TextBlock
            {
                Text = $"Min {ThermalColorHelper.FormatTemp(core.MinTempC, _settings.Unit)}  ·  Avg {ThermalColorHelper.FormatTemp(core.AvgTempC, _settings.Unit)}  ·  Max {ThermalColorHelper.FormatTemp(core.MaxTempC, _settings.Unit)}",
                FontFamily = new FontFamily("Consolas"),
                FontSize = 10,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"))
            });

            card.Child = stack;
            return card;
        }

        private Border BuildSecondaryCard(
            string badgeText, string badgeBg, string badgeFg,
            string kicker, string title, string detail,
            string bigValue, string subValue, Brush valueBrush,
            double barRatio, string barColorHex)
        {
            Border card = new Border
            {
                Background = Brushes.White,
                CornerRadius = new CornerRadius(12),
                BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#DCE3EC")),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(16, 14, 16, 14),
                Margin = new Thickness(5)
            };

            DockPanel dock = new DockPanel();
            StackPanel right = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(12, 0, 0, 0) };
            right.Children.Add(new TextBlock
            {
                Text = bigValue,
                FontFamily = new FontFamily("Consolas"),
                FontSize = 22,
                FontWeight = FontWeights.Bold,
                Foreground = valueBrush,
                HorizontalAlignment = HorizontalAlignment.Right
            });
            right.Children.Add(new TextBlock
            {
                Text = subValue,
                FontSize = 10.5,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
                HorizontalAlignment = HorizontalAlignment.Right
            });
            DockPanel.SetDock(right, Dock.Right);
            dock.Children.Add(right);

            StackPanel leftRow = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            Border badge = new Border
            {
                Width = 40, Height = 40, CornerRadius = new CornerRadius(10),
                Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(badgeBg)),
                Margin = new Thickness(0, 0, 12, 0)
            };
            badge.Child = new TextBlock
            {
                Text = badgeText, FontSize = 10, FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString(badgeFg)),
                HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center
            };
            leftRow.Children.Add(badge);

            StackPanel textCol = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            textCol.Children.Add(new TextBlock
            {
                Text = kicker, FontSize = 10.5, FontWeight = FontWeights.SemiBold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#5B6B7F"))
            });
            textCol.Children.Add(new TextBlock
            {
                Text = title, FontSize = 13, FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                TextTrimming = TextTrimming.CharacterEllipsis, MaxWidth = 280
            });
            textCol.Children.Add(new TextBlock
            {
                Text = detail, FontSize = 10.5,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
                Margin = new Thickness(0, 1, 0, 0)
            });

            if (barRatio > 0)
            {
                double clamped = Math.Max(0.03, Math.Min(1.0, barRatio));
                Border track = new Border
                {
                    Height = 4, Width = 200, HorizontalAlignment = HorizontalAlignment.Left,
                    CornerRadius = new CornerRadius(2),
                    Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E8EEF5")),
                    Margin = new Thickness(0, 6, 0, 0)
                };
                Grid g = new Grid();
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(clamped, GridUnitType.Star) });
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(Math.Max(0.001, 1.0 - clamped), GridUnitType.Star) });
                Border fill = new Border { CornerRadius = new CornerRadius(2), Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(barColorHex)) };
                Grid.SetColumn(fill, 0);
                g.Children.Add(fill);
                track.Child = g;
                textCol.Children.Add(track);
            }

            leftRow.Children.Add(textCol);
            dock.Children.Add(leftRow);
            card.Child = dock;
            return card;
        }

        private void BuildSecondaryGrid(List<Border> cards)
        {
            SecondaryGrid.Children.Clear();
            SecondaryGrid.RowDefinitions.Clear();
            SecondaryGrid.ColumnDefinitions.Clear();
            SecondaryGrid.Margin = new Thickness(-5, 0, -5, 0);

            if (cards.Count == 0) return;
            SecondaryGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            SecondaryGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

            int rows = (cards.Count + 1) / 2;
            for (int r = 0; r < rows; r++)
                SecondaryGrid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });

            for (int i = 0; i < cards.Count; i++)
            {
                Border c = cards[i];
                Grid.SetRow(c, i / 2);
                Grid.SetColumn(c, i % 2);
                if (i == cards.Count - 1 && cards.Count % 2 == 1)
                    Grid.SetColumnSpan(c, 2);
                SecondaryGrid.Children.Add(c);
            }
        }

        private void UpdateOverlayPreview(HardwareSnapshot snap)
        {
            if (snap == null || _settings == null || PreviewOverlayCard == null || PreviewOverlayStack == null) return;
            byte alpha = (byte)(Math.Max(0.15, Math.Min(1.0, _settings.OverlayOpacity)) * 255);
            PreviewOverlayCard.Background = new SolidColorBrush(Color.FromArgb(alpha, 14, 29, 48));
            bool isBar = _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar;
            PreviewOverlayStack.Orientation = isBar ? Orientation.Horizontal : Orientation.Vertical;
            PreviewOverlayStack.Children.Clear();

            double tjMax = snap.TjMaxC ?? 100.0;
            var items = new List<Tuple<string, string, SolidColorBrush>>();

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

            GpuMetric gpu = FilterVisibleGpus(snap.Gpus).FirstOrDefault();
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
                items.Add(Tuple.Create("RAM", $"{snap.MemoryLoadPct.Value:0}%", Brushes.White));
            if (_settings.OverlayShowBattery && snap.Battery != null && snap.Battery.IsPresent)
                items.Add(Tuple.Create("BAT", $"{snap.Battery.Percent}%", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));
            if (_settings.ShowFpsInOverlay && snap.Fps.HasValue)
                items.Add(Tuple.Create("FPS", $"{snap.Fps.Value}", new SolidColorBrush((Color)ColorConverter.ConvertFromString("#34D399"))));

            if (items.Count == 0)
            {
                PreviewOverlayStack.Children.Add(new TextBlock
                {
                    Text = "Enable items below to preview", FontFamily = new FontFamily("Consolas"),
                    FontSize = 11.5, Foreground = Brushes.SlateGray
                });
                return;
            }

            for (int i = 0; i < items.Count; i++)
            {
                if (isBar && i > 0)
                {
                    PreviewOverlayStack.Children.Add(new TextBlock
                    {
                        Text = "|", FontFamily = new FontFamily("Consolas"), FontSize = 12,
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
                    Text = items[i].Item1, Width = isBar ? double.NaN : 42,
                    FontFamily = new FontFamily("Consolas"), FontSize = 12, FontWeight = FontWeights.SemiBold,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8")),
                    Margin = new Thickness(0, 0, isBar ? 6 : 12, 0)
                });
                row.Children.Add(new TextBlock
                {
                    Text = items[i].Item2, FontFamily = new FontFamily("Consolas"), FontSize = 12,
                    FontWeight = FontWeights.Bold, Foreground = items[i].Item3
                });
                PreviewOverlayStack.Children.Add(row);
            }
        }

        private double ToDisplayTemp(double tempC)
        {
            return _settings.Unit == TemperatureUnit.Fahrenheit ? (tempC * 9.0 / 5.0) + 32.0 : tempC;
        }

        private List<GpuMetric> FilterVisibleGpus(List<GpuMetric> all)
        {
            if (all == null || all.Count == 0 || _settings.GpuMode == GpuDisplayMode.Hidden)
                return new List<GpuMetric>();
            if (_settings.GpuMode == GpuDisplayMode.ShowAll)
                return all;
            if (_settings.GpuMode == GpuDisplayMode.DiscreteOnly)
                return all.Where(g => g.IsDiscrete).ToList();
            var discrete = all.Where(g => g.IsDiscrete).ToList();
            return discrete.Count > 0 ? discrete : all.Take(1).ToList();
        }

        private static string GetThermalStatus(double tempC)
        {
            if (tempC >= 85) return "Critical";
            if (tempC >= 70) return "Warm";
            if (tempC >= 50) return "Moderate";
            return "Cool";
        }

        private void SwitchTab(string tab, string title)
        {
            MonitorPanel.Visibility = tab == "monitor" ? Visibility.Visible : Visibility.Collapsed;
            SensorsPanel.Visibility = tab == "sensors" ? Visibility.Visible : Visibility.Collapsed;
            OverlayPanel.Visibility = tab == "overlay" ? Visibility.Visible : Visibility.Collapsed;
            SysInfoPanel.Visibility = tab == "sysinfo" ? Visibility.Visible : Visibility.Collapsed;
            SettingsPanel.Visibility = tab == "settings" ? Visibility.Visible : Visibility.Collapsed;
            HeaderTitleText.Text = title;

            Brush activeBg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1D3554"));
            Brush mutedFg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#9FB2C8"));

            NavMonitorBtn.Background = tab == "monitor" ? activeBg : Brushes.Transparent;
            NavMonitorBtn.Foreground = tab == "monitor" ? Brushes.White : mutedFg;
            NavSensorsBtn.Background = tab == "sensors" ? activeBg : Brushes.Transparent;
            NavSensorsBtn.Foreground = tab == "sensors" ? Brushes.White : mutedFg;
            NavOverlayBtn.Background = tab == "overlay" ? activeBg : Brushes.Transparent;
            NavOverlayBtn.Foreground = tab == "overlay" ? Brushes.White : mutedFg;
            NavSysInfoBtn.Background = tab == "sysinfo" ? activeBg : Brushes.Transparent;
            NavSysInfoBtn.Foreground = tab == "sysinfo" ? Brushes.White : mutedFg;
            NavSettingsBtn.Background = tab == "settings" ? activeBg : Brushes.Transparent;
            NavSettingsBtn.Foreground = tab == "settings" ? Brushes.White : mutedFg;
        }

        private static void SetSegmentActive(Button btn, bool active)
        {
            if (btn == null) return;
            btn.Background = active ? Brushes.White : Brushes.Transparent;
            btn.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString(active ? "#0E1D30" : "#5B6B7F"));
        }

        private void CommitSettings()
        {
            if (_settings == null || _onSettingsChanged == null) return;
            if (_settings.OverlayVisible) _overlay.Show();
            else _overlay.Hide();
            SyncSettingsUi();
            if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot);
            _onSettingsChanged(_settings);
        }

        private void SettingsControl_Changed(object sender, RoutedEventArgs e)
        {
            if (_loadingSettingsUi || _settings == null || _onSettingsChanged == null) return;

            _settings.OverlayClickThrough = ClickThroughBox.IsChecked == true;
            _settings.OverlayAutoColor = AutoColorBox.IsChecked == true;
            _settings.OverlayAlwaysOnTop = AlwaysOnTopBox.IsChecked == true;
            _settings.MinimizeToTray = MinimizeToTrayBox.IsChecked == true;
            _settings.OverlayShowCpuTemp = OvCpuTempBox.IsChecked == true;
            _settings.OverlayShowCpuUsage = OvCpuUsageBox.IsChecked == true;
            _settings.OverlayShowCpuClock = OvCpuClockBox.IsChecked == true;
            _settings.OverlayShowCpuPower = OvCpuPowerBox.IsChecked == true;
            _settings.OverlayShowGpuTemp = OvGpuTempBox.IsChecked == true;
            _settings.OverlayShowGpuUsage = OvGpuUsageBox.IsChecked == true;
            _settings.OverlayShowRam = OvRamBox.IsChecked == true;
            _settings.OverlayShowBattery = OvBatteryBox.IsChecked == true;
            _settings.ShowFpsInOverlay = OvFpsBox.IsChecked == true;

            CommitSettings();
        }

        private void OpacitySlider_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
        {
            if (_loadingSettingsUi || OpacityPctText == null || _settings == null || _onSettingsChanged == null) return;
            _settings.OverlayOpacity = Math.Round(e.NewValue, 2);
            OpacityPctText.Text = $"{Math.Round(_settings.OverlayOpacity * 100):0}%";
            if (_lastSnapshot != null) UpdateOverlayPreview(_lastSnapshot);
            _onSettingsChanged(_settings);
        }

        private void CustomColorBox_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (_loadingSettingsUi || _settings == null || _onSettingsChanged == null) return;
            string hex = CustomColorBox.Text.Trim();
            if (hex.Length == 7 && hex.StartsWith("#"))
            {
                _settings.OverlayTextColorHex = hex;
                if (_lastSnapshot != null) UpdateOverlayPreview(_lastSnapshot);
                _onSettingsChanged(_settings);
            }
        }

        private void ExportCsv_Click(object sender, RoutedEventArgs e)
        {
            if (_history.Count == 0) return;
            SaveFileDialog dlg = new SaveFileDialog
            {
                Title = "Export CorePulse Telemetry Log",
                Filter = "CSV files (*.csv)|*.csv",
                FileName = $"corepulse-telemetry-{DateTime.Now:yyyyMMdd-HHmm}.csv"
            };
            if (dlg.ShowDialog() == true)
            {
                StringBuilder sb = new StringBuilder();
                sb.AppendLine("Timestamp,CPU Temp (C),CPU Load (%),CPU Power (W),GPU Temp (C)");
                foreach (HistoryPoint p in _history)
                {
                    sb.AppendLine($"{p.Timestamp:O},{p.CpuTempC:0.0},{p.CpuLoadPct:0.0},{p.CpuPowerW:0.0},{(p.GpuTempC.HasValue ? p.GpuTempC.Value.ToString("0.0") : "")}");
                }
                File.WriteAllText(dlg.FileName, sb.ToString(), Encoding.UTF8);
            }
        }

        private void Swatch_Click(object sender, RoutedEventArgs e)
        {
            Button btn = sender as Button;
            _settings.OverlayAutoColor = false;
            _settings.OverlayTextColorHex = btn != null ? Convert.ToString(btn.Tag) : "#E2E8F0";
            CommitSettings();
        }

        private void PresetMinimal_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayShowCpuTemp = true;
            _settings.OverlayShowCpuUsage = true;
            _settings.OverlayShowCpuClock = false;
            _settings.OverlayShowCpuPower = false;
            _settings.OverlayShowGpuTemp = true;
            _settings.OverlayShowGpuUsage = false;
            _settings.OverlayShowRam = false;
            _settings.OverlayShowBattery = false;
            _settings.ShowFpsInOverlay = false;
            CommitSettings();
        }

        private void PresetAll_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayShowCpuTemp = true;
            _settings.OverlayShowCpuUsage = true;
            _settings.OverlayShowCpuClock = true;
            _settings.OverlayShowCpuPower = true;
            _settings.OverlayShowGpuTemp = true;
            _settings.OverlayShowGpuUsage = true;
            _settings.OverlayShowRam = true;
            _settings.OverlayShowBattery = true;
            _settings.ShowFpsInOverlay = true;
            CommitSettings();
        }

        private void ResetOverlayPos_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayLeft = 28;
            _settings.OverlayTop = 28;
            _overlay.Left = 28;
            _overlay.Top = 28;
            CommitSettings();
        }

        private void GpuModeCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (_loadingSettingsUi || _settings == null || _onSettingsChanged == null) return;
            ComboBoxItem item = GpuModeCombo.SelectedItem as ComboBoxItem;
            if (item == null) return;
            GpuDisplayMode parsed;
            if (Enum.TryParse(Convert.ToString(item.Tag), out parsed))
            {
                _settings.GpuMode = parsed;
                CommitSettings();
            }
        }

        private void ResetDefaults_Click(object sender, RoutedEventArgs e)
        {
            _settings = new AppSettings();
            _overlay.Left = _settings.OverlayLeft;
            _overlay.Top = _settings.OverlayTop;
            CommitSettings();
        }

        private void TelemetryCanvas_SizeChanged(object sender, SizeChangedEventArgs e) => RenderHistoryChart();
        private void ChartCpuTemp_Click(object sender, RoutedEventArgs e) { _chartMetric = "cpuTemp"; RenderHistoryChart(); }
        private void ChartCpuLoad_Click(object sender, RoutedEventArgs e) { _chartMetric = "cpuLoad"; RenderHistoryChart(); }
        private void ChartPower_Click(object sender, RoutedEventArgs e) { _chartMetric = "cpuPower"; RenderHistoryChart(); }
        private void ChartGpuTemp_Click(object sender, RoutedEventArgs e) { _chartMetric = "gpuTemp"; RenderHistoryChart(); }

        private void SetStackedLayout_Click(object sender, RoutedEventArgs e) { _settings.OverlayLayout = OverlayLayoutMode.Stacked; CommitSettings(); }
        private void SetBarLayout_Click(object sender, RoutedEventArgs e) { _settings.OverlayLayout = OverlayLayoutMode.SingleLineBar; CommitSettings(); }
        private void SetCelsius_Click(object sender, RoutedEventArgs e) { _settings.Unit = TemperatureUnit.Celsius; CommitSettings(); }
        private void SetFahrenheit_Click(object sender, RoutedEventArgs e) { _settings.Unit = TemperatureUnit.Fahrenheit; CommitSettings(); }
        private void SetPoll500_Click(object sender, RoutedEventArgs e) { _settings.PollingIntervalMs = 500; CommitSettings(); }
        private void SetPoll1000_Click(object sender, RoutedEventArgs e) { _settings.PollingIntervalMs = 1000; CommitSettings(); }
        private void SetPoll2000_Click(object sender, RoutedEventArgs e) { _settings.PollingIntervalMs = 2000; CommitSettings(); }

        private void FilterAll_Click(object sender, RoutedEventArgs e) { _coreFilter = "all"; if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot); }
        private void FilterP_Click(object sender, RoutedEventArgs e) { _coreFilter = "p"; if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot); }
        private void FilterE_Click(object sender, RoutedEventArgs e) { _coreFilter = "e"; if (_lastSnapshot != null) UpdateSnapshot(_lastSnapshot); }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed && e.ClickCount == 1)
            {
                try { DragMove(); } catch { }
            }
        }

        private void Minimize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
        private void ToggleOverlay_Click(object sender, RoutedEventArgs e) { _settings.OverlayVisible = !_settings.OverlayVisible; CommitSettings(); }
        private void Close_Click(object sender, RoutedEventArgs e) { if (_settings.MinimizeToTray) Hide(); else _onExitRequested(); }
        private void CopyDebug_Click(object sender, RoutedEventArgs e) { if (_lastSnapshot != null && !string.IsNullOrEmpty(_lastSnapshot.SensorDebugReport)) Clipboard.SetText(_lastSnapshot.SensorDebugReport); }

        private void CopySpecs_Click(object sender, RoutedEventArgs e)
        {
            if (_sysInfoMap.Count == 0) return;
            StringBuilder sb = new StringBuilder();
            foreach (var kv in _sysInfoMap)
                sb.AppendLine($"{kv.Key,-22}: {kv.Value}");
            Clipboard.SetText(sb.ToString());
        }

        private void ResetStats_Click(object sender, RoutedEventArgs e)
        {
            _history.Clear();
            _monitor.ResetStatistics();
        }

        private void Elevate_Click(object sender, RoutedEventArgs e) => App.RestartAsAdministrator();

        private void InstallPawnIo_Click(object sender, RoutedEventArgs e)
        {
            const string releasesUrl = "https://github.com/namazso/PawnIO.Setup/releases";
            string localSetup = System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "PawnIO_setup.exe");

            try
            {
                if (File.Exists(localSetup))
                {
                    Process.Start(new ProcessStartInfo { FileName = localSetup, UseShellExecute = true, Verb = "runas" });
                }
                else
                {
                    Process.Start(new ProcessStartInfo { FileName = releasesUrl, UseShellExecute = true });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Could not start PawnIO setup: " + ex.Message + "\n\nDownload from: " + releasesUrl,
                    "PawnIO Setup",
                    MessageBoxButton.OK,
                    MessageBoxImage.Information);
            }
        }

        private void ShowMonitorTab_Click(object sender, RoutedEventArgs e) => SwitchTab("monitor", "Monitor");
        private void ShowSensorsTab_Click(object sender, RoutedEventArgs e) => SwitchTab("sensors", "Sensors & Log");
        private void ShowOverlayTab_Click(object sender, RoutedEventArgs e) => SwitchTab("overlay", "Overlay");
        private void ShowSysInfoTab_Click(object sender, RoutedEventArgs e) => SwitchTab("sysinfo", "System Info");
        private void ShowSettingsTab_Click(object sender, RoutedEventArgs e) => SwitchTab("settings", "Settings");
    }
}