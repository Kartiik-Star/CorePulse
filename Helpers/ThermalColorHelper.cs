using System;
using System.Windows.Media;
using CorePulse.Models;

namespace CorePulse.Helpers
{
    public static class ThermalColorHelper
    {
        public static string FormatTemp(double tempC, TemperatureUnit unit)
        {
            if (unit == TemperatureUnit.Fahrenheit)
            {
                double f = (tempC * 9.0 / 5.0) + 32.0;
                return $"{Math.Round(f):0}°F";
            }
            return $"{Math.Round(tempC):0}°C";
        }

        public static SolidColorBrush GetDashboardBrush(double tempC, double tjMaxC)
        {
            double ratio = tjMaxC > 0 ? tempC / tjMaxC : tempC / 100.0;
            if (tempC >= tjMaxC - 10 || ratio >= 0.90)
                return CreateFrozen("#B91C1C"); // Crimson
            if (tempC >= 70 || ratio >= 0.72)
                return CreateFrozen("#B45309"); // Amber
            if (tempC >= 50 || ratio >= 0.52)
                return CreateFrozen("#0B3F7A"); // Cobalt Navy
            return CreateFrozen("#1F7A4C");     // Emerald
        }

        public static SolidColorBrush GetOverlayBrush(double tempC, double tjMaxC, bool autoColor, string customHex)
        {
            if (!autoColor)
            {
                try
                {
                    return CreateFrozen(customHex);
                }
                catch
                {
                    return Brushes.White;
                }
            }

            if (tempC >= tjMaxC - 10) return CreateFrozen("#F87171");
            if (tempC >= 70) return CreateFrozen("#FBBF24");
            if (tempC >= 50) return CreateFrozen("#60A5FA");
            return CreateFrozen("#34D399");
        }

        private static SolidColorBrush CreateFrozen(string hex)
        {
            Color color = (Color)ColorConverter.ConvertFromString(hex);
            SolidColorBrush brush = new SolidColorBrush(color);
            brush.Freeze();
            return brush;
        }
    }
}