using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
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
        private bool _loadingSettingsUi;

        public DashboardWindow(
            AppSettings settings,
            HardwareMonitorService monitor,
            SystemInfoService sysInfo,
            OverlayWindow overlay,
            Action<AppSettings> onSettingsChanged,
            Action onExitRequested)
        {
            InitializeComponent();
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
                UnitFahrenheitBox.IsChecked = _settings.Unit == TemperatureUnit.Fahrenheit;
                ShowOverlayBox.IsChecked = _settings.OverlayVisible;
                BarLayoutBox.IsChecked = _settings.OverlayLayout == OverlayLayoutMode.SingleLineBar;
                ClickThroughBox.IsChecked = _settings.OverlayClickThrough;
                OvCpuTempBox.IsChecked = _settings.OverlayShowCpuTemp;
                OvCpuUsageBox.IsChecked = _settings.OverlayShowCpuUsage;
                OvCpuClockBox.IsChecked = _settings.OverlayShowCpuClock;
                OvCpuPowerBox.IsChecked = _settings.OverlayShowCpuPower;
                OvGpuTempBox.IsChecked = _settings.OverlayShowGpuTemp;
                OvGpuUsageBox.IsChecked = _settings.OverlayShowGpuUsage;
                OvRamBox.IsChecked = _settings.OverlayShowRam;
                OvBatteryBox.IsChecked = _settings.OverlayShowBattery;
                OvFpsBox.IsChecked = _settings.ShowFpsInOverlay;
            }
            finally
            {
                _loadingSettingsUi = false;
            }
        }

        private async void LoadSystemInfoAsync()
        {
            try
            {
                Dictionary<string, string> info = await _sysInfo.CollectAsync();
                StringBuilder sb = new StringBuilder();
                foreach (var kv in info)
                {
                    sb.AppendLine($"{kv.Key,-22}: {kv.Value}");
                }
                SysInfoText.Text = sb.ToString();
            }
            catch
            {
                SysInfoText.Text = "System information unavailable.";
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
            CpuSubText.Text = snap.Cores.Count > 0
                ? $"{snap.Cores.Count} CPU sensor(s) active"
                : "No per-core temperature sensors returned — check banner above";

            PkgTempText.Text = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.FormatTemp(snap.CpuPackageTempC.Value, _settings.Unit)
                : "--";
            PkgTempText.Foreground = snap.CpuPackageTempC.HasValue
                ? ThermalColorHelper.GetDashboardBrush(snap.CpuPackageTempC.Value, tjMax)
                : Brushes.SlateGray;

            CpuClockText.Text = snap.CpuClockGhz.HasValue ? $"{snap.CpuClockGhz.Value:0.0} GHz" : "-- GHz";
            PowerText.Text = snap.CpuPowerW.HasValue ? $"{Math.Round(snap.CpuPowerW.Value):0}W" : "--";
            TjMaxText.Text = snap.TjMaxC.HasValue ? ThermalColorHelper.FormatTemp(snap.TjMaxC.Value, _settings.Unit) : "--";
            LoadText.Text = snap.CpuLoadPct.HasValue ? $"{Math.Round(snap.CpuLoadPct.Value):0}%" : "--";

            // Core Grid
            CoreGrid.Columns = snap.Cores.Count > 4 ? 4 : Math.Max(1, Math.Min(2, snap.Cores.Count));
            CoreGrid.Children.Clear();
            foreach (CoreMetric core in snap.Cores)
            {
                SolidColorBrush accent = ThermalColorHelper.GetDashboardBrush(core.TemperatureC, tjMax);
                double pct = Math.Max(0, Math.Min(100, (core.TemperatureC / Math.Max(tjMax, 50)) * 100));

                Border card = new Border
                {
                    Background = Brushes.White,
                    CornerRadius = new CornerRadius(10),
                    BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E2E8F0")),
                    BorderThickness = new Thickness(1),
                    Padding = new Thickness(12),
                    Margin = new Thickness(3)
                };

                StackPanel stack = new StackPanel();
                stack.Children.Add(new TextBlock
                {
                    Text = core.Label,
                    FontSize = 10,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"))
                });
                stack.Children.Add(new TextBlock
                {
                    Text = ThermalColorHelper.FormatTemp(core.TemperatureC, _settings.Unit),
                    FontSize = snap.Cores.Count > 4 ? 20 : 26,
                    FontWeight = FontWeights.Bold,
                    Foreground = accent,
                    Margin = new Thickness(0, 3, 0, 5)
                });
                stack.Children.Add(new ProgressBar
                {
                    Height = 4,
                    Minimum = 0,
                    Maximum = 100,
                    Value = pct,
                    Foreground = accent,
                    Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E2E8F0")),
                    BorderThickness = new Thickness(0)
                });
                string extra = core.ClockMhz > 0 ? $" · {core.ClockMhz / 1000.0:0.0} GHz" : "";
                stack.Children.Add(new TextBlock
                {
                    Text = $"Min {ThermalColorHelper.FormatTemp(core.MinTempC, _settings.Unit)} · Max {ThermalColorHelper.FormatTemp(core.MaxTempC, _settings.Unit)}{extra}",
                    FontSize = 9.5,
                    Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8")),
                    Margin = new Thickness(0, 5, 0, 0)
                });

                card.Child = stack;
                CoreGrid.Children.Add(card);
            }

            // Secondary Cards (GPU, RAM, Battery, FPS)
            SecondaryGrid.Children.Clear();
            foreach (GpuMetric gpu in snap.Gpus)
            {
                string gpuTemp = gpu.TemperatureC.HasValue ? ThermalColorHelper.FormatTemp(gpu.TemperatureC.Value, _settings.Unit) : "--";
                string gpuDetail = $"{(gpu.LoadPct.HasValue ? gpu.LoadPct.Value.ToString("0") + "%" : "--")} · {(gpu.ClockMhz.HasValue ? gpu.ClockMhz.Value.ToString("0") + " MHz" : "--")} · {(gpu.PowerW.HasValue ? gpu.PowerW.Value.ToString("0") + "W" : "--")}";
                SecondaryGrid.Children.Add(BuildMetricCard(gpu.IsDiscrete ? "DISCRETE GPU" : "INTEGRATED GPU", gpu.Name, gpuTemp, gpuDetail));
            }

            if (snap.MemoryUsedGb.HasValue || snap.MemoryTotalGb.HasValue)
            {
                string ramVal = snap.MemoryLoadPct.HasValue ? $"{snap.MemoryLoadPct.Value:0}%" : "--";
                string ramSub = snap.MemoryUsedGb.HasValue && snap.MemoryTotalGb.HasValue
                    ? $"{snap.MemoryUsedGb.Value:0.0} / {snap.MemoryTotalGb.Value:0.0} GB in use"
                    : "System RAM";
                SecondaryGrid.Children.Add(BuildMetricCard("SYSTEM MEMORY", ramSub, ramVal, "Win32 Memory Status"));
            }

            if (snap.Battery != null && snap.Battery.IsPresent)
            {
                string state = snap.Battery.IsCharging ? "Charging on AC" : "Discharging";
                SecondaryGrid.Children.Add(BuildMetricCard("BATTERY", state, $"{snap.Battery.Percent}%", "GetSystemPowerStatus"));
            }

            if (snap.Fps.HasValue)
            {
                SecondaryGrid.Children.Add(BuildMetricCard("GAME FPS", "RTSS Shared Memory", $"{snap.Fps.Value} FPS", "Read-only MMF"));
            }
        }

        private Border BuildMetricCard(string kicker, string title, string bigValue, string detail)
        {
            Border card = new Border
            {
                Background = Brushes.White,
                CornerRadius = new CornerRadius(10),
                BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E2E8F0")),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(14),
                Margin = new Thickness(3)
            };

            DockPanel dock = new DockPanel();
            TextBlock valueBlock = new TextBlock
            {
                Text = bigValue,
                FontSize = 19,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                VerticalAlignment = VerticalAlignment.Center,
                Margin = new Thickness(12, 0, 0, 0)
            };
            DockPanel.SetDock(valueBlock, Dock.Right);
            dock.Children.Add(valueBlock);

            StackPanel left = new StackPanel();
            left.Children.Add(new TextBlock
            {
                Text = kicker,
                FontSize = 9.5,
                FontWeight = FontWeights.SemiBold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"))
            });
            left.Children.Add(new TextBlock
            {
                Text = title,
                FontSize = 12.5,
                FontWeight = FontWeights.SemiBold,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0E1D30")),
                TextTrimming = TextTrimming.CharacterEllipsis
            });
            left.Children.Add(new TextBlock
            {
                Text = detail,
                FontSize = 10.5,
                Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8")),
                Margin = new Thickness(0, 2, 0, 0)
            });

            dock.Children.Add(left);
            card.Child = dock;
            return card;
        }

        private void SwitchTab(string tab)
        {
            MonitorPanel.Visibility = tab == "monitor" ? Visibility.Visible : Visibility.Collapsed;
            SysInfoPanel.Visibility = tab == "sysinfo" ? Visibility.Visible : Visibility.Collapsed;
            SettingsPanel.Visibility = tab == "settings" ? Visibility.Visible : Visibility.Collapsed;

            Brush activeBg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#2B3E54"));
            Brush mutedFg = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8"));

            NavMonitorBtn.Background = tab == "monitor" ? activeBg : Brushes.Transparent;
            NavMonitorBtn.Foreground = tab == "monitor" ? Brushes.White : mutedFg;
            NavSysInfoBtn.Background = tab == "sysinfo" ? activeBg : Brushes.Transparent;
            NavSysInfoBtn.Foreground = tab == "sysinfo" ? Brushes.White : mutedFg;
            NavSettingsBtn.Background = tab == "settings" ? activeBg : Brushes.Transparent;
            NavSettingsBtn.Foreground = tab == "settings" ? Brushes.White : mutedFg;
        }

        private void SettingsControl_Changed(object sender, RoutedEventArgs e)
        {
            if (_loadingSettingsUi) return;

            _settings.Unit = UnitFahrenheitBox.IsChecked == true ? TemperatureUnit.Fahrenheit : TemperatureUnit.Celsius;
            _settings.OverlayVisible = ShowOverlayBox.IsChecked == true;
            _settings.OverlayLayout = BarLayoutBox.IsChecked == true ? OverlayLayoutMode.SingleLineBar : OverlayLayoutMode.Stacked;
            _settings.OverlayClickThrough = ClickThroughBox.IsChecked == true;
            _settings.OverlayShowCpuTemp = OvCpuTempBox.IsChecked == true;
            _settings.OverlayShowCpuUsage = OvCpuUsageBox.IsChecked == true;
            _settings.OverlayShowCpuClock = OvCpuClockBox.IsChecked == true;
            _settings.OverlayShowCpuPower = OvCpuPowerBox.IsChecked == true;
            _settings.OverlayShowGpuTemp = OvGpuTempBox.IsChecked == true;
            _settings.OverlayShowGpuUsage = OvGpuUsageBox.IsChecked == true;
            _settings.OverlayShowRam = OvRamBox.IsChecked == true;
            _settings.OverlayShowBattery = OvBatteryBox.IsChecked == true;
            _settings.ShowFpsInOverlay = OvFpsBox.IsChecked == true;

            if (_settings.OverlayVisible) _overlay.Show();
            else _overlay.Hide();

            _onSettingsChanged(_settings);
        }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.ClickCount == 1) DragMove();
        }

        private void Minimize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;

        private void ToggleOverlay_Click(object sender, RoutedEventArgs e)
        {
            _settings.OverlayVisible = !_settings.OverlayVisible;
            if (_settings.OverlayVisible) _overlay.Show();
            else _overlay.Hide();
            _onSettingsChanged(_settings);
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
            if (!string.IsNullOrEmpty(SysInfoText.Text))
            {
                Clipboard.SetText(SysInfoText.Text);
            }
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
        private void ShowSysInfoTab_Click(object sender, RoutedEventArgs e) => SwitchTab("sysinfo");
        private void ShowSettingsTab_Click(object sender, RoutedEventArgs e) => SwitchTab("settings");
    }
}