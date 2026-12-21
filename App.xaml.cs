using System;
using System.Diagnostics;
using System.Security.Principal;
using System.Windows;
using CorePulse.Models;
using CorePulse.Services;
using CorePulse.Views;
using WpfApp = System.Windows.Application;
using WpfMessageBox = System.Windows.MessageBox;

namespace CorePulse
{
    public partial class App : WpfApp
    {
        private SettingsService _settingsService;
        private HardwareMonitorService _monitorService;
        private SystemInfoService _systemInfoService;
        private TrayIconService _trayService;
        private DashboardWindow _dashboard;
        private OverlayWindow _overlay;
        private AppSettings _settings;

        protected override void OnStartup(StartupEventArgs e)
        {
            base.OnStartup(e);

            DispatcherUnhandledException += OnUnhandledException;
            AppDomain.CurrentDomain.UnhandledException += (s, args) => Cleanup();

            _settingsService = new SettingsService();
            _settings = _settingsService.Load();

            _monitorService = new HardwareMonitorService();
            _systemInfoService = new SystemInfoService();

            _overlay = new OverlayWindow(_settings, OnSettingsChanged);
            _dashboard = new DashboardWindow(
                _settings,
                _monitorService,
                _systemInfoService,
                _overlay,
                OnSettingsChanged,
                RequestShutdown);

            _trayService = new TrayIconService(
                ShowDashboard,
                ToggleOverlay,
                UnlockOverlayClickThrough,
                ResetStats,
                RequestShutdown);

            _monitorService.SnapshotUpdated += OnSnapshotUpdated;
            _monitorService.Start(_settings.PollingIntervalMs);

            _dashboard.Show();
            if (_settings.OverlayVisible)
            {
                _overlay.Show();
            }
        }

        public static bool IsAdministrator()
        {
            try
            {
                using (WindowsIdentity identity = WindowsIdentity.GetCurrent())
                {
                    WindowsPrincipal principal = new WindowsPrincipal(identity);
                    return principal.IsInRole(WindowsBuiltInRole.Administrator);
                }
            }
            catch
            {
                return false;
            }
        }

        public static void RestartAsAdministrator()
        {
            try
            {
                ProcessStartInfo info = new ProcessStartInfo
                {
                    FileName = Process.GetCurrentProcess().MainModule.FileName,
                    UseShellExecute = true,
                    Verb = "runas"
                };
                Process.Start(info);
                WpfApp.Current.Shutdown();
            }
            catch
            {
                // User cancelled UAC prompt
            }
        }

        private void OnSnapshotUpdated(HardwareSnapshot snapshot)
        {
            _dashboard?.UpdateSnapshot(snapshot);
            _overlay?.UpdateSnapshot(snapshot);
            _trayService?.UpdateTooltip(snapshot, _settings);
        }

        private void OnSettingsChanged(AppSettings updated)
        {
            _settings = updated;
            _settingsService.Save(updated);
            _monitorService.UpdateInterval(updated.PollingIntervalMs);
            _overlay.ApplySettings(updated);
            _dashboard.ApplySettings(updated);
        }

        private void ShowDashboard()
        {
            if (!_dashboard.IsVisible)
            {
                _dashboard.Show();
            }
            if (_dashboard.WindowState == WindowState.Minimized)
            {
                _dashboard.WindowState = WindowState.Normal;
            }
            _dashboard.Activate();
        }

        private void ToggleOverlay()
        {
            _settings.OverlayVisible = !_settings.OverlayVisible;
            if (_settings.OverlayVisible)
            {
                _overlay.Show();
            }
            else
            {
                _overlay.Hide();
            }
            _settingsService.Save(_settings);
        }

        private void UnlockOverlayClickThrough()
        {
            _settings.OverlayClickThrough = false;
            _overlay.ApplySettings(_settings);
            _dashboard.ApplySettings(_settings);
            _settingsService.Save(_settings);
        }

        private void ResetStats()
        {
            _monitorService?.ResetStatistics();
        }

        private void RequestShutdown()
        {
            Cleanup();
            Shutdown();
        }

        private void Cleanup()
        {
            if (_settingsService != null && _settings != null)
            {
                _settingsService.Save(_settings);
            }
            _trayService?.Dispose();
            _monitorService?.Dispose();
            _trayService = null;
            _monitorService = null;
        }

        private void OnUnhandledException(object sender, System.Windows.Threading.DispatcherUnhandledExceptionEventArgs e)
        {
            WpfMessageBox.Show(
                "An unexpected error occurred:\n" + e.Exception.Message,
                "CorePulse",
                MessageBoxButton.OK,
                MessageBoxImage.Warning);
            e.Handled = true;
        }

        protected override void OnExit(ExitEventArgs e)
        {
            Cleanup();
            base.OnExit(e);
        }
    }
}