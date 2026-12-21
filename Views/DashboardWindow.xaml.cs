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
using CorePulse.Helpers;
using CorePulse.Models;
using CorePulse.Services;

namespace CorePulse.Views
{
    public partial class DashboardWindow : Window
    {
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
                ShowHideOverlayBtn.Content = _settings.OverlayVisible ? "Hide Overlay" : "Show Overlay";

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
                        Padding = new Thickness(0, 10, 0, 10)
                    };
                    DockPanel dp = new DockPanel();
                    TextBlock keyTb = new TextBlock
                    {
                        Text = kv.Key,
                        Width = 170,
                        FontSize = 12,
                        FontWeight = FontWeights.SemiBold,
                        Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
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

            bool showBanner = snap.DriverRequiresElevation || snap.MissingPawnIoDriver || !string.IsNullOrEmpty(snap.DiagnosticMessage);
            ElevationBanner.Visibility = showBanner ? Visibility.Visible : Visibility.Collapsed;
            DiagnosticText.Text = string.IsNullOrEmpty(snap.DiagnosticMessage)
                ? "Low-level CPU sensors unavailable."
                : snap.DiagnosticMessage;
            ElevateBtn.Visibility = snap.DriverRequiresElevation ? Visibility.Visible : Visibility.Collapsed;
            InstallPawnIoBtn.Visibility = snap.MissingPawnIoDriver ? Visibility.Visible : Visibility.Collapsed;

            double tjMax = snap.TjMaxC ?? 100.0;
            CpuNameText.Text = string.IsNullOrWhiteSpace(snap.CpuName) ? "Processor" : snap.CpuName;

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
                    ? $"{snap.Cores.Count} cores tracked individually ({pCount}P + {eCount}E) · Each core reports its own temp & load"
                    : $"{snap.Cores.Count} CPU sensor(s) active · Per-core monitoring")
                : "No per-core temperature sensors returned — check banner above";

