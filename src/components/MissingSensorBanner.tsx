import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, Play, RefreshCw, X } from 'lucide-react';
import type { HardwareSnapshot } from '../types';
import {
  fetchHardwareSensorHub,
  launchPawnioInstaller,
  launchSensorHelper,
  openExternalUrl,
  type HardwareSensorHubReport,
} from '../utils/nativeTelemetry';

interface MissingSensorBannerProps {
  snapshot: HardwareSnapshot;
  onOpenSensorHub: () => void;
}

const LHM_RELEASES_URL = 'https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases/latest';
const WINGET_PAWNIO_CMD = 'winget install --id namazso.PawnIO -e';
const WINGET_LHM_CMD = 'winget install --id LibreHardwareMonitor.LibreHardwareMonitor -e';

export function MissingSensorBanner({ snapshot, onOpenSensorHub }: MissingSensorBannerProps) {
  const isNative = snapshot.isNative === true;
  const [report, setReport] = useState<HardwareSensorHubReport | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [actionNote, setActionNote] = useState<string | null>(null);

  const checkHub = async () => {
    if (!isNative) return;
    setChecking(true);
    const data = await fetchHardwareSensorHub();
    if (data) setReport(data);
    setChecking(false);
  };

  useEffect(() => {
    if (!isNative) return;
    void checkHub();
    const id = window.setInterval(() => {
      void checkHub();
    }, 15000);
    return () => window.clearInterval(id);
  }, [isNative]);

  if (!isNative || !report) return null;

  const isWindows = report.platform === 'windows';
  const isLinux = report.platform === 'linux';
  const isMac = report.platform === 'macos-arm' || report.platform === 'macos-intel';

  const lhmTool = report.tools.find((t) => t.id === 'win-lhm');
  const lhmInstalled = lhmTool?.status === 'installed' || lhmTool?.status === 'active';
  const lhmActive = report.lhmBridgeActive;

  let bannerKey: string | null = null;
  let title = '';
  let detail = '';
  let command = '';
  let primaryLabel = '';
  let primaryAction: (() => Promise<void>) | null = null;
  let secondaryLabel = '';
  let secondaryAction: (() => Promise<void>) | null = null;

  if (isWindows) {
    if (!report.pawnioInstalled) {
      bannerKey = 'win-missing-pawnio';
      title = 'PawnIO sensor driver is not installed';
      detail =
        'Windows blocks CPU die temperature, package wattage, and motherboard fan RPM without a signed driver. Install PawnIO (plus LibreHardwareMonitor) to unlock live CPU sensors.';
      command = WINGET_PAWNIO_CMD;
      primaryLabel = report.localPawnioSetupFound ? 'Install PawnIO Now' : 'Download PawnIO';
      primaryAction = async () => {
        const res = await launchPawnioInstaller();
        setActionNote(res.message);
      };
      if (lhmInstalled) {
        secondaryLabel = 'Launch LHM';
        secondaryAction = async () => {
          const res = await launchSensorHelper();
          setActionNote(
            res.ok
              ? 'LibreHardwareMonitor started. Enable Options → Remote Web Server → Run (port 8085).'
              : res.message,
          );
        };
      } else {
        secondaryLabel = 'Get LibreHardwareMonitor';
        secondaryAction = async () => {
          await openExternalUrl(LHM_RELEASES_URL);
          setActionNote('Opened LibreHardwareMonitor releases page. After installing, open it and enable Remote Web Server (port 8085).');
        };
      }
    } else if (!lhmInstalled && !lhmActive) {
      bannerKey = 'win-missing-lhm';
      title = 'LibreHardwareMonitor is not installed yet';
      detail =
        'PawnIO is installed! Add LibreHardwareMonitor and turn on Options → Remote Web Server → Run (port 8085) to stream real CPU temp, watts, NVMe temp, and fan RPM into StatDeck.';
      command = WINGET_LHM_CMD;
      primaryLabel = 'Download LibreHardwareMonitor';
      primaryAction = async () => {
        await openExternalUrl(LHM_RELEASES_URL);
        setActionNote('Opened LibreHardwareMonitor releases page.');
      };
    } else if (lhmInstalled && !lhmActive) {
      bannerKey = 'win-lhm-stopped';
      title = 'LibreHardwareMonitor web server is not running';
      detail =
        'PawnIO & LibreHardwareMonitor are installed. Launch LHM as Administrator, enable Options → Remote Web Server → Run (port 8085), and click Re-check.';
      primaryLabel = 'Launch LHM';
      primaryAction = async () => {
        const res = await launchSensorHelper();
        setActionNote(
          res.ok
            ? 'LibreHardwareMonitor launched! Turn on Options → Remote Web Server → Run (port 8085), then click Re-check.'
            : res.message,
        );
        if (res.ok) window.setTimeout(() => void checkHub(), 3000);
      };
    }
  } else if (isLinux && snapshot.cpuTempAvailable === false) {
    const lmTool = report.tools.find((t) => t.id === 'linux-lm-sensors');
    if (lmTool && lmTool.status === 'missing') {
      bannerKey = 'linux-missing-sensors';
      title = 'Optional lm-sensors package not detected';
      detail =
        'Install lm-sensors and run sensors-detect once to expose extra CPU, NVMe, and motherboard fan hwmon sensors on Linux.';
      command = lmTool.oneLineCmd;
      primaryLabel = 'Open lm-sensors';
      primaryAction = async () => {
        await openExternalUrl(lmTool.downloadUrl);
      };
    }
  } else if (isMac && snapshot.cpuTempAvailable === false) {
    const macTool = report.tools.find(
      (t) => t.id === 'mac-macmon' || t.id === 'mac-osx-cpu-temp' || t.id === 'mac-helper',
    );
    if (macTool && macTool.status === 'missing') {
      bannerKey = 'mac-missing-helper';
      title = `${macTool.name} is not installed`;
      detail = 'Install this lightweight MIT Homebrew tool to unlock live CPU/GPU die temperatures on macOS with zero sudo.';
      command = macTool.oneLineCmd;
      primaryLabel = 'Open GitHub Page';
      primaryAction = async () => {
        await openExternalUrl(macTool.downloadUrl);
      };
    }
  }

  if (!bannerKey || dismissedKey === bannerKey) return null;

  const copyCmd = async () => {
    if (!command) return;
    try {
      await navigator.clipboard.writeText(command);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      role="alert"
      data-testid="missing-sensor-banner"
      className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-amber-950">{title}</div>
            <p className="text-[11.5px] text-amber-900 mt-0.5 leading-snug">{detail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissedKey(bannerKey)}
          aria-label="Dismiss sensor setup notice"
          title="Dismiss for now"
          className="p-1 rounded-md text-amber-800 hover:bg-amber-200/60 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {command && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-1.5 max-w-[560px]">
          <code className="text-[11px] font-mono text-[#0E1D30] truncate flex-1">{command}</code>
          <button
            type="button"
            onClick={() => void copyCmd()}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B3F7A] hover:underline whitespace-nowrap cursor-pointer shrink-0"
          >
            {copiedCmd ? (
              <>
                <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" aria-hidden="true" />
                Copy
              </>
            )}
          </button>
        </div>
      )}

      {actionNote && (
        <p className="text-[11px] font-medium text-amber-900 bg-white/75 border border-amber-200 rounded-md px-2.5 py-1.5">
          {actionNote}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {primaryAction && (
          <button
            type="button"
            onClick={() => void primaryAction?.()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0E1D30] hover:bg-[#19304D] text-white text-[11.5px] font-semibold cursor-pointer whitespace-nowrap"
          >
            {primaryLabel.startsWith('Launch') ? (
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {primaryLabel}
          </button>
        )}

        {secondaryAction && (
          <button
            type="button"
            onClick={() => void secondaryAction?.()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100/70 text-amber-950 text-[11.5px] font-semibold cursor-pointer whitespace-nowrap"
          >
            {secondaryLabel}
          </button>
        )}

        <button
          type="button"
          onClick={() => void checkHub()}
          disabled={checking}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100/70 text-amber-950 text-[11.5px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
          Re-check
        </button>

        <button
          type="button"
          onClick={onOpenSensorHub}
          className="text-[11.5px] font-semibold text-[#0B3F7A] hover:underline px-1.5 py-1 cursor-pointer whitespace-nowrap"
        >
          Open Sensor Hub
        </button>

        {isWindows && (
          <button
            type="button"
            onClick={() => void openExternalUrl('https://github.com/namazso/PawnIO')}
            className="text-[10.5px] text-amber-800/90 hover:underline px-1 py-1 cursor-pointer whitespace-nowrap"
          >
            Credit: PawnIO by namazso (GPL-2.0+)
          </button>
        )}
      </div>
    </div>
  );
}
