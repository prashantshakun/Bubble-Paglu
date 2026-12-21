import { ArrowLeft, Check, Coins, Lock, Palette, Sparkles } from 'lucide-react';
import React, { useState } from 'react';
import { BOOSTER_CATALOG } from '../game/constants';
import { THEMES } from '../game/themes';
import type { BoosterType, BubbleVisualStyle, PlayerSave, ShooterStyle } from '../game/types';

interface ShopAndThemesScreenProps {
  save: PlayerSave;
  onBuyBooster: (booster: BoosterType, cost: number) => void;
  onSelectOrBuyTheme: (themeId: string, cost: number) => void;
  onSetBubbleStyle: (style: BubbleVisualStyle) => void;
  onSetShooterStyle: (style: ShooterStyle) => void;
  onBack: () => void;
}

const BUBBLE_STYLES: Array<{ id: BubbleVisualStyle; label: string }> = [
  { id: 'jewel', label: 'Jewel' },
  { id: 'glossy', label: 'Glossy' },
  { id: 'matte', label: 'Matte' },
  { id: 'neon', label: 'Neon' },
  { id: 'minimal', label: 'Minimal' },
];

const SHOOTER_STYLES: Array<{ id: ShooterStyle; label: string }> = [
  { id: 'royal', label: 'Royal Gold' },
  { id: 'classic', label: 'Classic Steel' },
  { id: 'cyber', label: 'Cyber Cyan' },
  { id: 'crystal', label: 'Crystal Prism' },
];

export const ShopAndThemesScreen: React.FC<ShopAndThemesScreenProps> = ({
  save,
  onBuyBooster,
  onSelectOrBuyTheme,
  onSetBubbleStyle,
  onSetShooterStyle,
  onBack,
}) => {
  const [tab, setTab] = useState<'boosters' | 'themes' | 'styles'>('boosters');

  return (
    <div className="flex h-full w-full flex-col bg-[#0b1124] text-slate-100">
      <header className="safe-top flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/8 hover:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-display text-xl font-bold text-white">Shop & Customize</h1>
            <p className="text-xs text-slate-400">Spend earned coins · No real money required</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 font-display text-sm font-bold text-amber-300 tabular-nums">
          <Coins className="h-4 w-4 text-amber-400" />
          {save.coins.toLocaleString()}
        </div>
      </header>

      <div className="flex gap-2 border-b border-white/10 px-4 py-2.5">
        {(['boosters', 'themes', 'styles'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold capitalize transition ${
              tab === t ? 'bg-amber-400 text-slate-950' : 'bg-white/8 text-slate-300 hover:bg-white/15'
            }`}
          >
            {t === 'boosters' && <Sparkles className="h-3.5 w-3.5" />}
            {t === 'themes' && <Palette className="h-3.5 w-3.5" />}
            {t}
          </button>
        ))}
      </div>

      <main className="game-scroll flex-1 overflow-y-auto px-4 py-4 pb-10">
        <div className="mx-auto max-w-2xl">
          {tab === 'boosters' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {BOOSTER_CATALOG.map((b) => {
                const qty = save.inventory[b.type] ?? 0;
                const canAfford = save.coins >= b.costCoins;
                return (
                  <div
                    key={b.type}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121c38] p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: b.accent }}
                        />
                        <h3 className="truncate font-display text-base font-semibold text-white">{b.label}</h3>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{b.description}</p>
                      <p className="mt-1.5 text-[11px] font-medium text-sky-300 tabular-nums">
                        Owned: {qty}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyBooster(b.type, b.costCoins)}
                      className="flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-500 tabular-nums"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      {b.costCoins}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'themes' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {THEMES.map((t) => {
                const unlocked = save.cosmetics.unlockedThemes.includes(t.id) || t.cost === 0;
                const equipped = save.cosmetics.themeId === t.id;
                const canAfford = save.coins >= t.cost;
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrBuyTheme(t.id, t.cost)}
                    className={`flex flex-col overflow-hidden rounded-2xl border text-left transition active:scale-[0.98] ${
                      equipped
                        ? 'border-amber-300 ring-1 ring-amber-300/60'
                        : 'border-white/12 hover:border-white/30'
                    }`}
                  >
                    <div
                      className="flex h-20 items-center justify-center gap-1.5 px-3"
                      style={{
                        background: `linear-gradient(135deg, ${t.bgTop} 0%, ${t.bgMid} 55%, ${t.bgBottom} 100%)`,
                      }}
                    >
                      {t.bubblePalette.slice(0, 4).map((hex, idx) => (
                        <span
                          key={idx}
                          className="h-6 w-6 rounded-full border border-white/35 shadow-sm"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex flex-1 items-center justify-between gap-2 bg-[#121c38] px-3 py-2.5">
                      <span className="truncate text-xs font-semibold text-white">{t.name}</span>
                      {equipped ? (
                        <Check className="h-4 w-4 shrink-0 text-amber-300" />
                      ) : unlocked ? (
                        <span className="text-[11px] font-medium text-sky-300">Use</span>
                      ) : (
                        <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-amber-300 tabular-nums">
                          <Lock className="h-3 w-3" />
                          {t.cost}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'styles' && (
            <div className="flex flex-col gap-6">
              <section>
                <h2 className="mb-3 font-display text-lg font-bold text-white">Bubble Finish</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {BUBBLE_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onSetBubbleStyle(st.id)}
                      className={`rounded-2xl border py-3.5 text-sm font-semibold transition ${
                        save.cosmetics.bubbleStyle === st.id
                          ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                          : 'border-white/10 bg-[#121c38] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="mb-3 font-display text-lg font-bold text-white">Shooter Turret</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {SHOOTER_STYLES.map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => onSetShooterStyle(sh.id)}
                      className={`rounded-2xl border py-3.5 text-sm font-semibold transition ${
                        save.cosmetics.shooterStyle === sh.id
                          ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                          : 'border-white/10 bg-[#121c38] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {sh.label}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