            PkgTempText.Text = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit)
                : "--";
            PkgTempText.Foreground = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.GetDashboardBrush(snap.CpuPackageTempC.Value, tjMax)
                : new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"));

            CpuClockText.Text = snap.CpuClockGhz.HasValue ? $"{snap.CpuClockGhz.Value:0.0} GHz" : "-- GHz";
            PowerText.Text = snap.CpuPowerW.HasValue ? $"{Math.Round(snap.CpuPowerW.Value):0}W" : "--";
            PowerSubText.Text = snap.CpuPowerW.HasValue ? "Live package draw" : "Power unavailable";

            TjMaxText.Text = snap.TjMaxC.HasValue ? ThermalColorHelper.FormatTemp(snap.TjMaxC.Value, _settings.Unit) : "--";
            if (snap.TjMaxC.HasValue && snap.CpuPackageTempC.HasValue)
            {
                double headroom = Math.Max(0, snap.TjMaxC.Value - snap.CpuPackageTempC.Value);
                TjMaxSubText.Text = $"{ThermalColorHelper.FormatTemp(headroom, _settings.Unit)} headroom";
            }
            else
            {
                TjMaxSubText.Text = snap.TjMaxC.HasValue ? "Thermal ceiling" : "Needs PawnIO";
            }

            LoadText.Text = snap.CpuLoadPct.HasValue ? $"{Math.Round(snap.CpuLoadPct.Value):0}%" : "--";
            LoadSubText.Text = snap.CpuPackageTempC.HasValue
                ? $"Pkg {ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit)}"
                : "CPU utilization";

            // Filtered Core Cards
            List<CoreMetric> visibleCores = snap.Cores;
            if (hasHybrid && _coreFilter == "p")
                visibleCores = snap.Cores.Where(c => c.Label.IndexOf("(P)", StringComparison.OrdinalIgnoreCase) >= 0).ToList();
            else if (hasHybrid && _coreFilter == "e")
                visibleCores = snap.Cores.Where(c => c.Label.IndexOf("(E)", StringComparison.OrdinalIgnoreCase) >= 0).ToList();

            CoreGrid.Columns = visibleCores.Count > 4 ? 4 : Math.Max(1, Math.Min(2, visibleCores.Count));
            CoreGrid.Children.Clear();
            foreach (CoreMetric core in visibleCores)
            {
                CoreGrid.Children.Add(BuildCoreCard(core, tjMax, visibleCores.Count > 4));
            }

            // Secondary Cards (GPU, RAM, Battery, FPS) in a balanced 2-column Grid
            List<Border> cards = new List<Border>();
            foreach (GpuMetric gpu in FilterVisibleGpus(snap.Gpus))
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
                    parts.Add($"{gpu.VramUsedGb.Value:0.0}/{gpu.VramTotalGb.Value:0} GB");
                else if (gpu.VramTotalGb.HasValue)
                    parts.Add($"{gpu.VramTotalGb.Value:0} GB VRAM");

                string detail = parts.Count > 0 ? string.Join(" · ", parts) : "Graphics adapter detected";
                cards.Add(BuildSecondaryCard(
                    gpu.IsDiscrete ? "GPU" : "iGPU",
                    "#EEF2FF", "#4338CA",
                    gpu.IsDiscrete ? "DISCRETE GPU" : "INTEGRATED GPU",
                    gpu.Name, detail, tempStr, status, tempBrush));
            }

            if (snap.MemoryUsedGb.HasValue || snap.MemoryTotalGb.HasValue)
            {
                string ramVal = snap.MemoryLoadPct.HasValue ? $"{snap.MemoryLoadPct.Value:0}%" : "--";
                string ramTitle = snap.MemoryUsedGb.HasValue && snap.MemoryTotalGb.HasValue
                    ? $"{snap.MemoryUsedGb.Value:0.0} / {snap.MemoryTotalGb.Value:0.0} GB"
                    : "System RAM";
                cards.Add(BuildSecondaryCard(
                    "RAM", "#ECFDF5", "#047857",
                    "SYSTEM MEMORY", ramTitle, "Physical memory", ramVal, "In use",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"))));
            }

            if (snap.Battery != null && snap.Battery.IsPresent)
            {
                string state = snap.Battery.IsCharging ? "Charging on AC" : "Discharging";
                cards.Add(BuildSecondaryCard(
                    "BAT", "#FEF3C7", "#B45309",
                    "BATTERY", state, "Windows Power Status", $"{snap.Battery.Percent}%",
                    snap.Battery.IsCharging ? "Plugged in" : "On battery",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30"))));
            }

            if (snap.Fps.HasValue)
            {
                cards.Add(BuildSecondaryCard(
                    "FPS", "#F0FDF4", "#15803D",
                    "GAME FPS", "Foreground App", "RTSS Shared Memory",
                    $"{snap.Fps.Value}", "FPS",
                    new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1F7A4C"))));
            }

            BuildSecondaryGrid(cards);
            UpdateOverlayPreview(snap);
        }

        private Border BuildCoreCard(CoreMetric core, double tjMax, bool compact)
        {
            SolidColorBrush accent = ThermalColorHelper.GetDashboardBrush(core.TemperatureC, tjMax);
            double ratio = Math.Max(0.02, Math.Min(1.0, core.TemperatureC / Math.Max(tjMax, 50)));

            Border card = new Border
            {
                Background = Brushes.White,
                CornerRadius = new CornerRadius(11),
                BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E2E8F0")),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(compact ? 12 : 16, compact ? 11 : 14, compact ? 12 : 16, compact ? 10 : 13),
                Margin = new Thickness(4)
            };

            StackPanel stack = new StackPanel();

            // Row 1: Label + Load %
            DockPanel topRow = new DockPanel();
            TextBlock loadTb = new TextBlock
            {
                Text = $"{Math.Round(core.LoadPct):0}%",
                FontFamily = new FontFamily("Consolas"),
                FontSize = 10.5,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0B3F7A"))
            };
            DockPanel.SetDock(loadTb, Dock.Right);
            topRow.Children.Add(loadTb);
            topRow.Children.Add(new TextBlock
            {
                Text = core.Label,
                FontSize = 10,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#7A889B"))
            });
            stack.Children.Add(topRow);

            // Row 2: Big Temp + Clock GHz
            DockPanel midRow = new DockPanel { Margin = new Thickness(0, 4, 0, 7) };
            if (core.ClockMhz > 0)
            {
                TextBlock clkTb = new TextBlock
                {
                    Text = $"{core.ClockMhz / 1000.0:0.0} GHz",
                    FontFamily = new FontFamily("Consolas"),
                    FontSize = compact ? 10.5 : 11.5,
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
                FontSize = compact ? 22 : 28,
                FontWeight = FontWeights.Bold,
                Foreground = accent
            });
            stack.Children.Add(midRow);

            // Row 3: Sleek Rounded Progress Bar (no ugly Aero green blocks!)
            Border track = new Border
            {
                Height = 5,
                CornerRadius = new CornerRadius(2.5),
                Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E8EEF5")),
                Margin = new Thickness(0, 0, 0, 7)
            };
            Grid barGrid = new Grid();
            barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(ratio, GridUnitType.Star) });
            barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(Math.Max(0.001, 1.0 - ratio), GridUnitType.Star) });
            Border fill = new Border
            {
                CornerRadius = new CornerRadius(2.5),
                Background = accent
            };
            Grid.SetColumn(fill, 0);
            barGrid.Children.Add(fill);
            track.Child = barGrid;
            stack.Children.Add(track);

            // Row 4: Min · Max
            stack.Children.Add(new TextBlock
            {
                Text = $"Min {ThermalColorHelper.FormatTemp(core.MinTempC, _settings.Unit)}  ·  Max {ThermalColorHelper.FormatTemp(core.MaxTempC, _settings.Unit)}",
                FontFamily = new FontFamily("Consolas"),
                FontSize = 9.5,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8"))
            });

            card.Child = stack;
            return card;
        }

        private Border BuildSecondaryCard(
            string badgeText, string badgeBg, string badgeFg,
            string kicker, string title, string detail,
            string bigValue, string subValue, Brush valueBrush)
        {
            Border card = new Border
            {
                Background = Brushes.White,
                CornerRadius = new CornerRadius(12),
                BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E2E8F0")),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(15, 13, 15, 13),
                Margin = new Thickness(4)
            };

            DockPanel dock = new DockPanel();
            StackPanel right = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(12, 0, 0, 0) };
            right.Children.Add(new TextBlock
            {
                Text = bigValue,
                FontFamily = new FontFamily("Consolas"),
                FontSize = 20,
                FontWeight = FontWeights.Bold,
                Foreground = valueBrush,
                HorizontalAlignment = HorizontalAlignment.Right
            });
            right.Children.Add(new TextBlock
            {
                Text = subValue,
                FontSize = 10,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B")),
                HorizontalAlignment = HorizontalAlignment.Right
            });
            DockPanel.SetDock(right, Dock.Right);
            dock.Children.Add(right);

            StackPanel leftRow = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            Border badge = new Border
            {
                Width = 38,
                Height = 38,
                CornerRadius = new CornerRadius(9),
                Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString(badgeBg)),
                Margin = new Thickness(0, 0, 11, 0)
            };
            badge.Child = new TextBlock
            {
                Text = badgeText,
                FontSize = 9.5,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString(badgeFg)),
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center
            };
            leftRow.Children.Add(badge);

            StackPanel textCol = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            textCol.Children.Add(new TextBlock
            {
                Text = kicker,
                FontSize = 9.5,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#7A889B"))
            });
            textCol.Children.Add(new TextBlock
            {
                Text = title,
                FontSize = 12.5,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                TextTrimming = TextTrimming.CharacterEllipsis,
                MaxWidth = 240
            });
            textCol.Children.Add(new TextBlock
            {
                Text = detail,
                FontSize = 10.5,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8")),
                Margin = new Thickness(0, 1, 0, 0)
            });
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
            SecondaryGrid.Margin = new Thickness(-4, 0, -4, 0);

            if (cards.Count == 0) return;
            SecondaryGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            SecondaryGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

            int rows = (cards.Count + 1) / 2;
            for (int r = 0; r < rows; r++)
            {
                SecondaryGrid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            }

            for (int i = 0; i < cards.Count; i++)
            {
                Border c = cards[i];
                int row = i / 2;
                int col = i % 2;
                Grid.SetRow(c, row);
                Grid.SetColumn(c, col);
                if (i == cards.Count - 1 && cards.Count % 2 == 1)
                {
                    Grid.SetColumnSpan(c, 2);
                }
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
                PreviewOverlayStack.Children.Add(new TextBlock
                {
                    Text = "Enable items below to preview",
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
                    PreviewOverlayStack.Children.Add(new TextBlock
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
                PreviewOverlayStack.Children.Add(row);
            }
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
            if (tempC >= 85) return "Hot";
            if (tempC >= 70) return "Warm";
            if (tempC >= 50) return "Moderate";
            return "Cool";
        }

        private void SwitchTab(string tab)
        {
            MonitorPanel.Visibility = tab == "monitor" ? Visibility.Visible : Visibility.Collapsed;
            OverlayPanel.Visibility = tab == "overlay" ? Visibility.Visible : Visibility.Collapsed;
            SysInfoPanel.Visibility = tab == "sysinfo" ? Visibility.Visible : Visibility.Collapsed;
            SettingsPanel.Visibility = tab == "settings" ? Visibility.Visible : Visibility.Collapsed;

            Brush activeBg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#2C3E52"));
            Brush mutedFg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#8FA0B5"));

            NavMonitorBtn.Background = tab == "monitor" ? activeBg : Brushes.Transparent;
            NavMonitorBtn.Foreground = tab == "monitor" ? Brushes.White : mutedFg;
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

        private void Swatch_Click(object sender, RoutedEventArgs e)
        {
            Button btn = sender as Button;
            string hex = btn != null ? Convert.ToString(btn.Tag) : "#E2E8F0";
            _settings.OverlayAutoColor = false;
            _settings.OverlayTextColorHex = hex;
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

        private void ToggleOverlay_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayVisible = !_settings.OverlayVisible;
            CommitSettings();
        }

        private void Close_Click(object sender, RoutedEventArgs e)
        {
            if (_settings.MinimizeToTray) Hide();
            else _onExitRequested();
        }

        private void CopyDebug_Click(object sender, RoutedEventArgs e)
        {
            if (_lastSnapshot != null && !string.IsNullOrEmpty(_lastSnapshot.SensorDebugReport))
            {
                Clipboard.SetText(_lastSnapshot.SensorDebugReport);
            }
        }

        private void CopySpecs_Click(object sender, RoutedEventArgs e)
        {
            if (_sysInfoMap.Count == 0) return;
            StringBuilder sb = new StringBuilder();
            foreach (var kv in _sysInfoMap)
            {
                sb.AppendLine($"{kv.Key,-22}: {kv.Value}");
            }
            Clipboard.SetText(sb.ToString());
        }

        private void ResetStats_Click(object sender, RoutedEventArgs e) => _monitor.ResetStatistics();
        private void Elevate_Click(object sender, RoutedEventArgs e) => App.RestartAsAdministrator();

        private void InstallPawnIo_Click(object sender, RoutedEventArgs e)
        {
            const string releasesUrl = "https://github.com/namazso/PawnIO.Setup/releases";
            string localSetup = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "PawnIO_setup.exe");

            try
            {
                if (File.Exists(localSetup))
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = localSetup,
                        UseShellExecute = true,
                        Verb = "runas"
                    });
                }
                else
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = releasesUrl,
                        UseShellExecute = true
                    });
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

        private void ShowMonitorTab_Click(object sender, RoutedEventArgs e) => SwitchTab("monitor");
        private void ShowOverlayTab_Click(object sender, RoutedEventArgs e) => SwitchTab("overlay");
        private void ShowSysInfoTab_Click(object sender, RoutedEventArgs e) => SwitchTab("sysinfo");
        private void ShowSettingsTab_Click(object sender, RoutedEventArgs e) => SwitchTab("settings");
    }
}