import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderArchive,
  Globe,
  Image as ImageIcon,
  Palette,
} from 'lucide-react';
import { CSHARP_PROJECT_FILES } from '../data/csharpProject';
import {
  buildSkinSiteZipBuffer,
  downloadSkinSiteZip,
  downloadZipArchive,
  triggerSafeBlobDownload,
} from '../utils/zipDownload';
import type { CSharpProjectFile } from '../types';

type SourceReleaseVersion = 'v0.1' | 'v0.2' | 'v0.3';

interface ReleaseMeta {
  id: SourceReleaseVersion;
  label: string;
  semver: string;
  assemblyVersion: string;
  note: string;
  zipName: string;
}

const RELEASE_VERSIONS: ReleaseMeta[] = [
  {
    id: 'v0.1',
    label: 'v0.1',
    semver: '0.1.0',
    assemblyVersion: '0.1.0.0',
    note: 'Legacy · Windows x64 .NET 4.7.2 WPF',
    zipName: 'CorePulse-v0.1-net472-wpf.zip',
  },
  {
    id: 'v0.2',
    label: 'v0.2',
    semver: '0.2.0',
    assemblyVersion: '0.2.0.0',
    note: 'Windows Release · x64 .NET 4.7.2 WPF',
    zipName: 'CorePulse-v0.2-net472-wpf.zip',
  },
  {
    id: 'v0.3',
    label: 'v0.3',
    semver: '0.3.0',
    assemblyVersion: '0.3.0.0',
    note: 'Win 11 · macOS (ARM/Intel) · Linux (Tauri 2)',
    zipName: 'CorePulse-v0.3-CrossPlatform.zip',
  },
];

interface V03FileEntry {
  path: string;
  folder: string;
  name: string;
  description: string;
}

const V03_FEATURED_FILES: V03FileEntry[] = [
  {
    path: '.github/workflows/release.yml',
    folder: '.github/workflows',
    name: 'release.yml',
    description: '4-OS GitHub Actions release matrix: Windows 11, macOS Apple Silicon (arm64), macOS Intel (x64), and Linux.',
  },
  {
    path: 'src-tauri/tauri.conf.json',
    folder: 'src-tauri',
    name: 'tauri.conf.json',
    description: 'Tauri 2 cross-platform bundle config generating .exe/.msi, macOS .dmg, and Linux .AppImage/.deb/.rpm.',
  },
  {
    path: 'src-tauri/Cargo.toml',
    folder: 'src-tauri',
    name: 'Cargo.toml',
    description: 'Rust native core crate manifest targeting Windows, macOS, and Linux.',
  },
  {
    path: 'src-tauri/src/lib.rs',
    folder: 'src-tauri/src',
    name: 'lib.rs',
    description: 'Rust desktop runtime entry point shared across Windows, macOS, and Linux.',
  },
  {
    path: 'src-tauri/src/main.rs',
    folder: 'src-tauri/src',
    name: 'main.rs',
    description: 'Binary launcher (hides console window on Windows release builds).',
  },
  {
    path: 'package.json',
    folder: 'Root',
    name: 'package.json',
    description: 'Frontend + Tauri CLI workspace scripts and MIT license declaration.',
  },
  {
    path: 'README.md',
    folder: 'Root',
    name: 'README.md',
    description: 'Full documentation with SignPath status, privacy promise, and links to Demo & Skins sites.',
  },
  {
    path: 'PRIVACY.md',
    folder: 'Root',
    name: 'PRIVACY.md',
    description: 'Zero-data-collection guarantee across Desktop, Demo, and Skins sites.',
  },
  {
    path: 'LICENSE',
    folder: 'Root',
    name: 'LICENSE',
    description: 'MIT License (Copyright (c) 2026 Kartiik).',
  },
];

function applyVersionToCsharpFile(file: CSharpProjectFile, meta: ReleaseMeta): CSharpProjectFile {
  if (file.binaryUrl || !file.content) return file;

  let content = file.content;
  if (file.path === 'CorePulse.csproj') {
    content = content.replace(/<Version>[^<]+<\/Version>/, `<Version>${meta.semver}</Version>`);
  } else if (file.path === 'app.manifest') {
    content = content.replace(
      /<assemblyIdentity version="[^"]+" name="CorePulse\.app" \/>/,
      `<assemblyIdentity version="${meta.assemblyVersion}" name="CorePulse.app" />`,
    );
  } else if (file.path === 'Views/DashboardWindow.xaml') {
    content = content
      .replace('Title="CorePulse"', `Title="CorePulse ${meta.id}"`)
      .replace(
        '<TextBlock Text="CorePulse" Foreground="White"',
        `<TextBlock Text="CorePulse ${meta.id}" Foreground="White"`,
      );
  } else if (file.path === 'README.md') {
    content = content.replace(
      '# CorePulse — .NET Framework 4.7.2 Hardware Monitor',
      `# CorePulse ${meta.id} — .NET Framework 4.7.2 Hardware Monitor`,
    );
  }

  return content === file.content ? file : { ...file, content };
}

