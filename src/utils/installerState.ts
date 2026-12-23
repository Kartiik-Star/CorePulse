export type InstallerActionKind =
  | 'fresh-install'
  | 'update-available'
  | 'repair'
  | 'downgrade-warning';

export interface InstallerDecision {
  kind: InstallerActionKind;
  headline: string;
  subtext: string;
  primaryButtonLabel: string;
  tone: 'blue' | 'green' | 'amber';
  keepsSettingsByDefault: boolean;
}

export interface InstallFolderInfo {
  label: string;
  path: string;
  sizeLabel: string;
  exists: boolean;
}

export interface NativeInstallInfo {
  currentVersion: string;
  platform: 'windows' | 'macos-arm' | 'macos-intel' | 'linux';
  appFolder: string;
  appSizeLabel: string;
  dataFolder: string;
  dataSizeLabel: string;
}

export function normalizeVersionParts(version: string): [number, number, number] {
  const clean = version.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  const parts = clean.split('.').map((p) => {
    const n = Number.parseInt(p.replace(/[^0-9]/g, ''), 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

/** Returns 1 if newVersion > installedVersion, -1 if older, 0 if equal. */
export function compareSemver(newVersion: string, installedVersion: string): -1 | 0 | 1 {
  const a = normalizeVersionParts(newVersion);
  const b = normalizeVersionParts(installedVersion);
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }
  return 0;
}

export function evaluateInstallDecision(
  packageVersion: string,
  installedVersion: string | null,
): InstallerDecision {
  const pkg = packageVersion.trim().replace(/^v/i, '');
  const inst = installedVersion?.trim().replace(/^v/i, '') || null;

  if (!inst) {
    return {
      kind: 'fresh-install',
      headline: `Ready to Install CorePulse v${pkg}`,
      subtext: 'Clean 2-folder setup · Read-only native hardware sensors · Zero telemetry.',
      primaryButtonLabel: `Install CorePulse v${pkg}`,
      tone: 'blue',
      keepsSettingsByDefault: true,
    };
  }

  const cmp = compareSemver(pkg, inst);
  if (cmp === 1) {
    return {
      kind: 'update-available',
      headline: `Update Available — Should CorePulse Update?`,
      subtext: `Installed v${inst} → New v${pkg}. Your saved settings, overlay layouts, and skins in Folder 2 will be kept.`,
      primaryButtonLabel: `Update CorePulse (v${inst} → v${pkg})`,
      tone: 'green',
      keepsSettingsByDefault: true,
    };
  }
  if (cmp === -1) {
    return {
      kind: 'downgrade-warning',
      headline: `A Newer Version Is Already Installed (v${inst})`,
      subtext: `This installer is older (v${pkg}). Keeping your newer version is recommended unless you intentionally want to downgrade.`,
      primaryButtonLabel: `Downgrade to v${pkg} Anyway`,
      tone: 'amber',
      keepsSettingsByDefault: true,
    };
  }
  return {
    kind: 'repair',
    headline: `CorePulse v${inst} Is Already Installed`,
    subtext: 'Run Repair / Reinstall to restore app files and clear cache without losing your saved settings or skins.',
    primaryButtonLabel: `Repair / Reinstall v${pkg}`,
    tone: 'blue',
    keepsSettingsByDefault: true,
  };
}
