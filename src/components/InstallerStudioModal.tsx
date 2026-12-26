import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  FolderCheck,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { evaluateInstallDecision, type NativeInstallInfo } from '../utils/installerState';
import { fetchNativeInstallInfo } from '../utils/nativeTelemetry';

interface InstallerStudioModalProps {
  open: boolean;
  onClose: () => void;
}

type ScenarioId = 'update' | 'repair' | 'newer-installed' | 'fresh' | 'uninstall';

const SCENARIOS: Array<{ id: ScenarioId; label: string; installedVer: string | null }> = [
  { id: 'update', label: 'Update (v0.2 → v0.3)', installedVer: '0.2.0' },
  { id: 'repair', label: 'Repair (v0.3)', installedVer: '0.3.0' },
  { id: 'newer-installed', label: 'Newer Installed (v0.4)', installedVer: '0.4.0' },
  { id: 'fresh', label: 'Fresh Install', installedVer: null },
  { id: 'uninstall', label: 'Clean Uninstall', installedVer: '0.3.0' },
];

export function InstallerStudioModal({ open, onClose }: InstallerStudioModalProps) {
  const [scenario, setScenario] = useState<ScenarioId>('update');
  const [wipeAll, setWipeAll] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [nativeInfo, setNativeInfo] = useState<NativeInstallInfo | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatusMessage(null);
    void fetchNativeInstallInfo().then((info) => {
      if (info) setNativeInfo(info);
    });
  }, [open]);

  if (!open) return null;

  const packageVersion = '0.3.0';
  const activeScenario = SCENARIOS.find((s) => s.id === scenario) ?? SCENARIOS[0];
  const installedVer = activeScenario.installedVer;
  const decision = evaluateInstallDecision(packageVersion, installedVer);

  const appFolder = nativeInfo?.appFolder ?? 'C:\\Program Files\\StatDeck';
  const appSize = nativeInfo?.appSizeLabel ?? (scenario === 'fresh' ? 'Not created' : '18.4 MB');
  const dataFolder = nativeInfo?.dataFolder ?? '%LOCALAPPDATA%\\io.github.kartiikstar.statdeck';
  const dataSize = nativeInfo?.dataSizeLabel ?? (scenario === 'fresh' ? 'Not created' : '4.2 MB');

  const toneStyles =
    decision.tone === 'green'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : decision.tone === 'amber'
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0E1D30]';

  const handlePrimaryAction = () => {
    if (scenario === 'update') {
      setStatusMessage(
        'Update ready: StatDeck v0.2.0 would be cleanly replaced with v0.3.0 while keeping your saved settings & skins in Folder 2.',
      );
    } else if (scenario === 'repair') {
      setStatusMessage(
        'Repair complete: App binaries and WebView2 cache refreshed. Your settings & skins in Folder 2 stayed untouched.',
      );
    } else if (scenario === 'newer-installed') {
      setStatusMessage('Downgrade confirmed only when explicitly accepted. Keeping v0.4.0 is recommended by default.');
    } else {
      setStatusMessage(
        'Fresh install preview: StatDeck v0.3.0 writes strictly to the 2 folders listed above — nothing scattered elsewhere.',
      );
    }
  };

  const handleUninstallAction = () => {
    if (wipeAll) {
      setStatusMessage(
        'Complete uninstall: Both Folder 1 and Folder 2, legacy %APPDATA%, Desktop/Start Menu shortcuts, and registry keys would be permanently removed — zero leftovers.',
      );
    } else {
      setStatusMessage(
        'App-only uninstall: Folder 1 and shortcuts would be removed, while your saved settings and skins in Folder 2 stay safe.',
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E1D30]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="StatDeck Setup, Update, Repair and Uninstall"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[780px] rounded-[18px] overflow-hidden bg-[#F4F6FA] border border-[#CBD5E1] shadow-[0_28px_80px_-20px_rgba(14,29,48,0.5)] flex flex-col md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Deep Navy Rail matching StatDeck's exact desktop UI */}
        <div className="md:w-[230px] shrink-0 bg-[#0E1D30] text-white p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src="./assets/statdeck/StatDeck.png"
                alt="StatDeck icon"
                className="w-9 h-9 rounded-[9px] shrink-0 object-cover"
              />
              <div>
                <div className="text-[18px] font-bold leading-tight tracking-tight">StatDeck</div>
                <div className="text-[11px] font-mono text-[#7FB3F5]">v{packageVersion} Setup</div>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            <ul className="space-y-2 text-[11.5px] text-[#CBD5E1]">
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                <span>Read-only OS sensors</span>
              </li>
              <li className="flex items-center gap-2">
                <FolderCheck className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                <span>Strictly 2 folders only</span>
              </li>
              <li className="flex items-center gap-2">
                <ArrowUpCircle className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
                <span>Auto update detection</span>
              </li>
              <li className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                <span>Zero-leftover uninstall</span>
              </li>
            </ul>
          </div>

          <div className="text-[10.5px] text-[#8FA5BE] space-y-0.5">
            <div>{nativeInfo ? `Live: ${nativeInfo.platform} v${nativeInfo.currentVersion}` : 'Matches Windows WPF & NSIS UI'}</div>
            <div>Zero telemetry · MIT License</div>
          </div>
        </div>

        {/* Right Modern Workspace */}
        <div className="flex-1 p-6 space-y-4 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-[#0E1D30]">Custom Setup, Update &amp; Repair</h2>
              <p className="text-[11.5px] text-[#64748B]">
                Preview every installer state of <code className="font-mono text-[10.5px] text-[#0E1D30] bg-[#E2E8F0]/70 px-1 py-0.5 rounded">StatDeck-v0.3-Windows-Setup.exe</code> &amp; <code className="font-mono text-[10.5px] text-[#0E1D30] bg-[#E2E8F0]/70 px-1 py-0.5 rounded">Repair-Uninstall.ps1</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close setup preview"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0E1D30] hover:bg-[#E2E8F0] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Interactive Scenario Switcher */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Installer scenarios">
            {SCENARIOS.map((s) => {
              const active = scenario === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setScenario(s.id);
                    setStatusMessage(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0E1D30] text-white'
                      : 'bg-white border border-[#DCE3EC] text-[#475569] hover:text-[#0E1D30]'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          {/* Smart Status Banner */}
          {scenario === 'uninstall' ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-950 flex items-start gap-2.5">
              <AlertTriangle className="w-4.5 h-4.5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <div className="text-[13px] font-bold">Uninstall StatDeck v{installedVer}</div>
                <div className="text-[11.5px] text-red-900/85">
                  Choose whether to delete <strong>EVERYTHING</strong> (both folders, shortcuts &amp; registry keys) or keep your settings &amp; skins.
                </div>
              </div>
            </div>
          ) : (
            <div className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 ${toneStyles}`}>
              {decision.tone === 'green' ? (
                <ArrowUpCircle className="w-4.5 h-4.5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
              ) : decision.tone === 'amber' ? (
                <AlertTriangle className="w-4.5 h-4.5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4.5 h-4.5 text-[#1652A8] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-0.5">
                <div className="text-[13px] font-bold">{decision.headline}</div>
                <div className="text-[11.5px] opacity-85">{decision.subtext}</div>
              </div>
            </div>
          )}

          {/* Strictly 2 Folders Card */}
          <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-2.5">
            <div className="text-[12px] font-bold text-[#0E1D30]">2 Folders Only — Nothing Scattered Elsewhere</div>
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <div className="min-w-0">
                <div className="font-semibold text-[#475569]">1. App Binary Folder</div>
                <div className="font-mono text-[#1652A8] break-all">{appFolder}</div>
              </div>
              <span className="font-mono font-semibold text-[#0E1D30] shrink-0">{appSize}</span>
            </div>
            <div className="h-px bg-[#EEF2F6]" />
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <div className="min-w-0">
                <div className="font-semibold text-[#475569]">2. Settings, Skins &amp; Cache Folder</div>
                <div className="font-mono text-[#1652A8] break-all">{dataFolder}</div>
              </div>
              <span className="font-mono font-semibold text-[#0E1D30] shrink-0">{dataSize}</span>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3">
            {scenario === 'uninstall' ? (
              <>
                <label className="flex items-start gap-2.5 text-[12px] text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wipeAll}
                    onChange={(e) => setWipeAll(e.target.checked)}
                    className="mt-0.5 rounded accent-[#B91C1C]"
                  />
                  <span>
                    <strong>Remove EVERYTHING</strong> (also delete Folder 2, saved settings, skins, cache, shortcuts &amp; registry entries)
                  </span>
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleUninstallAction}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C1C] text-white text-[12.5px] font-semibold hover:bg-[#991B1B] cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {wipeAll ? 'Delete Everything (Zero Leftovers)' : 'Uninstall App Only (Keep Settings)'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#0E1D30] text-[12px] font-semibold hover:bg-[#E2E8F0] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  style={{
                    backgroundColor:
                      decision.tone === 'green'
                        ? '#15803D'
                        : decision.tone === 'amber'
                          ? '#B45309'
                          : '#1652A8',
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-white text-[12.5px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
                >
                  {decision.primaryButtonLabel}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#0E1D30] text-[12px] font-semibold hover:bg-[#E2E8F0] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            {statusMessage && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11.5px] text-emerald-950"
              >
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{statusMessage}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
