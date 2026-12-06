"use client";

import React from 'react';
import { Palette, Check, Sparkles, RotateCcw } from 'lucide-react';
import {
  THEME_PRESETS,
  BACKGROUND_PRESETS,
  BackgroundPreset,
  CustomThemeSettings,
  ThemePreset,
} from '@/lib/themeManager';

export interface ThemeCustomizerSectionProps {
  themeSettings: CustomThemeSettings;
  tempHex: string;
  assistantResetDone: boolean;
  onSelectPreset: (preset: ThemePreset) => void;
  onSelectBackground: (bg: BackgroundPreset) => void;
  onCustomHexChange: (hex: string) => void;
  onToggleOption: (key: 'darkModeCanvas' | 'compactDensity' | 'showDonutMeters') => void;
  onResetAssistant: () => void;
}

export function ThemeCustomizerSection({
  themeSettings,
  tempHex,
  assistantResetDone,
  onSelectPreset,
  onSelectBackground,
  onCustomHexChange,
  onToggleOption,
  onResetAssistant,
}: ThemeCustomizerSectionProps) {
  return (
        <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border p-6 shadow-xs space-y-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-deepBlack-border">
              <div className="flex items-center gap-2.5">
                <Palette className="w-5 h-5 text-primary" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white font-headline">Appearance & Custom Themes</h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Personalize brand accents, contrast, and visual metrics</span>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/30 text-primary border border-orange-200 dark:border-orange-800/40">
                Live Preview
              </span>
            </div>

            {/* Presets Gallery */}
            <div className="mt-5 space-y-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Curated Brand Palettes</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {THEME_PRESETS.map((p) => {
                  const isSelected = !themeSettings.isCustom && themeSettings.presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => onSelectPreset(p)}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 relative group ${
                        isSelected
                          ? 'border-slate-900 ring-2 ring-slate-900/10 bg-slate-50/60 shadow-xs dark:border-primary dark:ring-primary/20 dark:bg-deepBlack-hover'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/40 dark:border-deepBlack-border dark:hover:border-slate-700 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div
                          className="w-5 h-5 rounded-full shadow-2xs border border-white dark:border-deepBlack-border"
                          style={{ backgroundColor: p.primary }}
                        />
                        {isSelected && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white" />}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white block truncate leading-tight">{p.name}</span>
                        <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">{p.primary}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background Canvas Styling Selector */}
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-deepBlack-border space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Canvas Background Style</label>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block">Default Super White delivers a native app appearance</span>
                </div>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-deepBlack-sidebar px-2 py-0.5 rounded-full border border-slate-200 dark:border-deepBlack-border">
                  {BACKGROUND_PRESETS.find(b => b.id === (themeSettings.backgroundId || 'super-white'))?.name || 'Native Super White'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BACKGROUND_PRESETS.map((bg) => {
                  const isSelected = (themeSettings.backgroundId || 'super-white') === bg.id;
                  return (
                    <button
                      key={bg.id}
                      onClick={() => onSelectBackground(bg)}
                      className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 relative group ${
                        isSelected
                          ? 'border-slate-900 ring-2 ring-slate-900/10 bg-slate-50 shadow-xs dark:border-primary dark:ring-primary/20 dark:bg-deepBlack-hover'
                          : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/50 dark:border-deepBlack-border dark:hover:border-slate-700 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-lg border border-slate-300 dark:border-deepBlack-border shadow-2xs shrink-0 mt-0.5"
                        style={{ backgroundColor: bg.bgHex }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                            {bg.name}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white shrink-0" />}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block line-clamp-2 mt-0.5 leading-tight">
                          {bg.description}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Hex Color Picker */}
            <div className="mt-5 pt-5 border-t border-slate-100 dark:border-deepBlack-border space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Custom Primary Color
                </label>
                {themeSettings.isCustom && (
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/40">
                    Active Custom Color
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="relative w-12 h-10 rounded-xl overflow-hidden border border-slate-200 dark:border-deepBlack-border shrink-0 cursor-pointer shadow-2xs">
                  <input aria-label="Primary brand color picker"
                    type="color"
                    value={tempHex}
                    onChange={(e) => onCustomHexChange(e.target.value)}
                    className="absolute -inset-2 w-16 h-16 cursor-pointer border-0 p-0"
                  />
                </div>
                <div className="flex-1 relative">
                  <input aria-label="Primary brand color hex"
                    type="text"
                    value={tempHex}
                    onChange={(e) => onCustomHexChange(e.target.value)}
                    placeholder="#EB5A19"
                    maxLength={7}
                    className="w-full px-3 py-2 text-xs font-mono font-bold uppercase bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-slate-900 dark:bg-deepBlack-canvas dark:border-deepBlack-border dark:text-white dark:hover:bg-deepBlack-sidebar dark:focus:bg-deepBlack-canvas"
                  />
                </div>
                <button
                  onClick={() => onCustomHexChange(tempHex)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary-hover transition-all active:scale-95 shrink-0"
                >
                  Apply
                </button>
              </div>
            </div>

            {/* Live Interactive Preview Box */}
            <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-deepBlack-sidebar border border-slate-200/80 dark:border-deepBlack-border space-y-3">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
                Live Theme Preview
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  className="px-3 py-1.5 rounded-lg text-white text-xs font-bold shadow-xs transition-all"
                  style={{ backgroundColor: 'var(--primary, #EB5A19)' }}
                >
                  Active Button
                </button>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-bold border"
                  style={{
                    backgroundColor: 'var(--primary-subtle, #FFF7ED)',
                    color: 'var(--primary, #EB5A19)',
                    borderColor: 'var(--primary-hover, #D4490E)'
                  }}
                >
                  Primary Badge
                </span>
                <span className="text-xs font-bold" style={{ color: 'var(--primary, #EB5A19)' }}>
                  Accent Text
                </span>
              </div>
            </div>

            {/* Display Options */}
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-deepBlack-border space-y-2.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Visual Options</label>
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 block">Show Mini Donut Meters</span>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">Render SVG circular meters inside KPI cards</span>
                </div>
                <input aria-label="Show KPI donut visual meters"
                  type="checkbox"
                  checked={themeSettings.showDonutMeters}
                  onChange={() => onToggleOption('showDonutMeters')}
                  className="w-4 h-4 accent-primary rounded cursor-pointer"
                />
              </div>

              {/* Reset AI Assistant FAB Position */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-deepBlack-border">
                <div>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 block">Reset AI Assistant Position</span>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">Restore the floating assistant button to the default corner</span>
                </div>
                <button
                  type="button"
                  onClick={onResetAssistant}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-deepBlack-border text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-deepBlack-hover transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>{assistantResetDone ? 'Reset!' : 'Reset Position'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-600 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-deepBlack-border flex items-center justify-between">
            <span>Theme auto-persists in your browser cache</span>
            <span className="font-mono">CSS: var(--primary)</span>
          </div>
        </div>
  );
}
