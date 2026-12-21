import {
  ArrowLeft,
  Calendar,
  Compass,
  Crown,
  Flame,
  Infinity as InfinityIcon,
  Leaf,
  Puzzle,
  ShieldAlert,
  Swords,
  Timer,
  Trophy,
} from 'lucide-react';
import React from 'react';
import type { GameMode, PlayerSave } from '../game/types';

interface ModesScreenProps {
  save: PlayerSave;
  onSelectMode: (mode: GameMode) => void;
  onOpenWorldMap: () => void;
  onBack: () => void;
}

const MODES: Array<{
  mode: GameMode;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { mode: 'classic', title: 'Classic', desc: 'Traditional bubble popping with gentle row descent.', icon: Compass, accent: 'text-sky-300' },
  { mode: 'adventure', title: 'Adventure', desc: '120 validated levels across 6 worlds & bosses.', icon: Trophy, accent: 'text-amber-300' },
  { mode: 'arcade', title: 'Arcade', desc: 'Fast-paced formations loaded with blast orbs.', icon: Flame, accent: 'text-orange-300' },
  { mode: 'endless', title: 'Endless', desc: 'Unlimited shots, drift pressure & high scores.', icon: InfinityIcon, accent: 'text-cyan-300' },
  { mode: 'zen', title: 'Zen Mode', desc: 'No timers, no move limits, pure calm popping.', icon: Leaf, accent: 'text-emerald-300' },
  { mode: 'puzzle', title: 'Puzzle', desc: 'Tight shot budgets with clever star targets.', icon: Puzzle, accent: 'text-violet-300' },
  { mode: 'survival', title: 'Survival', desc: 'Every missed pop drops the ceiling closer.', icon: ShieldAlert, accent: 'text-rose-300' },
  { mode: 'time_attack', title: 'Time Attack', desc: '90-second sprint to rack up maximum points.', icon: Timer, accent: 'text-yellow-300' },
  { mode: 'boss_battle', title: 'Boss Battle', desc: 'Defeat the animated cosmic guardian with combos.', icon: Crown, accent: 'text-fuchsia-300' },
  { mode: 'daily_challenge', title: 'Daily Challenge', desc: 'Fresh deterministic puzzle generated every day.', icon: Calendar, accent: 'text-amber-200' },
  { mode: 'ai_practice', title: '1v1 vs Bot', desc: 'Offline competitive duel against a smart bot.', icon: Swords, accent: 'text-indigo-300' },
];

export const ModesScreen: React.FC<ModesScreenProps> = ({
  save,
  onSelectMode,
  onOpenWorldMap,
  onBack,
}) => {
  return (
    <div className="flex h-full w-full flex-col bg-[#0b1124] text-slate-100">
      <header className="safe-top flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/8 hover:bg-white/15"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="font-display text-xl font-bold text-white">Game Modes</h1>
          <p className="text-xs text-slate-400">11 playable offline & arcade modes</p>
        </div>
      </header>

      <main className="game-scroll flex-1 overflow-y-auto px-4 py-4 pb-8">
        <div className="mx-auto grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
          {MODES.map((m) => {
            const Icon = m.icon;
            const best = save.stats.modeHighScores[m.mode] ?? 0;
            return (
              <button
                key={m.mode}
                type="button"
                onClick={() => (m.mode === 'adventure' ? onOpenWorldMap() : onSelectMode(m.mode))}
                className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#121c38] p-4 text-left transition hover:border-amber-300/35 hover:bg-[#172448] active:scale-[0.98]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/8">
                  <Icon className={`h-5 w-5 ${m.accent}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-white">{m.title}</h2>
                    {best > 0 && (
                      <span className="text-xs font-medium text-amber-300 tabular-nums">
                        {best.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{m.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
