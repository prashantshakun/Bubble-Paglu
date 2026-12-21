import { ArrowLeft, Calendar, Check, Coins, Gift, Play } from 'lucide-react';
import React from 'react';
import { DAILY_REWARDS, getTodayKey } from '../game/progression';
import { getDailySeed } from '../game/rng';
import type { PlayerSave } from '../game/types';

interface DailyAndMissionsScreenProps {
  save: PlayerSave;
  onStartDaily: () => void;
  onClaimDailyReward: () => void;
  onClaimMission: (missionId: string) => void;
  onBack: () => void;
}

export const DailyAndMissionsScreen: React.FC<DailyAndMissionsScreenProps> = ({
  save,
  onStartDaily,
  onClaimDailyReward,
  onClaimMission,
  onBack,
}) => {
  const today = getTodayKey();
  const { dateKey } = getDailySeed();
  const rewardClaimedToday = save.lastDailyClaimDate === today;
  const dailyDone = save.dailyChallengeDates.includes(dateKey);
  const nextStreakDay = rewardClaimedToday
    ? ((save.dailyStreak - 1) % 7) + 1
    : (save.dailyStreak % 7) + 1;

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
            <h1 className="font-display text-xl font-bold text-white">Daily Hub</h1>
            <p className="text-xs text-slate-400">Streak: {save.dailyStreak} days</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 font-display text-sm font-bold text-amber-300 tabular-nums">
          <Coins className="h-4 w-4 text-amber-400" />
          {save.coins.toLocaleString()}
        </div>
      </header>

      <main className="game-scroll flex-1 overflow-y-auto px-4 py-5 pb-10">
        <div className="mx-auto flex max-w-xl flex-col gap-6">
          {/* Daily Challenge spotlight */}
          <section className="flex items-center gap-4 rounded-3xl border border-amber-300/25 bg-gradient-to-br from-[#1b2448] to-[#111830] p-5">
            <img
              src="/src/assets/images/bubble_treasure_chest_1797891758647.jpg"
              alt="Daily treasure reward"
              referrerPolicy="no-referrer"
              className="h-24 w-24 shrink-0 rounded-2xl object-cover border border-amber-300/30"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
                <Calendar className="h-3.5 w-3.5" />
                {dateKey}
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-white">Daily Challenge</h2>
              <p className="mt-1 text-xs text-slate-300">
                {dailyDone ? 'Completed today! Replay anytime to beat your score.' : 'Fresh seeded puzzle. Win +80 bonus coins!'}
              </p>
              <button
                type="button"
                onClick={onStartDaily}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                <Play className="h-3.5 w-3.5 fill-slate-950" />
                {dailyDone ? 'Replay Challenge' : 'Play Today'}
              </button>
            </div>
          </section>

          {/* 7-Day Login Rewards */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Daily Login Rewards</h2>
              <button
                type="button"
                disabled={rewardClaimedToday}
                onClick={onClaimDailyReward}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-400"
              >
                <Gift className="h-3.5 w-3.5" />
                {rewardClaimedToday ? 'Claimed' : `Claim Day ${nextStreakDay}`}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {DAILY_REWARDS.map((item) => {
                const done = item.day < nextStreakDay || (rewardClaimedToday && item.day === nextStreakDay);
                const current = !rewardClaimedToday && item.day === nextStreakDay;
                return (
                  <div
                    key={item.day}
                    className={`flex flex-col items-center justify-center rounded-2xl border p-2.5 text-center ${
                      current
                        ? 'border-amber-300 bg-amber-400/20 text-white'
                        : done
                          ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200'
                          : 'border-white/10 bg-[#121c38] text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] font-semibold">Day {item.day}</span>
                    {done ? (
                      <Check className="my-1.5 h-4 w-4 text-emerald-300" />
                    ) : (
                      <Coins className={`my-1.5 h-4 w-4 ${current ? 'text-amber-300' : 'text-slate-500'}`} />
                    )}
                    <span className="text-[10px] font-medium tabular-nums">+{item.coins}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Daily & Weekly Missions */}
          <section>
            <h2 className="mb-3 font-display text-lg font-bold text-white">Missions</h2>
            <div className="flex flex-col gap-2.5">
              {save.missions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                const ready = !m.claimed && m.progress >= m.target;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121c38] p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <span>{m.title}</span>
                        <span className="text-[11px] font-normal text-slate-400">· {m.period}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{m.description}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/40">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-300 tabular-nums">
                          {Math.min(m.progress, m.target)}/{m.target}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimMission(m.id)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        m.claimed
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : ready
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-white/6 text-slate-400'
                      }`}
                    >
                      {m.claimed ? 'Done' : `+${m.rewardCoins}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
