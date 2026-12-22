import JSZip from 'jszip';
import { SKIN_SITE_FILES } from '../data/skinSiteFiles';

/**
 * Verifies that raw downloaded bytes start with a valid PKZIP local file header
 * (PK\x03\x04) or empty archive end-of-central-directory signature (PK\x05\x06).
 * Prevents browsers or auth proxies from saving HTML error/login pages as corrupt .zip files.
 */
export function isValidZipBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 22) return false;
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

/**
 * Triggers a browser download from an in-memory Blob using a generous revocation
 * delay so Chromium/Edge on Windows never cancels reading large archives mid-stream.
 */
export function triggerSafeBlobDownload(blob: Blob, filename: string): void {
  if (!blob || blob.size === 0) {
    throw new Error(`Cannot download "${filename}": archive is empty.`);
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/**
 * Builds CorePulse-Skins-Website.zip 100% in browser memory from the bundled
 * skin-site source files — zero HTTP .zip fetch that proxies can intercept.
 */
export async function buildSkinSiteZipBuffer(): Promise<ArrayBuffer> {
  const zip = new JSZip();
  for (const file of SKIN_SITE_FILES) {
    zip.file(file.path, file.content, {
      compression: 'DEFLATE',
      createFolders: false,
    });
  }
  const buf = await zip.generateAsync({
    type: 'arraybuffer',
    compression: 'DEFLATE',
    platform: 'DOS',
  });
  if (!isValidZipBytes(new Uint8Array(buf))) {
    throw new Error('Generated CorePulse-Skins-Website.zip failed PKZIP header check.');
  }
  return buf;
}

export async function downloadSkinSiteZip(): Promise<number> {
  const buf = await buildSkinSiteZipBuffer();
  triggerSafeBlobDownload(new Blob([buf], { type: 'application/zip' }), 'CorePulse-Skins-Website.zip');
  return buf.byteLength;
}

export interface DownloadZipOptions {
  url: string;
  filename: string;
  manifestFallbackUrl?: string;
  assetBaseUrl?: string;
  inMemoryOverrides?: Record<string, () => Promise<ArrayBuffer>>;
}

/**
 * Downloads a static .zip via authenticated same-origin fetch() and validates
 * PKZIP magic bytes before triggering a memory-backed Blob download.
 * Falls back to building from manifest.json via JSZip when supplied.
 */
export async function downloadZipArchive(options: DownloadZipOptions): Promise<number> {
  const { url, filename, manifestFallbackUrl, assetBaseUrl, inMemoryOverrides } = options;

  try {
    const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (isValidZipBytes(bytes)) {
        triggerSafeBlobDownload(new Blob([buf], { type: 'application/zip' }), filename);
        return buf.byteLength;
      }
    }
  } catch {
    // Fall through to manifest fallback if available
  }

  if (manifestFallbackUrl && assetBaseUrl) {
    const manifestRes = await fetch(manifestFallbackUrl, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!manifestRes.ok) {
      throw new Error(`Could not load manifest for ${filename} (HTTP ${manifestRes.status}).`);
    }
    const manifestData: string[] | { files?: string[] } = await manifestRes.json();
    const files = Array.isArray(manifestData) ? manifestData : (manifestData.files ?? []);
    if (files.length === 0) {
      throw new Error(`Manifest for ${filename} contained no files.`);
    }

    const zip = new JSZip();
    const base = assetBaseUrl.replace(/\/+$/, '');
    for (const relPath of files) {
      const overrideFn = inMemoryOverrides?.[relPath];
      if (overrideFn) {
        const overrideBuf = await overrideFn();
        zip.file(relPath, overrideBuf, {
          compression: /\.(png|ico|zip)$/i.test(relPath) ? 'STORE' : 'DEFLATE',
          createFolders: false,
        });
        continue;
      }

      const assetRes = await fetch(`${base}/${relPath}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!assetRes.ok) {
        throw new Error(`Failed to fetch demo asset: ${relPath} (HTTP ${assetRes.status})`);
      }
      const contentType = assetRes.headers.get('content-type') || '';
      if (!relPath.endsWith('.html') && contentType.includes('text/html')) {
        throw new Error(`Server returned HTML instead of "${relPath}". Refresh the preview and try again.`);
      }
      const fileBuf = await assetRes.arrayBuffer();
      zip.file(relPath, fileBuf, {
        compression: /\.(png|ico|zip)$/i.test(relPath) ? 'STORE' : 'DEFLATE',
        createFolders: false,
      });
    }

    const zipBuf = await zip.generateAsync({
      type: 'arraybuffer',
      compression: 'DEFLATE',
      platform: 'DOS',
    });
    if (!isValidZipBytes(new Uint8Array(zipBuf))) {
      throw new Error(`Generated ${filename} failed PKZIP header check.`);
    }
    triggerSafeBlobDownload(new Blob([zipBuf], { type: 'application/zip' }), filename);
    return zipBuf.byteLength;
  }

  throw new Error(
    `Download for "${filename}" did not return a valid ZIP archive. Please refresh this preview tab and try again.`,
  );
}
