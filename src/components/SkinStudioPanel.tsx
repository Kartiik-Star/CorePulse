import { useRef, useState } from 'react';
import { Download, ExternalLink, Globe, Palette, RotateCcw, Upload } from 'lucide-react';
import {
  STARTER_SKINS,
  downloadSkinFile,
  loadSavedSkins,
  saveCustomSkins,
  validateAndParseSkin,
  type CorePulseSkin,
} from '../utils/overlaySkins';
import { downloadSkinSiteZip } from '../utils/zipDownload';
import type { OverlayLayout } from '../types';

interface SkinStudioPanelProps {
  activeSkin: CorePulseSkin | null;
  currentLayout: OverlayLayout;
  currentOpacityPct: number;
  currentRadius: number;
  onApplySkin: (skin: CorePulseSkin | null) => void;
  onNotice: (message: string) => void;
}

export function SkinStudioPanel({
  activeSkin,
  currentLayout,
  currentOpacityPct,
  currentRadius,
  onApplySkin,
  onNotice,
}: SkinStudioPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [savedSkins, setSavedSkins] = useState<CorePulseSkin[]>(() => loadSavedSkins());
  const [draft, setDraft] = useState<CorePulseSkin>(
    activeSkin ?? {
      ...STARTER_SKINS[0],
      layout: currentLayout,
      opacityPct: currentOpacityPct,
      borderRadius: currentRadius,
    },
  );

  const updateDraft = (patch: Partial<CorePulseSkin>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      onApplySkin(next);
      return next;
    });
  };

  const handlePickStarter = (skin: CorePulseSkin) => {
    setDraft(skin);
    onApplySkin(skin);
    onNotice(`Applied skin "${skin.name}" by ${skin.author}.`);
  };

  const handleSaveLocal = () => {
    const clean: CorePulseSkin = {
      ...draft,
      id: `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'skin'}-${Date.now().toString(36)}`,
    };
    const next = [clean, ...savedSkins.filter((s) => s.name !== clean.name)].slice(0, 12);
    setSavedSkins(next);
    saveCustomSkins(next);
    onApplySkin(clean);
    onNotice(`Saved "${clean.name}" to your local skin library.`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validateAndParseSkin(text);
      if (!parsed.ok) {
        onNotice(parsed.error);
        return;
      }
      setDraft(parsed.skin);
      onApplySkin(parsed.skin);
      const next = [parsed.skin, ...savedSkins.filter((s) => s.id !== parsed.skin.id)].slice(0, 12);
      setSavedSkins(next);
      saveCustomSkins(next);
      onNotice(`Imported skin "${parsed.skin.name}" safely (.cpskin.json validated).`);
    } catch {
      onNotice('Could not read skin file.');
    }
  };

  return (
    <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold text-[#0E1D30] flex items-center gap-2">
            <Palette className="w-4.5 h-4.5 text-[#1652A8]" aria-hidden="true" />
            Overlay Skin Studio (.cpskin.json)
          </h3>
          <p className="text-[11.5px] text-[#64748B] mt-0.5">
            Create, customize, share, and import Afterburner-style skins safely — pure JSON colors &amp; layout with zero executable code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeSkin && (
            <button
              type="button"
              onClick={() => {
                onApplySkin(null);
                onNotice('Returned to built-in HUD theme presets.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] text-[11.5px] font-semibold text-[#475569] hover:bg-[#E9EEF5] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Use Built-In
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".json,.cpskin.json"
            onChange={handleImport}
            className="sr-only"
            aria-label="Import CorePulse skin JSON file"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#E9EEF5] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Skin
          </button>
          <button
            type="button"
            onClick={() => {
              downloadSkinFile(draft);
              onNotice(`Exported "${draft.name}" as .cpskin.json.`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1652A8] text-white text-[11.5px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export .cpskin.json
          </button>
        </div>
      </div>

      {/* Starter & Saved Community Skins */}
      <div className="space-y-2">
        <div className="text-[11.5px] font-semibold text-[#5B6B7F]">Starter &amp; Imported Skins</div>
        <div className="flex flex-wrap gap-2">
          {[...STARTER_SKINS, ...savedSkins].map((skin) => {
            const isActive = activeSkin?.id === skin.id;
            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => handlePickStarter(skin)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#1652A8] bg-[#F0F6FE] text-[#0E1D30]'
                    : 'border-[#DCE3EC] bg-[#F8FAFC] text-[#334155] hover:bg-[#EEF2F6]'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                  style={{ backgroundColor: skin.bgColor, boxShadow: `inset 0 0 0 2px ${skin.accentColor}` }}
                  aria-hidden="true"
                />
                <span>{skin.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Skin Builder Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        <label className="space-y-1 text-[11.5px]">
          <span className="font-semibold text-[#5B6B7F]">Skin Name</span>
          <input
            type="text"
            value={draft.name}
            maxLength={40}
            onChange={(e) => updateDraft({ name: e.target.value })}
            className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2.5 py-1.5 text-[12px] text-[#0E1D30]"
          />
        </label>
        <label className="space-y-1 text-[11.5px]">
          <span className="font-semibold text-[#5B6B7F]">Creator / Author</span>
          <input
            type="text"
            value={draft.author}
            maxLength={40}
            onChange={(e) => updateDraft({ author: e.target.value })}
            className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2.5 py-1.5 text-[12px] text-[#0E1D30]"
          />
        </label>
        <label className="space-y-1 text-[11.5px]">
          <span className="font-semibold text-[#5B6B7F]">HUD Header Label</span>
          <input
            type="text"
            value={draft.headerTitle}
            maxLength={22}
            onChange={(e) => updateDraft({ headerTitle: e.target.value })}
            className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2.5 py-1.5 text-[12px] font-mono text-[#0E1D30]"
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={handleSaveLocal}
            className="w-full py-1.5 rounded-lg border border-[#D4DCE6] bg-[#0E1D30] text-white text-[12px] font-semibold hover:opacity-90 cursor-pointer"
          >
            Save to My Skins
          </button>
        </div>
      </div>

      {/* 5 Color Pickers */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {([
          { key: 'bgColor', label: 'Background' },
          { key: 'borderColor', label: 'Border' },
          { key: 'accentColor', label: 'Accent' },
          { key: 'labelColor', label: 'Labels' },
          { key: 'valueColor', label: 'Values' },
        ] as const).map((field) => (
          <label
            key={field.key}
            className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-[11.5px] cursor-pointer"
          >
            <div className="min-w-0">
              <div className="font-semibold text-[#0E1D30]">{field.label}</div>
              <div className="font-mono text-[10.5px] text-[#64748B]">{draft[field.key]}</div>
            </div>
            <input
              type="color"
              value={draft[field.key]}
              onChange={(e) => updateDraft({ [field.key]: e.target.value.toUpperCase() })}
              className="w-6 h-6 rounded border border-slate-300 bg-white cursor-pointer p-0 shrink-0"
            />
          </label>
        ))}
      </div>

      {/* Extra Visual Controls matching CorePulse Skins Website */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <label className="space-y-1 text-[11.5px]">
          <span className="font-semibold text-[#5B6B7F]">Font Family</span>
          <select
            value={draft.fontFamily ?? 'mono'}
            onChange={(e) => updateDraft({ fontFamily: e.target.value as CorePulseSkin['fontFamily'] })}
            className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2 py-1.5 text-[12px] text-[#0E1D30]"
          >
            <option value="mono">JetBrains Mono</option>
            <option value="system-mono">System Mono</option>
            <option value="sans">Plus Jakarta Sans</option>
          </select>
        </label>
        <label className="space-y-1 text-[11.5px]">
          <span className="font-semibold text-[#5B6B7F]">Padding</span>
          <select
            value={draft.paddingScale ?? 'normal'}
            onChange={(e) => updateDraft({ paddingScale: e.target.value as CorePulseSkin['paddingScale'] })}
            className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2 py-1.5 text-[12px] text-[#0E1D30]"
          >
            <option value="tight">Tight</option>
            <option value="normal">Normal</option>
            <option value="comfortable">Comfortable</option>
          </select>
        </label>
        <label className="space-y-1 text-[11.5px]">
          <span className="font-semibold text-[#5B6B7F]">Border Style</span>
          <select
            value={draft.borderStyle ?? 'solid'}
            onChange={(e) => updateDraft({ borderStyle: e.target.value as CorePulseSkin['borderStyle'] })}
            className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2 py-1.5 text-[12px] text-[#0E1D30]"
          >
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="none">None</option>
          </select>
        </label>
        <label className="space-y-1 text-[11.5px]">
          <span className="font-semibold text-[#5B6B7F] flex items-center justify-between">
            <span>Glow</span>
            <span className="font-mono text-[#64748B]">{draft.glowStrength ?? 0}px</span>
          </span>
          <input
            type="range"
            min={0}
            max={24}
            value={draft.glowStrength ?? 0}
            onChange={(e) => updateDraft({ glowStrength: Number(e.target.value) })}
            className="w-full core-slider mt-1"
          />
        </label>
        <label className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-[11.5px] cursor-pointer self-end">
          <span className="font-semibold text-[#0E1D30]">Backdrop Blur</span>
          <input
            type="checkbox"
            checked={draft.backdropBlur !== false}
            onChange={(e) => updateDraft({ backdropBlur: e.target.checked })}
            className="rounded accent-[#1652A8]"
          />
        </label>
      </div>

      {/* Standalone Skin Maker Website Bundle + MIT License Note */}
      <div className="rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] p-3.5 text-[11.5px] text-[#475569] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <Globe className="w-4 h-4 text-[#1652A8] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="text-[#0E1D30]">Community Skin Maker Website Included (MIT — Copyright (c) 2026 Kartiik):</strong>{' '}
            Host the standalone <code className="font-mono text-[11px] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">CorePulse-Skins</code> site with 6 templates, 8 ready-made skins, instant <code className="font-mono text-[11px] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">.cpskin.json</code> downloads, and GitHub Issue moderation (<code className="font-mono text-[11px] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">pending-review</code> / <code className="font-mono text-[11px] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">on-hold</code> / <code className="font-mono text-[11px] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">approved</code> / <code className="font-mono text-[11px] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">rejected</code>) with <code className="font-mono text-[11px] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">RULES.md</code> enforcement.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="https://kartiik-star.github.io/CorePulse-Skins/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-[11.5px] font-semibold hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            Open Skins Site
          </a>
          <button
            type="button"
            onClick={async () => {
              try {
                const bytes = await downloadSkinSiteZip();
                onNotice(`Saved CorePulse-Skins-Website.zip (${Math.round(bytes / 1024)} KB) — ready to extract.`);
              } catch (err) {
                onNotice(err instanceof Error ? err.message : 'Failed to build Skin Site zip.');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1652A8] bg-white text-[#1652A8] text-[11.5px] font-semibold hover:bg-[#F0F6FE] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Skin Site (.zip)
          </button>
        </div>
      </div>
    </section>
  );
}
