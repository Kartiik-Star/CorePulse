import { RotateCcw, Snowflake } from 'lucide-react';
import type { AccentThemeId, AppSettings, ChristmasConfig, GpuDisplayMode, LightsStyle, SeasonalTint, SnowFlakeSize, SnowFlakeStyle } from '../types';
import { ACCENT_THEMES } from '../utils/benchSuite';
import { DEFAULT_CHRISTMAS_CONFIG } from '../utils/seasonalTheme';
import { COLOR_SWATCHES } from '../utils/telemetry';

interface SettingsViewProps {
  settings: AppSettings;
  isNativeDesktop?: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetDefaults: () => void;
  onOpenOnboarding?: () => void;
}

const GPU_OPTIONS: Array<{ value: GpuDisplayMode; label: string }> = [
  { value: 'auto', label: 'Auto (Prefer Discrete)' },
  { value: 'discrete', label: 'Discrete Only' },
  { value: 'all', label: 'Show All GPUs' },
  { value: 'hidden', label: 'Hidden' },
];

const ACCENT_LIST: AccentThemeId[] = ['blue', 'emerald', 'indigo', 'amber', 'crimson'];

export function SettingsView({ settings, isNativeDesktop = false, onUpdateSettings, onResetDefaults, onOpenOnboarding }: SettingsViewProps) {
  const xmas = settings.christmas ?? DEFAULT_CHRISTMAS_CONFIG;
  const updateXmas = (patch: Partial<ChristmasConfig>) =>
    onUpdateSettings({ christmas: { ...xmas, ...patch } });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-[#0E1D30]">Preferences &amp; Customization</h2>
          <p className="text-xs text-slate-500">All settings persist locally and export portably with your profile.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E1D30] text-white text-xs font-semibold hover:bg-[#19304D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Setup Wizard
            </button>
          )}
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-xs font-semibold text-[#0E1D30] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Defaults
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Appearance & Workspace Customization */}
        <div className="sm:col-span-2 bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold tracking-[0.04em] text-[#5B6B7F]">Appearance &amp; Workspace</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pick an accent color, switch between Simple Gamer Mode and Pro Mode, or tighten card spacing.
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#64748B]">Press Ctrl+K / ⌘K anytime</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_auto_auto] gap-5 items-start pt-1">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#0E1D30]">Accent Theme</span>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_LIST.map((id) => {
                  const theme = ACCENT_THEMES[id];
                  const active = settings.accentTheme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-label={`Set accent theme to ${theme.label}`}
                      aria-pressed={active}
                      title={theme.label}
                      onClick={() => onUpdateSettings({ accentTheme: id })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-[#0E1D30] bg-[#F1F5F9] text-[#0E1D30]'
                          : 'border-[#DCE3EC] bg-white text-[#5B6B7F] hover:text-[#0E1D30]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: theme.primary }}
                        aria-hidden="true"
                      />
                      <span>{theme.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#0E1D30]">Interface Mode</span>
              <div className="inline-flex items-center gap-2.5 h-[34px]">
                <span
                  className={`text-xs font-semibold ${
                    settings.uiMode === 'simple' ? 'text-[#0E1D30]' : 'text-slate-500'
                  }`}
                >
                  Simple
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.uiMode === 'pro'}
                  aria-label="Toggle between Simple and Pro mode"
                  onClick={() =>
                    onUpdateSettings({ uiMode: settings.uiMode === 'pro' ? 'simple' : 'pro' })
                  }
                  style={
                    settings.uiMode === 'pro'
                      ? { backgroundColor: ACCENT_THEMES[settings.accentTheme]?.primary ?? '#1652A8' }
                      : undefined
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                    settings.uiMode === 'pro' ? '' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      settings.uiMode === 'pro' ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
                <span
                  className={`text-xs font-semibold ${
                    settings.uiMode === 'pro' ? 'text-[#0E1D30]' : 'text-slate-500'
                  }`}
                >
                  Pro
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#0E1D30]">Card Density</span>
              <div className="inline-flex p-0.5 rounded-lg bg-[#EEF2F6]" role="group" aria-label="Card density">
                {(['comfortable', 'compact'] as const).map((density) => (
                  <button
                    key={density}
                    type="button"
                    onClick={() => onUpdateSettings({ cardDensity: density })}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      settings.cardDensity === density ? 'bg-[#0E1D30] text-white' : 'text-slate-600 hover:text-[#0E1D30]'
                    }`}
                  >
                    {density === 'comfortable' ? 'Comfortable' : 'Compact'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Telemetry & Polling */}
        <div className="bg-white rounded-xl border border-[#E5EBF2] p-4 space-y-4">
          <h3 className="text-xs font-bold tracking-[0.04em] text-[#5B6B7F]">Telemetry</h3>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#0E1D30]">Temperature Unit</span>
            <div className="inline-flex p-0.5 rounded-lg bg-[#EEF2F6]">
              <button
                type="button"
                aria-label="Use Celsius unit"
                onClick={() => onUpdateSettings({ tempUnit: 'C' })}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  settings.tempUnit === 'C' ? 'bg-[#0E1D30] text-white' : 'text-slate-600 hover:text-[#0E1D30]'
                }`}
              >
                °C
              </button>
              <button
                type="button"
                aria-label="Use Fahrenheit unit"
                onClick={() => onUpdateSettings({ tempUnit: 'F' })}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  settings.tempUnit === 'F' ? 'bg-[#0E1D30] text-white' : 'text-slate-600 hover:text-[#0E1D30]'
                }`}
              >
                °F
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="polling-interval" className="block text-sm font-medium text-[#0E1D30]">
              Polling Interval
            </label>
            <select
              id="polling-interval"
              value={settings.pollingMs}
              onChange={(e) => onUpdateSettings({ pollingMs: Number(e.target.value) })}
              className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0E1D30] outline-none focus:border-[#1652A8]"
            >
              <option value={500}>500 ms (Responsive)</option>
              <option value={1000}>1000 ms (Balanced Default)</option>
              <option value={2000}>2000 ms (Low Overhead)</option>
              <option value={5000}>5000 ms (Battery Saver)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gpu-mode" className="block text-sm font-medium text-[#0E1D30]">
              GPU Visibility Mode
            </label>
            <select
              id="gpu-mode"
              value={settings.gpuDisplayMode}
              onChange={(e) => onUpdateSettings({ gpuDisplayMode: e.target.value as GpuDisplayMode })}
              className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0E1D30] outline-none focus:border-[#1652A8]"
            >
              {GPU_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="alert-temp" className="font-semibold text-[#0E1D30]">
                Thermal Alert Warning
              </label>
              <span className="font-mono tabular-nums text-[#0B3F7A] font-semibold">
                {settings.tempUnit === 'F' ? `${Math.round((settings.alertTempC * 9) / 5 + 32)}°F` : `${settings.alertTempC}°C`}
              </span>
            </div>
            <input
              id="alert-temp"
              type="range"
              min={60}
              max={100}
              value={settings.alertTempC}
              onChange={(e) => onUpdateSettings({ alertTempC: Number(e.target.value) })}
              className="w-full core-slider"
            />
          </div>
        </div>

        {/* Window & System Behavior */}
        <div className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
          <h3 className="text-xs font-bold tracking-[0.04em] text-[#5B6B7F]">Desktop &amp; Elevation</h3>

          <ToggleRow
            label="Anti-Cheat Safe Mode (Default ON)"
            description="Zero DLL injection, zero game hooks, read-only OS sensors — locks tuning writes"
            checked={settings.safeMode}
            onChange={(v) => onUpdateSettings({ safeMode: v })}
          />
          <ToggleRow
            label="Always on Top (Overlay)"
            description="Keep mini telemetry above games and windows"
            checked={settings.overlayAlwaysOnTop}
            onChange={(v) => onUpdateSettings({ overlayAlwaysOnTop: v })}
          />
          <ToggleRow
            label="Show FPS & 1% Low Counter"
            description="Display read-only frame rate telemetry in overlay"
            checked={settings.showFpsInOverlay}
            onChange={(v) => onUpdateSettings({ showFpsInOverlay: v })}
          />
          <ToggleRow
            label="Minimize to System Tray"
            description="Keep polling active in the notification area"
            checked={settings.minimizeToTray}
            onChange={(v) => onUpdateSettings({ minimizeToTray: v })}
          />
          {!isNativeDesktop && (
            <ToggleRow
              label="Simulate Non-Admin Mode"
              description="Preview the elevation banner and restricted sensors"
              checked={settings.simulateNonAdmin}
              onChange={(v) => onUpdateSettings({ simulateNonAdmin: v })}
            />
          )}
        </div>

        {/* Editable Christmas & Snow Seasonal Theme */}
        <div className="sm:col-span-2 bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#EBF3FD] text-[#1652A8] flex items-center justify-center shrink-0">
                <Snowflake className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-[13px] font-bold text-[#0E1D30]">Christmas &amp; Winter Snow (Editable)</h3>
                <p className="text-[11px] text-slate-500">
                  Customize falling snow, flake style, string lights, seasonal tint, and your greeting — auto-on in December.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateXmas({ ...DEFAULT_CHRISTMAS_CONFIG, enabled: true })}
                className="px-2.5 py-1.5 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] text-[11px] font-semibold text-[#0E1D30] hover:bg-[#EEF2F6] cursor-pointer whitespace-nowrap"
              >
                Reset Holiday
              </button>
              <ToggleRow
                label="Festive Mode"
                description=""
                checked={xmas.enabled}
                onChange={(v) => updateXmas({ enabled: v })}
              />
            </div>
          </div>

          {xmas.enabled && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#EEF2F6]">
              <div className="space-y-3.5">
                <ToggleRow
                  label="Falling Snow"
                  description="Smooth falling snow with crisp light & dark contrast"
                  checked={xmas.snowEnabled}
                  onChange={(v) => updateXmas({ snowEnabled: v })}
                />

                <div className={`space-y-3.5 transition-opacity ${xmas.snowEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="snow-intensity" className="font-semibold text-[#0E1D30]">Snowfall Density</label>
                      <span className="font-mono tabular-nums text-[#0B3F7A] font-semibold">{xmas.snowIntensity} flakes</span>
                    </div>
                    <input
                      id="snow-intensity"
                      type="range"
                      min={10}
                      max={120}
                      disabled={!xmas.snowEnabled}
                      value={xmas.snowIntensity}
                      onChange={(e) => updateXmas({ snowIntensity: Number(e.target.value) })}
                      className="w-full core-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="snow-speed" className="font-semibold text-[#0E1D30]">Fall Speed</label>
                      <span className="font-mono tabular-nums text-[#0B3F7A] font-semibold">{xmas.snowSpeed.toFixed(1)}×</span>
                    </div>
                    <input
                      id="snow-speed"
                      type="range"
                      min={0.3}
                      max={2.5}
                      step={0.1}
                      disabled={!xmas.snowEnabled}
                      value={xmas.snowSpeed}
                      onChange={(e) => updateXmas({ snowSpeed: Number(e.target.value) })}
                      className="w-full core-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="snow-drift" className="font-semibold text-[#0E1D30]">Wind Drift</label>
                      <span className="font-mono tabular-nums text-[#0B3F7A] font-semibold">{xmas.snowDrift}%</span>
                    </div>
                    <input
                      id="snow-drift"
                      type="range"
                      min={0}
                      max={100}
                      disabled={!xmas.snowEnabled}
                      value={xmas.snowDrift}
                      onChange={(e) => updateXmas({ snowDrift: Number(e.target.value) })}
                      className="w-full core-slider"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3.5">
                <div className={`space-y-3.5 transition-opacity ${xmas.snowEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0E1D30]">Flake Style</span>
                    <div className="inline-flex p-0.5 rounded-lg bg-[#EEF2F6]" role="group" aria-label="Snow flake style">
                      {(['flakes', 'dots', 'mixed'] as SnowFlakeStyle[]).map((style) => (
                        <button
                          key={style}
                          type="button"
                          disabled={!xmas.snowEnabled}
                          onClick={() => updateXmas({ snowStyle: style })}
                          className={`px-3 py-1 rounded-md text-[11.5px] font-semibold capitalize cursor-pointer ${
                            xmas.snowStyle === style ? 'bg-[#0E1D30] text-white' : 'text-slate-600 hover:text-[#0E1D30]'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0E1D30]">Flake Size</span>
                    <div className="inline-flex p-0.5 rounded-lg bg-[#EEF2F6]" role="group" aria-label="Snow flake size">
                      {(['small', 'medium', 'large'] as SnowFlakeSize[]).map((size) => (
                        <button
                          key={size}
                          type="button"
                          disabled={!xmas.snowEnabled}
                          onClick={() => updateXmas({ snowSize: size })}
                          className={`px-3 py-1 rounded-md text-[11.5px] font-semibold capitalize cursor-pointer ${
                            xmas.snowSize === size ? 'bg-[#0E1D30] text-white' : 'text-slate-600 hover:text-[#0E1D30]'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <ToggleRow
                  label="String Lights"
                  description="Twinkling fairy lights hanging along the top edge"
                  checked={xmas.lightsEnabled}
                  onChange={(v) => updateXmas({ lightsEnabled: v })}
                />

                <div className={`flex flex-wrap items-center justify-between gap-2 transition-opacity ${xmas.lightsEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
                  <span className="text-xs font-semibold text-[#0E1D30]">Lights Palette</span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#EEF2F6]" role="group" aria-label="Christmas lights palette">
                    {(['classic', 'warm', 'icy'] as LightsStyle[]).map((style) => (
                      <button
                        key={style}
                        type="button"
                        disabled={!xmas.lightsEnabled}
                        onClick={() => updateXmas({ lightsStyle: style })}
                        className={`px-3 py-1 rounded-md text-[11.5px] font-semibold capitalize cursor-pointer ${
                          xmas.lightsStyle === style ? 'bg-[#0E1D30] text-white' : 'text-slate-600 hover:text-[#0E1D30]'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0E1D30]">Backdrop Tint</span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#EEF2F6]" role="group" aria-label="Seasonal backdrop tint">
                    {(['none', 'winter', 'festive'] as SeasonalTint[]).map((tint) => (
                      <button
                        key={tint}
                        type="button"
                        onClick={() => updateXmas({ paletteTint: tint })}
                        className={`px-3 py-1 rounded-md text-[11.5px] font-semibold capitalize cursor-pointer ${
                          xmas.paletteTint === tint ? 'bg-[#0E1D30] text-white' : 'text-slate-600 hover:text-[#0E1D30]'
                        }`}
                      >
                        {tint}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="xmas-greeting" className="text-xs font-semibold text-[#0E1D30]">
                      Holiday Greeting Text
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={xmas.greetingEnabled}
                        onChange={(e) => updateXmas({ greetingEnabled: e.target.checked })}
                        className="accent-[#0E1D30]"
                      />
                      Show
                    </label>
                  </div>
                  <input
                    id="xmas-greeting"
                    type="text"
                    maxLength={48}
                    value={xmas.greetingText}
                    onChange={(e) => updateXmas({ greetingText: e.target.value })}
                    placeholder="Merry Christmas!"
                    className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0E1D30] outline-none focus:border-[#1652A8]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Overlay Appearance */}
        <div className="sm:col-span-2 bg-white rounded-xl border border-[#E5EBF2] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold tracking-[0.04em] text-[#5B6B7F]">Overlay Styling</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Adjust transparency and color mode shared with the Overlay tab.</p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0E1D30] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.overlayAutoColor}
                onChange={(e) => onUpdateSettings({ overlayAutoColor: e.target.checked })}
                className="rounded border-slate-300 accent-[#0E1D30]"
              />
              Auto-color by temperature
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center pt-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="settings-opacity" className="font-semibold text-[#0E1D30]">
                  Background Opacity
                </label>
                <span className="font-mono tabular-nums text-slate-600">{settings.overlayOpacity}%</span>
              </div>
              <input
                id="settings-opacity"
                type="range"
                min={15}
                max={100}
                value={settings.overlayOpacity}
                onChange={(e) => onUpdateSettings({ overlayOpacity: Number(e.target.value) })}
                className="w-full core-slider"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Set text color to ${swatch.name}`}
                    title={swatch.name}
                    onClick={() => onUpdateSettings({ overlayTextColor: swatch.hex, overlayAutoColor: false })}
                    style={{ backgroundColor: swatch.hex }}
                    className={`w-6 h-6 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                      settings.overlayTextColor.toLowerCase() === swatch.hex.toLowerCase()
                        ? 'border-[#0E1D30] ring-2 ring-[#1652A8]/30'
                        : 'border-slate-300'
                    }`}
                  />
                ))}
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-600 cursor-pointer shrink-0">
                <span>Custom</span>
                <input
                  type="color"
                  aria-label="Pick custom color"
                  value={settings.overlayTextColor}
                  onChange={(e) => onUpdateSettings({ overlayTextColor: e.target.value, overlayAutoColor: false })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Privacy Promise & Support StatDeck */}
        <div className="sm:col-span-2 bg-[#F0F6FE] rounded-xl border border-[#C9DDF8] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-2xl">
            <h3 className="text-[13px] font-bold text-[#0E1D30]">Zero Data Collection · Built by a Tech Lover</h3>
            <p className="text-[11.5px] text-[#475569] leading-relaxed">
              I do not collect any data — no tracking, no telemetry, no ads, and no accounts. Just a tech lover building free open-source tools to make life easier. Share this project and give it a star on GitHub to help get it code-signed via SignPath and keep improving it!
            </p>
          </div>
          <a
            href="https://github.com/Kartiik-Star/StatDeck"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0E1D30] text-white text-[11.5px] font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
          >
            Star on GitHub
          </a>
        </div>
      </div>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-[#0E1D30]">{label}</div>
        <div className="text-[11px] text-slate-500">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
          checked ? 'bg-[#0E1D30]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
