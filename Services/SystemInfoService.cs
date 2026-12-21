using System;
using System.Collections.Generic;
using System.Management;
using System.Threading.Tasks;

namespace CorePulse.Services
{
    public sealed class SystemInfoService
    {
        public Task<Dictionary<string, string>> CollectAsync()
        {
            return Task.Run(() =>
            {
                var info = new Dictionary<string, string>();
                info["Operating System"] = QueryFirst("SELECT Caption, BuildNumber FROM Win32_OperatingSystem",
                    obj => $"{obj["Caption"]} (Build {obj["BuildNumber"]})");
                info["Processor"] = QueryFirst("SELECT Name, NumberOfCores, NumberOfLogicalProcessors FROM Win32_Processor",
                    obj => $"{obj["Name"]} · {obj["NumberOfCores"]}C/{obj["NumberOfLogicalProcessors"]}T");
                info["Motherboard"] = QueryFirst("SELECT Manufacturer, Product FROM Win32_BaseBoard",
                    obj => $"{obj["Manufacturer"]} {obj["Product"]}");
                info["BIOS Version"] = QueryFirst("SELECT SMBIOSBIOSVersion FROM Win32_BIOS",
                    obj => Convert.ToString(obj["SMBIOSBIOSVersion"]));
                info["Sensor Backend"] = "LibreHardwareMonitorLib 0.9.6 (PawnIO x64)";
                info["Elevation"] = App.IsAdministrator() ? "Administrator" : "Standard User";
                return info;
            });
        }

        private string QueryFirst(string wql, Func<ManagementObject, string> formatter)
        {
            try
            {
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(wql))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        return formatter(obj).Trim();
                    }
                }
            }
            catch
            {
                // WMI unavailable
            }
            return "Unavailable";
        }
    }
}