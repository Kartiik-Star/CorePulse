using System;
using System.IO;
using System.Runtime.Serialization.Json;
using CorePulse.Models;

namespace CorePulse.Services
{
    public sealed class SettingsService
    {
        private readonly string _filePath;

        public SettingsService()
        {
            // Portable mode: save settings.json right next to CorePulse.exe
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            Directory.CreateDirectory(dir);
            _filePath = Path.Combine(dir, "settings.json");
        }

        public AppSettings Load()
        {
            try
            {
                if (!File.Exists(_filePath))
                {
                    return new AppSettings();
                }

                DataContractJsonSerializer serializer = new DataContractJsonSerializer(typeof(AppSettings));
                using (FileStream fs = File.OpenRead(_filePath))
                {
                    AppSettings loaded = serializer.ReadObject(fs) as AppSettings;
                    return loaded ?? new AppSettings();
                }
            }
            catch
            {
                return new AppSettings();
            }
        }

        public void Save(AppSettings settings)
        {
            try
            {
                DataContractJsonSerializer serializer = new DataContractJsonSerializer(typeof(AppSettings));
                using (FileStream fs = File.Create(_filePath))
                {
                    serializer.WriteObject(fs, settings);
                }
            }
            catch
            {
                // Non-fatal persistence warning
            }
        }
    }
}