import {
  ArrowLeft,
  Award,
  Download,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { estimatePlayerSkill } from '../game/ai';
import {
  ACHIEVEMENTS,
  getAchievementProgress,
  getLevelFromXp,
  getTotalStars,
} from '../game/progression';
import { exportSaveData, importSaveData } from '../game/storage';
import type { PlayerSave } from '../game/types';

interface ProfileScreenProps {
  save: PlayerSave;
  onUpdateName: (name: string) => void;
  onClaimAchievement: (id: string) => void;
  onReplaceSave: (next: PlayerSave) => void;
  onResetAllData: () => void;
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  save,
  onUpdateName,
  onClaimAchievement,
  onReplaceSave,
  onResetAllData,
  onBack,
}) => {
  const [nameInput, setNameInput] = useState(save.playerName);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const lvlInfo = getLevelFromXp(save.xp);
  const totalStars = getTotalStars(save);
  const skill = estimatePlayerSkill(save.stats);

  const handleExport = () => {
    const json = exportSaveData(save);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bubble-paglu-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup exported.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importSaveData(String(reader.result ?? ''));
      if (res.save) {
        onReplaceSave(res.save);
        setNameInput(res.save.playerName);
        setStatusMsg('Save restored successfully.');
      } else {
        setStatusMsg(res.error ?? 'Import failed.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const sortedBoard = [...save.localLeaderboard].sort((a, b) => b.score - a.score).slice(0, 10);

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
          <h1 className="font-display text-xl font-bold text-white">Player Profile</h1>
          <p className="text-xs text-slate-400">Rank: {skill.rating} · {skill.accuracyPct}% accuracy</p>
        </div>
      </header>

      <main className="game-scroll flex-1 overflow-y-auto px-4 py-5 pb-12">
        <div className="mx-auto flex max-w-xl flex-col gap-6">
          {/* Player Identity & XP */}
          <section className="rounded-3xl border border-white/10 bg-[#121c38] p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 font-display text-2xl font-bold text-white">
                {lvlInfo.level}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    maxLength={20}
                    onChange={(e) => setNameInput(e.target.value)}
                    onBlur={() => {
                      const trimmed = nameInput.trim();
                      if (trimmed) onUpdateName(trimmed);
                    }}
                    aria-label="Player name"
                    className="w-full rounded-lg border border-white/10 bg-black/25 px-2.5 py-1 font-display text-lg font-bold text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/40">
                    <div
                      className="h-full rounded-full bg-sky-400"
                      style={{
                        width: `${Math.min(100, Math.round((lvlInfo.currentXp / lvlInfo.nextLevelXp) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-300 tabular-nums">
                    {lvlInfo.currentXp}/{lvlInfo.nextLevelXp} XP
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2 text-center tabular-nums">
              <StatMini label="Cleared" value={save.stats.levelsCleared} />
              <StatMini label="Stars" value={totalStars} />
              <StatMini label="Popped" value={save.stats.totalPopped} />
              <StatMini label="Max Combo" value={`${save.stats.maxCombo}x`} />
            </div>
          </section>

          {/* Local Leaderboard */}
          <section className="rounded-3xl border border-white/10 bg-[#121c38] p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-white">
              <Trophy className="h-5 w-5 text-amber-400" />
              Leaderboard
            </h2>
            <div className="divide-y divide-white/6">
              {sortedBoard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between py-2.5 text-sm tabular-nums"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-5 text-xs font-bold text-slate-400">#{idx + 1}</span>
                    <span className={entry.isPlayer ? 'font-bold text-amber-300' : 'text-slate-200'}>
                      {entry.name}
                    </span>
                    <span className="text-xs text-slate-500 capitalize">
                      {entry.mode.replace('_', ' ')}
                    </span>
                  </div>
                  <span className="font-display font-bold text-white">{entry.score.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Achievements */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-white">
              <Award className="h-5 w-5 text-amber-400" />
              Achievements ({save.achievementsClaimed.length}/{ACHIEVEMENTS.length})
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ACHIEVEMENTS.map((a) => {
                const progress = getAchievementProgress(save, a);
                const claimed = save.achievementsClaimed.includes(a.id);
                const ready = !claimed && progress >= a.target;
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#121c38] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">{a.title}</div>
                      <div className="text-[11px] text-slate-400">{a.description}</div>
                      <div className="mt-1 text-[11px] font-medium text-sky-300 tabular-nums">
                        {Math.min(progress, a.target)} / {a.target}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimAchievement(a.id)}
                      className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                        claimed
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : ready
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-white/6 text-slate-500'
                      }`}
                    >
                      {claimed ? 'Done' : `+${a.rewardCoins}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Data Backup & Deletion */}
          <section className="rounded-3xl border border-white/10 bg-[#121c38] p-5">
            <h2 className="font-display text-base font-bold text-white">Offline Data & Privacy</h2>
            <p className="mt-1 text-xs text-slate-400">
              All progress is stored locally in IndexedDB and localStorage. No account required.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Backup
              </button>
              <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportFile} />
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/12 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Local Data
              </button>
            </div>
            {statusMsg && <p className="mt-2.5 text-xs text-emerald-300">{statusMsg}</p>}
          </section>
        </div>
      </main>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#101830] p-6 text-center">
            <h3 className="font-display text-xl font-bold text-white">Reset All Progress?</h3>
            <p className="mt-2 text-xs text-slate-300">This permanently clears coins, stars, unlocked themes, and local scores on this device.</p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-white/15 py-2.5 text-xs font-semibold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onResetAllData();
                  setNameInput('Player One');
                  setStatusMsg('Local data reset.');
                }}
                className="rounded-xl bg-rose-500 py-2.5 text-xs font-bold text-white hover:bg-rose-400"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatMini: React.FC<{ label: string; value: number | string }> = ({ label, value }) => (
  <div className="rounded-xl bg-black/25 py-2.5">
    <div className="font-display text-lg font-bold text-white">{value}</div>
    <div className="text-[10px] text-slate-400">{label}</div>
  </div>
);
