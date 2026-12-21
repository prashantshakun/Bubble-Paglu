import { X } from 'lucide-react';
import React, { useState } from 'react';
import { BUBBLE_TYPE_CATALOG } from '../game/constants';
import type { AccessibilitySettings, AudioSettings, PlayerSave } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  save: PlayerSave;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onUpdateAccessibility: (patch: Partial<AccessibilitySettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  onUpdateAudio,
  onUpdateAccessibility,
  onClose,
}) => {
  const [section, setSection] = useState<'controls' | 'bubbles' | 'about'>('controls');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#101830] text-slate-100 shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-xl font-bold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/8 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex gap-2 border-b border-white/10 px-5 py-2.5">
          {(['controls', 'bubbles', 'about'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setSection(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                section === tab ? 'bg-amber-400 text-slate-950' : 'bg-white/8 text-slate-300'
              }`}
            >
              {tab === 'bubbles' ? '25 Bubble Types' : tab === 'about' ? 'Help & Legal' : 'Audio & Access'}
            </button>
          ))}
        </div>

        <div className="game-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {section === 'controls' && (
            <>
              <ToggleRow
                label="Sound Effects"
                checked={save.audio.sfxEnabled}
                onChange={(v) => onUpdateAudio({ sfxEnabled: v })}
              />
              <SliderRow
                label="SFX Volume"
                value={save.audio.sfxVolume}
                min={0}
                max={1}
                step={0.05}
                onChange={(v) => onUpdateAudio({ sfxVolume: v })}
              />
              <ToggleRow
                label="Ambient Music"
                checked={save.audio.musicEnabled}
                onChange={(v) => onUpdateAudio({ musicEnabled: v })}
              />
              <ToggleRow
                label="Vibration / Haptics"
                checked={save.audio.vibrationEnabled}
                onChange={(v) => onUpdateAudio({ vibrationEnabled: v })}
              />

              <hr className="border-white/10" />

              <ToggleRow
                label="Colorblind Symbols"
                hint="Adds unique geometric icons inside each bubble"
                checked={save.accessibility.colorblindSymbols}
                onChange={(v) => onUpdateAccessibility({ colorblindSymbols: v })}
              />
              <ToggleRow
                label="High-Contrast Mode"
                checked={save.accessibility.highContrast}
                onChange={(v) => onUpdateAccessibility({ highContrast: v })}
              />
              <ToggleRow
                label="Reduced Motion"
                checked={save.accessibility.reducedMotion}
                onChange={(v) => onUpdateAccessibility({ reducedMotion: v })}
              />
              <ToggleRow
                label="Tap-to-Shoot Mode"
                hint="Off = drag to aim & release to shoot"
                checked={save.accessibility.tapToShoot}
                onChange={(v) => onUpdateAccessibility({ tapToShoot: v })}
              />
              <ToggleRow
                label="Left-Handed Controls"
                checked={save.accessibility.leftHanded}
                onChange={(v) => onUpdateAccessibility({ leftHanded: v })}
              />
              <SliderRow
                label="Aim Sensitivity"
                value={save.accessibility.aimSensitivity}
                min={0.6}
                max={1.4}
                step={0.1}
                onChange={(v) => onUpdateAccessibility({ aimSensitivity: v })}
              />

              <div className="pt-2">
                <PWAInstallButton />
              </div>
            </>
          )}

          {section === 'bubbles' && (
            <div className="space-y-2.5">
              {BUBBLE_TYPE_CATALOG.map((meta) => (
                <div
                  key={meta.type}
                  className="rounded-xl border border-white/8 bg-white/5 px-3.5 py-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-white">{meta.label}</span>
                    <span className="text-[11px] text-amber-300 tabular-nums">+{meta.scoreBonus} pts</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{meta.rule}</p>
                </div>
              ))}
            </div>
          )}

          {section === 'about' && (
            <div className="space-y-4 text-xs leading-relaxed text-slate-300">
              <div>
                <h3 className="font-display text-sm font-bold text-white">Controls</h3>
                <p className="mt-1">
                  Drag to aim and release to fire (or toggle Tap-to-Shoot). Tap the side next-bubble cradle or Swap button to swap colors. Desktop keys: Arrow/A-D to aim, Space/Up to shoot, Shift/C to swap, H for hint, P/Esc to pause.
                </p>
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-white">Privacy Policy</h3>
                <p className="mt-1">
                  Bubble Paglu runs offline-first. Your progress, settings, and scores remain on your device inside IndexedDB and localStorage. Optional cloud sync via Hostinger PHP/MySQL backend is documented separately and disabled until configured.
                </p>
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-white">Terms & Support</h3>
                <p className="mt-1">
                  All levels are completable without purchases. Package ID: com.paglu.bubbleshooter. Coins and boosters earned in-game are virtual items with no cash value.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ToggleRow: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, hint, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3">
    <div>
      <div className="text-sm font-medium text-white">{label}</div>
      {hint && <div className="text-[11px] text-slate-400">{hint}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${
        checked ? 'bg-amber-400' : 'bg-slate-700'
      }`}
    >
      <span
        className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
}> = ({ label, value, min, max, step, onChange }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-sm font-medium text-white">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-36 accent-amber-400"
    />
  </div>
);
