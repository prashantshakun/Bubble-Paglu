import { ArrowLeft, Crown, Lock, Star } from 'lucide-react';
import React, { useState } from 'react';
import { getTotalStars } from '../game/progression';
import { WORLDS } from '../game/themes';
import type { PlayerSave } from '../game/types';

interface WorldMapScreenProps {
  save: PlayerSave;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
}

export const WorldMapScreen: React.FC<WorldMapScreenProps> = ({
  save,
  onSelectLevel,
  onBack,
}) => {
  const totalStars = getTotalStars(save);
  const defaultWorld = Math.min(WORLDS.length, Math.max(1, Math.ceil(save.highestUnlockedLevel / 20)));
  const [selectedWorldId, setSelectedWorldId] = useState(defaultWorld);

  const world = WORLDS.find((w) => w.id === selectedWorldId) ?? WORLDS[0];
  const worldLevels: number[] = [];
  for (let i = world.levelRange[0]; i <= world.levelRange[1]; i++) worldLevels.push(i);
  const worldUnlocked = totalStars >= world.unlockStars || world.id === 1 || save.highestUnlockedLevel >= world.levelRange[0];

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
            <h1 className="font-display text-xl font-bold text-white">Adventure Map</h1>
            <p className="text-xs text-slate-400">6 Worlds · 120 Validated Levels</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-display text-sm font-bold text-amber-300 tabular-nums">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          {totalStars} / 360
        </div>
      </header>

      {/* World selector tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-3 game-scroll">
        {WORLDS.map((w) => {
          const active = w.id === selectedWorldId;
          const locked = totalStars < w.unlockStars && w.id !== 1 && save.highestUnlockedLevel < w.levelRange[0];
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => setSelectedWorldId(w.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                active
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              {locked && <Lock className="h-3 w-3" />}
              {w.name}
            </button>
          );
        })}
      </div>

      <main className="game-scroll flex-1 overflow-y-auto px-4 py-5 pb-10">
        <div className="mx-auto max-w-lg">
          <div className="mb-5 text-center">
            <h2 className="font-display text-2xl font-bold text-white">{world.name}</h2>
            <p className="mt-1 text-sm text-slate-400">
              {world.subtitle}
              {!worldUnlocked ? ` · Unlocks at ${world.unlockStars} stars` : ''}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
            {worldLevels.map((lvlId) => {
              const stars = save.levelStars[lvlId] ?? 0;
              const isBoss = lvlId % 10 === 0;
              const unlocked = lvlId <= save.highestUnlockedLevel || stars > 0;
              return (
                <button
                  key={lvlId}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(lvlId)}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border transition active:scale-95 ${
                    !unlocked
                      ? 'border-white/5 bg-white/4 text-slate-500 opacity-55'
                      : isBoss
                        ? 'border-fuchsia-400/50 bg-fuchsia-500/18 text-white hover:bg-fuchsia-500/28'
                        : stars > 0
                          ? 'border-amber-300/35 bg-[#162244] text-white hover:bg-[#1c2b56]'
                          : 'border-sky-400/45 bg-sky-500/20 text-white hover:bg-sky-500/30'
                  }`}
                >
                  {isBoss && unlocked && (
                    <Crown className="absolute top-1.5 h-3.5 w-3.5 text-amber-300" />
                  )}
                  {unlocked ? (
                    <span className="font-display text-xl font-bold tabular-nums">{lvlId}</span>
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  {unlocked && (
                    <div className="mt-1 flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-3 w-3 ${
                            s <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};
