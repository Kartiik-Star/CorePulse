import { useState } from 'react';
import { Cpu, Download, ExternalLink, Laptop, Monitor, ShieldCheck, Terminal, Wrench } from 'lucide-react';
import type { HardwarePresetId } from '../types';
import { InstallerStudioModal } from './InstallerStudioModal';

interface DownloadsViewProps {
  onSelectPreset: (presetId: HardwarePresetId) => void;
  isNativeDesktop?: boolean;
}

const RELEASES_URL = 'https://github.com/Kartiik-Star/StatDeck/releases/latest';

interface PlatformCard {
  id: string;
  title: string;
  subtitle: string;
  packageFormat: string;
  backendApi: string;
  status: string;
  presetId: HardwarePresetId;
  icon: typeof Monitor;
}

const PLATFORMS: PlatformCard[] = [
  {
    id: 'windows',
    title: 'Windows 10 / 11',
    subtitle: 'x64 · Desktop & Laptop',
    packageFormat: 'Windows-Setup.exe · Portable.exe · IT.msi',
    backendApi: 'Win32 PDH · Registry · NVML · sysinfo',
    status: 'Install · Update · Repair · Portable · 2-Folder Uninstall',
    presetId: 'i7-13700k',
    icon: Monitor,
  },
  {
    id: 'macos-arm',
    title: 'macOS Apple Silicon',
    subtitle: 'M1 / M2 / M3 / M4 · macOS 13+',
    packageFormat: 'macOS-AppleSilicon.dmg · Portable.zip',
    backendApi: 'sysinfo · IOKit / SMC read-only',
    status: 'v0.3 Native ARM64 + Portable',
    presetId: 'apple-m4-pro',
    icon: Laptop,
  },
  {
    id: 'macos-intel',
    title: 'macOS Intel',
    subtitle: 'x86_64 MacBook & iMac · macOS 12+',
    packageFormat: 'macOS-Intel.dmg · Portable.zip',
    backendApi: 'sysinfo · AppleSMC / IOKit read-only',
    status: 'v0.3 Native x86_64 + Portable',
    presetId: 'mac-intel-i9',
    icon: Cpu,
  },
  {
    id: 'linux',
    title: 'Linux (All Distros)',
    subtitle: 'Ubuntu · Fedora · Arch · SteamOS',
    packageFormat: 'Linux-Portable.AppImage · .deb · .rpm',
    backendApi: 'sysfs hwmon · NVML · /proc · sysinfo',
    status: 'v0.3 Portable AppImage + Native Packages',
    presetId: 'linux-7950x',
    icon: Terminal,
  },
];