export function SourceExplorerView() {
  const [releaseVersion, setReleaseVersion] = useState<SourceReleaseVersion>('v0.3');
  const [selectedPath, setSelectedPath] = useState<string>('.github/workflows/release.yml');
  const [v03TextCache, setV03TextCache] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadingDemo, setDownloadingDemo] = useState(false);
  const [downloadingSkin, setDownloadingSkin] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  const activeMeta = RELEASE_VERSIONS.find((r) => r.id === releaseVersion) ?? RELEASE_VERSIONS[2];
  const isCrossPlatform = releaseVersion === 'v0.3';

  const versionedFiles = useMemo<CSharpProjectFile[]>(
    () =>
      isCrossPlatform
        ? V03_FEATURED_FILES.map((f) => ({
            ...f,
            language: f.path.endsWith('.json')
              ? 'xml'
              : f.path.endsWith('.md')
                ? 'markdown'
                : 'text',
            content: v03TextCache[f.path] ?? 'Loading cross-platform source file…',
          }))
        : CSHARP_PROJECT_FILES.map((file) => applyVersionToCsharpFile(file, activeMeta)),
    [activeMeta, isCrossPlatform, v03TextCache],
  );

  useEffect(() => {
    if (!isCrossPlatform) return;
    const valid = V03_FEATURED_FILES.some((f) => f.path === selectedPath);
    const targetPath = valid ? selectedPath : V03_FEATURED_FILES[0].path;
    if (!valid) {
      setSelectedPath(targetPath);
    }
    if (v03TextCache[targetPath]) return;

    let cancelled = false;
    fetch(`./v03-src/${targetPath}`, { credentials: 'include' })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((text) => {
        if (!cancelled) {
          setV03TextCache((prev) => ({ ...prev, [targetPath]: text }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setV03TextCache((prev) => ({
            ...prev,
            [targetPath]: 'Click "Download v0.3 .zip" above to inspect the full Windows + macOS + Linux archive.',
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isCrossPlatform, selectedPath, v03TextCache]);

  const activeFile: CSharpProjectFile =
    versionedFiles.find((f) => f.path === selectedPath) ?? versionedFiles[0];

  const folders = Array.from(new Set(versionedFiles.map((f) => f.folder)));

  const handleSelectVersion = (ver: SourceReleaseVersion) => {
    setReleaseVersion(ver);
    setSelectedPath(ver === 'v0.3' ? '.github/workflows/release.yml' : CSHARP_PROJECT_FILES[0].path);
  };

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
    } catch {
      // Clipboard API unavailable
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadFile = async () => {
    if (activeFile.binaryUrl) {
      const res = await fetch(activeFile.binaryUrl, { credentials: 'include' });
      const blob = await res.blob();
      triggerSafeBlobDownload(blob, activeFile.name);
      return;
    }
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    triggerSafeBlobDownload(blob, activeFile.name);
  };

  const handleDownloadZip = async (meta: ReleaseMeta = activeMeta) => {
    setDownloadError(null);
    setDownloadSuccess(null);
    setDownloadingZip(true);
    try {
      if (meta.id === 'v0.3') {
        const bytes = await downloadZipArchive({
          url: './downloads/corepulse-v0.3-crossplatform.zip',
          filename: meta.zipName,
          manifestFallbackUrl: './v03-src/manifest.json',
          assetBaseUrl: './v03-src',
        });
        setDownloadSuccess(
          `Saved ${meta.zipName} (${Math.round(bytes / 1024)} KB) — includes Windows 11, macOS Silicon & Intel, and Linux.`,
        );
        return;
      }

      const filesForVersion = CSHARP_PROJECT_FILES.map((file) => applyVersionToCsharpFile(file, meta));
      const zip = new JSZip();
      for (const file of filesForVersion) {
        if (file.binaryUrl) {
          const response = await fetch(file.binaryUrl, { credentials: 'include' });
          if (!response.ok) {
            throw new Error(`Failed to load ${file.path}`);
          }
          zip.file(`CorePulse-${meta.id}/${file.path}`, await response.arrayBuffer(), {
            compression: 'STORE',
            createFolders: false,
          });
        } else {
          zip.file(`CorePulse-${meta.id}/${file.path}`, file.content, {
            compression: 'DEFLATE',
            createFolders: false,
          });
        }
      }
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', platform: 'DOS' });
      triggerSafeBlobDownload(blob, meta.zipName);
      setDownloadSuccess(`Saved ${meta.zipName} (${Math.round(blob.size / 1024)} KB) — ready to extract.`);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Failed to build project zip.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleDownloadDemoZip = async () => {
    setDownloadError(null);
    setDownloadSuccess(null);
    setDownloadingDemo(true);
    try {
      const bytes = await downloadZipArchive({
        url: './downloads/corepulse-demo-site.zip',
        filename: 'CorePulse-Demo-GitHubPages.zip',
        manifestFallbackUrl: './demo-site/manifest.json',
        assetBaseUrl: './demo-site',
        inMemoryOverrides: {
          'downloads/corepulse-skin-site.zip': buildSkinSiteZipBuffer,
        },
      });
      setDownloadSuccess(`Saved CorePulse-Demo-GitHubPages.zip (${Math.round(bytes / 1024)} KB) — ready to extract.`);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Failed to download demo site zip.');
    } finally {
      setDownloadingDemo(false);
    }
  };

  const handleDownloadSkinZip = async () => {
    setDownloadError(null);
    setDownloadSuccess(null);
    setDownloadingSkin(true);
    try {
      const bytes = await downloadSkinSiteZip();
      setDownloadSuccess(`Saved CorePulse-Skins-Website.zip (${Math.round(bytes / 1024)} KB) — ready to extract.`);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Failed to build skin site zip.');
    } finally {
      setDownloadingSkin(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-[#0E1D30]">
            {isCrossPlatform
              ? 'CorePulse v0.3 Cross-Platform Desktop (Win · Mac · Linux)'
              : `C# WPF Solution (.NET 4.7.2 · ${activeMeta.id})`}
          </h2>
          <p className="text-xs text-slate-500">
            {activeMeta.id} ({activeMeta.semver}) · {activeMeta.note} ·{' '}
            {isCrossPlatform ? 'Tauri 2 + Rust + React + 4-OS CI' : `${versionedFiles.length} files`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#E9EEF5]"
            role="tablist"
            aria-label="Source release version"
          >
            {RELEASE_VERSIONS.map((ver) => {
              const isSelected = ver.id === releaseVersion;
              return (
                <button
                  key={ver.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectVersion(ver.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F] hover:text-[#0E1D30]'
                  }`}
                >
                  {ver.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleDownloadSkinZip}
            disabled={downloadingSkin}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-[#1652A8]" aria-hidden="true" />
            {downloadingSkin ? 'Downloading…' : 'Skin Site .zip'}
          </button>
          <button
            type="button"
            onClick={handleDownloadDemoZip}
            disabled={downloadingDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#1652A8]" aria-hidden="true" />
            {downloadingDemo ? 'Downloading…' : 'Demo Site .zip'}
          </button>
          <button
            type="button"
            onClick={() => handleDownloadZip(activeMeta)}
            disabled={downloadingZip}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E1D30] text-white text-xs font-semibold hover:bg-[#19304D] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderArchive className="w-3.5 h-3.5" aria-hidden="true" />
            {downloadingZip ? 'Packing ZIP…' : `Download ${activeMeta.id} .zip`}
          </button>
        </div>
      </div>

      {/* Quick Release Archive Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {RELEASE_VERSIONS.map((ver) => {
          const isSelected = ver.id === releaseVersion;
          return (
            <div
              key={ver.id}
              className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                isSelected ? 'bg-[#F0F6FE] border-[#9EC0EC]' : 'bg-white border-[#DCE3EC]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[#0E1D30] font-mono">CorePulse {ver.label}</div>
                <div className="text-[11px] text-[#64748B] truncate">{ver.note}</div>
              </div>
              <button
                type="button"
                disabled={downloadingZip}
                onClick={() => handleDownloadZip(ver)}
                aria-label={`Download CorePulse ${ver.label} source zip`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11px] font-semibold text-[#0E1D30] hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                .zip
              </button>
            </div>
          );
        })}
      </div>

      {/* Ready-to-Host Websites Strip (Demo Site + Skins Site) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-[#DCE3EC] bg-white p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[#0E1D30] flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#1652A8] shrink-0" aria-hidden="true" />
              CorePulse Skins Website
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              12 files · 6 templates · 8 skins · Issue template · MIT
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href="https://kartiik-star.github.io/CorePulse-Skins/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open live CorePulse Skins website"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11px] font-semibold text-[#0E1D30] hover:bg-slate-50 whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              Live
            </a>
            <button
              type="button"
              onClick={handleDownloadSkinZip}
              disabled={downloadingSkin}
              aria-label="Download CorePulse Skins Website zip"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1652A8] bg-[#F0F6FE] text-[11px] font-semibold text-[#1652A8] hover:bg-[#E2EEFC] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3 h-3" aria-hidden="true" />
              {downloadingSkin ? 'Saving…' : 'Skin Site .zip'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE3EC] bg-white p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[#0E1D30] flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#1652A8] shrink-0" aria-hidden="true" />
              CorePulse Demo Site (GitHub Pages)
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              Browser demo + local .bat/.sh launcher · .nojekyll · MIT
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href="https://kartiik-star.github.io/CorePulse-Demo/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open live CorePulse Demo website"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11px] font-semibold text-[#0E1D30] hover:bg-slate-50 whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              Live
            </a>
            <button
              type="button"
              onClick={handleDownloadDemoZip}
              disabled={downloadingDemo}
              aria-label="Download CorePulse Demo Site zip"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1652A8] bg-[#F0F6FE] text-[11px] font-semibold text-[#1652A8] hover:bg-[#E2EEFC] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3 h-3" aria-hidden="true" />
              {downloadingDemo ? 'Saving…' : 'Demo .zip'}
            </button>
          </div>
        </div>
      </div>

      {downloadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {downloadError}
        </div>
      )}
      {downloadSuccess && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {downloadSuccess}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 min-h-[580px]">
        {/* File Tree */}
        <aside
          aria-label="Project file explorer"
          className="md:col-span-3 bg-white rounded-xl border border-[#DCE3EC] p-3 max-h-[620px] overflow-y-auto space-y-3"
        >
          {folders.map((folder) => {
            const files = versionedFiles.filter((f) => f.folder === folder);
            return (
              <div key={folder} className="space-y-0.5">
                <div className="px-2 py-0.5 text-[10.5px] font-bold tracking-[0.06em] text-[#7A889B]">
                  {folder}
                </div>
                {files.map((file) => {
                  const isActive = file.path === activeFile.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[12px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#E8F0FB] text-[#0B3F7A] font-semibold'
                          : 'text-[#334155] hover:bg-[#F3F6FA]'
                      }`}
                    >
                      {file.binaryUrl ? (
                        <ImageIcon className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                      ) : (
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                      )}
                      <span className="truncate font-mono">{file.name}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </aside>

        {/* Code Viewer */}
        <div className="md:col-span-9 flex flex-col rounded-xl overflow-hidden border border-[#1A2A3F] bg-[#0B1522] min-h-[520px] max-h-[620px]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#111E30] border-b border-[#1E314A]">
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-slate-100 truncate">
                {activeFile.path} <span className="text-[#7FB3F5] font-normal">({activeMeta.id})</span>
              </div>
              <div className="text-[10.5px] text-slate-400 truncate">{activeFile.description}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!activeFile.binaryUrl && (
                <button
                  type="button"
                  onClick={handleCopyFile}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 text-slate-100 text-[11px] font-medium hover:bg-white/15 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadFile}
                aria-label={`Download ${activeFile.name}`}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 text-slate-100 text-[11px] font-medium hover:bg-white/15 transition-colors cursor-pointer"
              >
                <Download className="w-3 h-3" />
              </button>
            </div>
          </div>

          {activeFile.binaryUrl ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
              <img
                src={activeFile.binaryUrl}
                alt={activeFile.name}
                className="w-28 h-28 rounded-2xl object-contain shadow-lg"
              />
              <div className="space-y-1">
                <div className="text-xs font-mono text-slate-200">{activeFile.path}</div>
                <p className="text-[11px] text-slate-400 max-w-sm">{activeFile.description}</p>
              </div>
            </div>
          ) : (
            <pre className="flex-1 overflow-auto code-scroll p-3.5 text-[11.5px] leading-[1.6] font-mono text-[#D5E1EF]">
              <code>{activeFile.content}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
