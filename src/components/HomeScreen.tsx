import {
  Calendar,
  Coins,
  Compass,
  Grid2x2,
  Map as MapIcon,
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  Star,
  User,
} from 'lucide-react';
import React from 'react';
import { getDailySeed } from '../game/rng';
import { getTotalStars } from '../game/progression';
import { getThemeById } from '../game/themes';
import type { GameMode, PlayerSave } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeScreenProps {
  save: PlayerSave;
  onPlayAdventure: (levelId: number) => void;
  onResumeSession: () => void;
  onQuickMode: (mode: GameMode) => void;
  onOpenScreen: (screen: 'modes' | 'map' | 'daily' | 'shop' | 'profile') => void;
  onOpenSettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  save,
  onPlayAdventure,
  onResumeSession,
  onQuickMode,
  onOpenScreen,
  onOpenSettings,
}) => {
  const theme = getThemeById(save.cosmetics.themeId);
  const totalStars = getTotalStars(save);
  const { dateKey } = getDailySeed();
  const dailyDone = save.dailyChallengeDates.includes(dateKey);
  const claimableMissions = save.missions.filter((m) => !m.claimed && m.progress >= m.target).length;
  const nextLevel = save.highestUnlockedLevel;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 52%, ${theme.bgBottom} 100%)`,
      }}
    >
      {/* Atmospheric artwork backdrop */}
      <img
        src="/src/assets/images/bubble_paglu_hero_bg_1797891753695.jpg"
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080e1f]/65 via-transparent to-[#070b18]/90" />

      {/* Minimal top resource bar */}
      <header className="safe-top relative z-10 flex items-center justify-between gap-3 px-4 pt-3 pb-2">
        <div className="flex items-center gap-4 text-sm font-semibold text-white tabular-nums">
          <button
            type="button"
            onClick={() => onOpenScreen('shop')}
            className="flex items-center gap-1.5 rounded-xl bg-black/35 px-3 py-1.5 backdrop-blur-md transition hover:bg-black/50"
            title="Coins"
          >
            <Coins className="h-4 w-4 text-amber-400" />
            <span>{save.coins.toLocaleString()}</span>
          </button>
          <div className="flex items-center gap-1.5 text-amber-200">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            <span>{totalStars}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/35 text-slate-100 backdrop-blur-md transition hover:bg-black/55 active:scale-95"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main focal hero */}
      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 pb-4 text-center">
        <div className="animate-float-slow relative mb-5 h-36 w-36 overflow-hidden rounded-full border-2 border-amber-300/45 bg-[#0c142d] shadow-[0_20px_55px_rgba(37,99,235,0.42)] sm:h-40 sm:w-40">
          <img
            src="/src/assets/images/bubble_paglu_mascot_1797891758523.jpg"
            alt="Bubble Paglu mascot"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>

        <h1 className="font-display text-5xl font-bold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(14,165,233,0.4)] sm:text-6xl">
          Bubble Paglu
        </h1>
        <p className="mt-2 max-w-xs text-sm font-medium text-sky-100/80">
          Level {nextLevel} Adventure · {save.stats.levelsCleared} cleared · Best {save.stats.bestScore.toLocaleString()}
        </p>

        {/* Primary Play CTA */}
        <div className="mt-7 flex w-full flex-col gap-3">
          {save.savedSession && (
            <button
              type="button"
              onClick={onResumeSession}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-emerald-300/40 bg-emerald-500/20 px-6 py-3 text-sm font-semibold text-emerald-100 backdrop-blur-md transition hover:bg-emerald-500/30 active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" />
              Resume Saved Game ({save.savedSession.score.toLocaleString()} pts)
            </button>
          )}

          <button
            type="button"
            onClick={() => onPlayAdventure(nextLevel)}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 px-8 py-4 font-display text-2xl font-bold text-slate-950 shadow-[0_12px_32px_rgba(245,158,11,0.38)] transition hover:brightness-105 active:scale-[0.98]"
          >
            <Play className="h-6 w-6 fill-slate-950" />
            Play Level {nextLevel}
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onQuickMode('classic')}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/18 active:scale-[0.98]"
            >
              <Compass className="h-4 w-4 text-sky-300" />
              Classic
            </button>
            <button
              type="button"
              onClick={() => onQuickMode('daily_challenge')}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/18 active:scale-[0.98]"
            >
              <Calendar className="h-4 w-4 text-amber-300" />
              {dailyDone ? 'Replay Daily' : 'Daily Puzzle'}
            </button>
          </div>
        </div>
      </main>

      {/* Bottom mobile game dock */}
      <nav
        aria-label="Primary navigation"
        className="safe-bottom relative z-10 border-t border-white/10 bg-[#080d1e]/88 px-2 pt-2 pb-2 backdrop-blur-xl"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          <DockBtn icon={Grid2x2} label="Modes" onClick={() => onOpenScreen('modes')} />
          <DockBtn icon={MapIcon} label="Map" onClick={() => onOpenScreen('map')} />
          <DockBtn
            icon={Calendar}
            label="Daily"
            count={claimableMissions}
            onClick={() => onOpenScreen('daily')}
          />
          <DockBtn icon={ShoppingBag} label="Shop" onClick={() => onOpenScreen('shop')} />
          <DockBtn icon={User} label="Profile" onClick={() => onOpenScreen('profile')} />
        </div>
      </nav>
    </div>
  );
};

interface DockBtnProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count?: number;
  onClick: () => void;
}

const DockBtn: React.FC<DockBtnProps> = ({ icon: Icon, label, count = 0, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl text-slate-300 transition hover:bg-white/8 hover:text-white active:scale-95"
  >
    <Icon className="h-5 w-5" />
    <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>
    {count > 0 && (
      <span className="absolute top-1.5 right-3 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950">
        {count}
      </span>
    )}
  </button>
);