export function DownloadsView({ onSelectPreset, isNativeDesktop = false }: DownloadsViewProps) {
  const [setupOpen, setSetupOpen] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold text-[#0E1D30]">Cross-Platform v0.3 Release Hub</h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">
            One unified app built for Windows 10/11, macOS (Apple Silicon &amp; Intel), and Linux with read-only anti-cheat safety by default.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="https://kartiik-star.github.io/StatDeck-Skins/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-[12px] font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Skins Gallery
            <ExternalLink className="w-3 h-3 opacity-75" aria-hidden="true" />
          </a>
          <a
            href="https://github.com/Kartiik-Star/StatDeck"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-[12px] font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            GitHub Repo
            <ExternalLink className="w-3 h-3 opacity-75" aria-hidden="true" />
          </a>
          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{ backgroundColor: 'var(--cp-accent, #1652A8)' }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-[12px] font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            GitHub Releases
            <ExternalLink className="w-3 h-3 opacity-80" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Anti-Cheat & FH6 Safety Architecture */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#1F7A4C] font-bold text-[14px]">
          <ShieldCheck className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
          <span>Built to Stay Safe Around Anti-Cheat Games (Including Forza Horizon 6)</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[12px] text-[#334155]">
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
            <div className="font-bold text-[#0E1D30]">Zero Injection or Hooks</div>
            <p className="text-[#5B6B7F] leading-relaxed">
              No DLL injection into game processes, no DirectX/Vulkan Present hooks, and no game memory reading.
            </p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
            <div className="font-bold text-[#0E1D30]">External or Phone HUD</div>
            <p className="text-[#5B6B7F] leading-relaxed">
              Use a borderless always-on-top desktop bar for windowed games, or open the LAN companion HUD on a second monitor or phone.
            </p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
            <div className="font-bold text-[#0E1D30]">Hardware Writes Locked</div>
            <p className="text-[#5B6B7F] leading-relaxed">
              In Safe Mode, fan and overclock controls stay locked. No third-party app can guarantee publisher policy, so read-only is the default.
            </p>
          </div>
        </div>
      </section>

      {/* 4-Platform Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PLATFORMS.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.id} className="bg-white rounded-xl border border-[#DCE3EC] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      style={{ backgroundColor: 'var(--cp-accent-soft, #E9F1FC)', color: 'var(--cp-accent, #1652A8)' }}
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    >
                      <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-[14.5px] font-bold text-[#0E1D30]">{p.title}</h3>
                      <p className="text-[11.5px] text-[#64748B]">{p.subtitle}</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-1 text-[12px] pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#64748B]">Package</span>
                    <span className="font-mono text-[11px] text-[#0E1D30] text-right">{p.packageFormat}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#64748B]">Sensor API</span>
                    <span className="font-mono text-[11px] text-[#0B3F7A] text-right">{p.backendApi}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EEF2F6]">
                <span className="text-[11px] text-[#64748B]">{p.status}</span>
                {!isNativeDesktop && (
                  <button
                    type="button"
                    onClick={() => onSelectPreset(p.presetId)}
                    className="px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#E9EEF5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Preview in Studio
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Built-in Safe Overlay vs External RTSS */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-3">
        <h3 className="text-[14px] font-bold text-[#0E1D30]">Built-In Safe Overlay vs External RTSS — What You Need</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-[12px]">
          <div className="rounded-lg bg-emerald-50/60 border border-emerald-200 p-4 space-y-1.5">
            <div className="font-bold text-[#0E1D30]">Built-In Safe Desktop Overlay (Included · Recommended)</div>
            <p className="text-[#475569] leading-relaxed">
              No external download needed. Displays FPS, 1% / 0.1% lows, hotspot, voltage, power, and bottleneck as a borderless desktop bar or second-screen / phone LAN HUD — with zero DLL injection and zero game hooks.
            </p>
          </div>
          <div className="rounded-lg bg-amber-50/60 border border-amber-200 p-4 space-y-1.5">
            <div className="font-bold text-[#0E1D30]">External RTSS Hook (Optional Separate Download)</div>
            <p className="text-[#475569] leading-relaxed">
              RivaTuner Statistics Server (RTSS) cannot be legally bundled inside StatDeck. Download it separately from Guru3D only if you want exclusive-fullscreen DirectX/Vulkan hooks. Note: hooked overlays carry higher risk in strict anti-cheat games.
            </p>
          </div>
        </div>
      </section>

      {/* 2-Folder Install, Repair & Complete Uninstall */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-3 text-[12px] text-[#475569]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-[#0E1D30]">Install, Update, Repair &amp; Complete Uninstall (2 Folders Only)</h3>
            <span className="text-[11px] font-semibold text-[#1F7A4C]">Custom modern theme · Auto version-check update prompt · Zero leftovers</span>
          </div>
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            style={{ backgroundColor: 'var(--cp-accent, #1652A8)' }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-[12px] font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
            Open Custom Setup &amp; Update UI
          </button>
        </div>
        <p className="leading-relaxed">
          StatDeck v0.3 strictly uses <strong>2 folders only</strong> on every operating system — one for the app binary and one for your local settings/data. Re-running Setup automatically compares versions: if the installer is newer it asks <strong>“Should StatDeck update?”</strong> (preserving your settings), same version offers <strong>Repair / Reinstall</strong> or <strong>Uninstall</strong>, and older installers warn before downgrading. Uninstalling always asks whether to <strong>Remove Everything</strong> (both folders, shortcuts, and registry keys) or keep your settings.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
            <div className="font-bold text-[#0E1D30]">Windows (Setup · Portable · IT MSI)</div>
            <div className="font-mono text-[10.5px] text-[#0B3F7A] break-all">1. C:\Program Files\StatDeck</div>
            <div className="font-mono text-[10.5px] text-[#0B3F7A] break-all">2. %LOCALAPPDATA%\io.github.kartiikstar.statdeck</div>
            <div className="text-[11px] text-[#64748B] pt-1">
              Helper: <span className="font-mono">StatDeck-v0.3-Windows-Repair-Uninstall.ps1</span>
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
            <div className="font-bold text-[#0E1D30]">macOS (DMG &amp; Portable ZIP)</div>
            <div className="font-mono text-[10.5px] text-[#0B3F7A] break-all">1. /Applications/StatDeck.app</div>
            <div className="font-mono text-[10.5px] text-[#0B3F7A] break-all">2. ~/Library/Application Support/io.github.kartiikstar.statdeck</div>
            <div className="text-[11px] text-[#64748B] pt-1">
              Helper: <span className="font-mono">StatDeck-v0.3-macOS-Uninstall.sh</span>
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
            <div className="font-bold text-[#0E1D30]">Linux (AppImage · .deb · .rpm)</div>
            <div className="font-mono text-[10.5px] text-[#0B3F7A] break-all">1. /usr/bin/statdeck (or Portable.AppImage)</div>
            <div className="font-mono text-[10.5px] text-[#0B3F7A] break-all">2. ~/.local/share/io.github.kartiikstar.statdeck</div>
            <div className="text-[11px] text-[#64748B] pt-1">
              Helper: <span className="font-mono">StatDeck-v0.3-Linux-Uninstall.sh</span>
            </div>
          </div>
        </div>
      </section>

      {/* Honest Architecture Note */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-2 text-[12px] text-[#475569]">
        <h3 className="text-[13.5px] font-bold text-[#0E1D30]">v0.3 Native Desktop Architecture (Tauri 2 + Rust)</h3>
        <p className="leading-relaxed">
          StatDeck v0.3 runs on a native <strong>Tauri 2 + Rust</strong> desktop engine built separately for{' '}
          <strong>Windows 10/11 (Setup, Portable &amp; IT MSI), macOS Apple Silicon (DMG &amp; Portable ZIP), macOS Intel (DMG &amp; Portable ZIP), and Linux (Portable AppImage, .deb &amp; .rpm)</strong>. It uses zero PowerShell loops and direct Win32/OS read-only sensors for instant startup even on older dual-core PCs, plus a native error dialog and <span className="font-mono">SHA256SUMS.txt</span> on every release.
        </p>
      </section>

      {/* Code Signing / SignPath Status & Privacy Guarantee */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-[12px] text-[#475569]">
        <div className="space-y-1.5">
          <h3 className="text-[13.5px] font-bold text-[#0E1D30]">Code Signing Status (SignPath Foundation)</h3>
          <p className="leading-relaxed">
            StatDeck applied to <strong>SignPath Foundation</strong> for free open-source code signing, but the first application was declined because the project is brand-new and does not yet have enough active users. Once the community grows, the project will <strong>re-apply</strong>. In the meantime, always verify the published SHA-256 checksum on GitHub Releases before running unsigned builds.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="text-[13.5px] font-bold text-[#0E1D30]">Zero Data Collection · Built by a Tech Lover</h3>
          <p className="leading-relaxed">
            <strong>I do not collect any data</strong> — no telemetry, no analytics, no ads, and no accounts. Everything stays strictly on your own device. This browser site is strictly for demo &amp; preview purposes, and I am just a tech lover building free, open-source software (MIT) to make people&apos;s lives easier.
          </p>
        </div>
      </section>

      {/* Community Support & GitHub Star Banner */}
      <section className="rounded-xl border border-[#C9DDF8] bg-[#F0F6FE] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h3 className="text-[14px] font-bold text-[#0E1D30]">Enjoying StatDeck? Share It &amp; Give It a Star!</h3>
          <p className="text-[12px] text-[#475569] leading-relaxed">
            Sharing this project and starring it on GitHub helps real people discover it, helps StatDeck qualify for free <strong>SignPath code signing</strong>, and supports ongoing improvements across Windows, macOS, and Linux.
          </p>
        </div>
        <a
          href="https://github.com/Kartiik-Star/StatDeck"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0E1D30] text-white text-[12px] font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          Star on GitHub
        </a>
      </section>

      <InstallerStudioModal open={setupOpen} onClose={() => setSetupOpen(false)} />
    </div>
  );
}
