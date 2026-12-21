using System;
using System.Drawing;
using CorePulse.Helpers;
using CorePulse.Models;
using WinForms = System.Windows.Forms;

namespace CorePulse.Services
{
    public sealed class TrayIconService : IDisposable
    {
        private readonly WinForms.NotifyIcon _notifyIcon;

        public TrayIconService(
            Action onOpenDashboard,
            Action onToggleOverlay,
            Action onUnlockOverlay,
            Action onResetStats,
            Action onExit)
        {
            WinForms.ContextMenuStrip menu = new WinForms.ContextMenuStrip();
            menu.Items.Add("Open Dashboard", null, (s, e) => onOpenDashboard?.Invoke());
            menu.Items.Add("Toggle Overlay", null, (s, e) => onToggleOverlay?.Invoke());
            menu.Items.Add("Unlock Click-Through", null, (s, e) => onUnlockOverlay?.Invoke());
            menu.Items.Add("Reset Min/Max/Avg", null, (s, e) => onResetStats?.Invoke());
            menu.Items.Add(new WinForms.ToolStripSeparator());
            menu.Items.Add("Exit CorePulse", null, (s, e) => onExit?.Invoke());

            _notifyIcon = new WinForms.NotifyIcon
            {
                Icon = SystemIcons.Information,
                Text = "CorePulse Hardware Monitor",
                ContextMenuStrip = menu,
                Visible = true
            };
            _notifyIcon.DoubleClick += (s, e) => onOpenDashboard?.Invoke();
        }

        public void UpdateTooltip(HardwareSnapshot snapshot, AppSettings settings)
        {
            if (snapshot?.CpuPackageTempC == null) return;
            string temp = ThermalColorHelper.FormatTemp(snapshot.CpuPackageTempC.Value, settings.Unit);
            string text = $"CorePulse · CPU {temp}";
            _notifyIcon.Text = text.Length > 63 ? text.Substring(0, 63) : text;
        }

        public void Dispose()
        {
            _notifyIcon.Visible = false;
            _notifyIcon.Dispose();
        }
    }
}