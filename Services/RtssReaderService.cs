using System;
using System.IO.MemoryMappedFiles;

namespace CorePulse.Services
{
    public sealed class RtssReaderService
    {
        private const string SharedMemoryName = "RTSSSharedMemoryV2";
        private const uint Signature = 0x52545353; // "RTSS"

        public int? TryReadForegroundFps()
        {
            try
            {
                using (MemoryMappedFile mmf = MemoryMappedFile.OpenExisting(
                    SharedMemoryName,
                    MemoryMappedFileRights.Read))
                using (MemoryMappedViewAccessor accessor = mmf.CreateViewAccessor(
                    0,
                    0,
                    MemoryMappedFileAccess.Read))
                {
                    uint sig = accessor.ReadUInt32(0);
                    if (sig != Signature) return null;

                    uint version = accessor.ReadUInt32(4);
                    if (version < 0x00020000) return null;

                    uint appEntrySize = accessor.ReadUInt32(8);
                    uint appArrOffset = accessor.ReadUInt32(12);
                    uint appArrSize = accessor.ReadUInt32(16);

                    for (uint i = 0; i < appArrSize; i++)
                    {
                        long entryOffset = appArrOffset + (i * appEntrySize);
                        uint pid = accessor.ReadUInt32(entryOffset);
                        if (pid == 0) continue;

                        uint statFrameTime = accessor.ReadUInt32(entryOffset + 276);
                        if (statFrameTime > 0)
                        {
                            double fps = 1000000.0 / statFrameTime;
                            if (fps >= 1 && fps <= 999)
                            {
                                return (int)Math.Round(fps);
                            }
                        }
                    }
                }
            }
            catch
            {
                // RTSS not running or shared memory unavailable
            }

            return null;
        }
    }
}