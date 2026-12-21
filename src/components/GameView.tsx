import {
  ArrowLeftRight,
  Clock,
  Coins,
  Flame,
  Home,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Undo2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../game/audio';
import { BOOSTER_CATALOG } from '../game/constants';
import { BubbleGameEngine } from '../game/engine';
import { getThemeById } from '../game/themes';
import type {
  BoosterType,
  GameHudSnapshot,
  GameMode,
  PlayerSave,
  SavedSession,
} from '../game/types';

interface GameViewProps {
  save: PlayerSave;
  launchConfig: { mode: GameMode; levelId: number; resumeSession?: SavedSession | null };
  onExit: () => void;
  onNextLevel: (levelId: number) => void;
  onToggleMute: () => void;
  onConsumeBooster: (booster: BoosterType) => void;
  onSessionUpdate: (session: SavedSession | null) => void;
  onGameComplete: (summary: {
    won: boolean;
    mode: GameMode;
    levelId: number;
    score: number;
    stars: number;
    coinsEarned: number;
    xpEarned: number;
    popped: number;
    dropped: number;
    shotsTaken: number;
    successfulShots: number;
    maxCombo: number;
    isBoss: boolean;
    bossDefeated: boolean;
  }) => void;
}

const QUICK_BOOSTERS: BoosterType[] = [
  'fireball',
  'area_bomb',
  'rainbow_shooter',
  'lightning_strike',
  'extra_bubbles',
  'undo_shot',
];

export const GameView: React.FC<GameViewProps> = ({
  save,
  launchConfig,
  onExit,
  onNextLevel,
  onToggleMute,
  onConsumeBooster,
  onSessionUpdate,
  onGameComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BubbleGameEngine | null>(null);
  const [hud, setHud] = useState<GameHudSnapshot | null>(null);
  const [showMoreBoosters, setShowMoreBoosters] = useState(false);

  const callbacksRef = useRef({
    onConsumeBooster,
    onSessionUpdate,
    onGameComplete,
  });
  callbacksRef.current = { onConsumeBooster, onSessionUpdate, onGameComplete };

  const theme = getThemeById(save.cosmetics.themeId);

  // Initialize engine once per mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new BubbleGameEngine(canvas, theme, {
      onHudUpdate: (snap) => setHud(snap),
      onSessionChange: (session) => callbacksRef.current.onSessionUpdate(session),
      onBoosterConsumed: (booster) => callbacksRef.current.onConsumeBooster(booster),
      onGameComplete: (summary) => callbacksRef.current.onGameComplete(summary),
    });

    engineRef.current = engine;
    engine.setAppearance(
      theme,
      save.cosmetics.bubbleStyle,
      save.cosmetics.shooterStyle,
      save.accessibility
    );

    const best =
      launchConfig.mode === 'adventure'
        ? save.levelScores[launchConfig.levelId] ?? 0
        : save.stats.modeHighScores[launchConfig.mode] ?? 0;

    if (launchConfig.resumeSession) {
      engine.restoreSession(launchConfig.resumeSession, best);
    } else {
      engine.startLevel(launchConfig.mode, launchConfig.levelId, best);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally initialize only when launch target changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchConfig.mode, launchConfig.levelId, launchConfig.resumeSession]);

  // Keep appearance/accessibility synced live
  useEffect(() => {
    engineRef.current?.setAppearance(
      theme,
      save.cosmetics.bubbleStyle,
      save.cosmetics.shooterStyle,
      save.accessibility
    );
  }, [theme, save.cosmetics.bubbleStyle, save.cosmetics.shooterStyle, save.accessibility]);

  const handleUseBooster = (booster: BoosterType) => {
    if ((save.inventory[booster] ?? 0) <= 0) return;
    engineRef.current?.activateBooster(booster);
    setShowMoreBoosters(false);
  };

  const bossPct =
    hud && hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 50%, ${theme.bgBottom} 100%)`,
      }}
    >
      {/* Tidy unobtrusive top gameplay HUD */}
      <header className="safe-top relative z-20 flex items-center justify-between gap-2 px-3 pt-2 pb-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => engineRef.current?.pause()}
            aria-label="Pause game"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/55 text-white backdrop-blur-md transition hover:bg-slate-900 active:scale-95"
          >
            <Pause className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-semibold text-white">
              {hud?.levelName ?? 'Bubble Paglu'}
            </div>
            <div className="text-[11px] font-medium text-sky-200/80 tabular-nums">
              {hud?.score.toLocaleString() ?? 0} pts
              {hud && hud.combo >= 2 ? ` · ${hud.combo}x Combo` : ''}
            </div>
          </div>
        </div>

        {/* Center objective / shots / timer */}
        <div className="flex items-center gap-3">
          {hud?.hasTimer && (
            <div className="flex items-center gap-1 rounded-xl border border-cyan-400/30 bg-slate-950/60 px-2.5 py-1 text-sm font-bold text-cyan-200 tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              {hud.timerFrozenSec > 0 ? `${hud.timeLeftSec}s*` : `${hud.timeLeftSec}s`}
            </div>
          )}

          <div className="flex flex-col items-end">
            <span className="font-display text-lg leading-none font-bold text-amber-300 tabular-nums">
              {hud?.unlimitedShots ? '∞' : hud?.shotsLeft ?? 0}
            </span>
            <span className="text-[10px] font-medium text-slate-300">
              {hud?.unlimitedShots ? 'Free' : 'Shots'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.audio.sfxEnabled ? 'Mute audio' : 'Unmute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/55 text-white backdrop-blur-md transition hover:bg-slate-900 active:scale-95"
          >
            {save.audio.sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
          </button>
        </div>
      </header>

      {/* Boss HP or AI 1v1 compact strip */}
      {hud?.isBoss && (
        <div className="relative z-20 mx-auto w-full max-w-md px-4 pb-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-amber-200">
            <span>{hud.bossName}</span>
            <span className="tabular-nums">
              {hud.bossHp} / {hud.bossMaxHp} HP · Wave in {hud.bossAttackIn}
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-950/70">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-200"
              style={{ width: `${bossPct}%` }}
            />
          </div>
        </div>
      )}

      {hud?.aiMode && (
        <div className="relative z-20 mx-auto flex w-full max-w-md items-center justify-between px-4 pb-1 text-xs font-semibold tabular-nums">
          <span className="text-sky-200">You: {hud.score.toLocaleString()}</span>
          <span className="text-slate-400">{hud.aiStatus}</span>
          <span className="text-rose-300">Bot: {hud.aiScore.toLocaleString()}</span>
        </div>
      )}

      {/* Subtle status row for descend countdown or double score */}
      {hud && (hud.doubleScoreShots > 0 || hud.descendIn > 0) && !hud.isBoss && !hud.aiMode && (
        <div className="relative z-20 mx-auto flex w-full max-w-md items-center justify-center gap-4 px-4 pb-0.5 text-[11px] font-medium text-slate-300 tabular-nums">
          {hud.doubleScoreShots > 0 && (
            <span className="text-amber-300">2x Score ({hud.doubleScoreShots} shots)</span>
          )}
          {hud.descendIn > 0 && (
            <span className={hud.descendIn <= 2 ? 'text-rose-300' : 'text-slate-300'}>
              Row drop in {hud.descendIn}
            </span>
          )}
        </div>
      )}

      {/* Core Canvas Arena */}
      <div className="relative min-h-0 flex-1 w-full">
        <canvas
          ref={canvasRef}
          className="touch-game block h-full w-full cursor-crosshair"
        />
      </div>

      {/* Bottom Booster & Control Dock */}
      <footer className="safe-bottom relative z-20 border-t border-white/10 bg-[#080d1e]/88 px-2 pt-2 pb-2 backdrop-blur-xl">
        <div className={`mx-auto flex max-w-md items-center justify-between gap-1.5 ${save.accessibility.leftHanded ? 'flex-row-reverse' : ''}`}>
          <button
            type="button"
            onClick={() => engineRef.current?.swapBubbles()}
            aria-label="Swap current and next bubble"
            className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-white/15 bg-white/8 text-slate-100 transition hover:bg-white/15 active:scale-95"
          >
            <ArrowLeftRight className="h-4 w-4 text-sky-300" />
            <span className="mt-0.5 text-[9px] font-medium">Swap</span>
          </button>

          <div className="flex flex-1 items-center justify-center gap-1 overflow-x-auto">
            {QUICK_BOOSTERS.map((bType) => {
              const meta = BOOSTER_CATALOG.find((m) => m.type === bType)!;
              const qty = save.inventory[bType] ?? 0;
              const active = hud?.activeBooster === bType;
              const disabled = qty <= 0 || (bType === 'undo_shot' && !hud?.canUndo);
              return (
                <button
                  key={bType}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleUseBooster(bType)}
                  title={`${meta.label}: ${meta.description}`}
                  className={`relative flex h-12 min-w-[44px] flex-1 flex-col items-center justify-center rounded-xl border px-1 transition active:scale-95 ${
                    active
                      ? 'border-amber-300 bg-amber-400/25 text-amber-200'
                      : disabled
                        ? 'border-white/5 bg-white/5 text-slate-500 opacity-50'
                        : 'border-white/12 bg-white/8 text-slate-100 hover:bg-white/15'
                  }`}
                >
                  <BoosterMiniIcon type={bType} />
                  <span className="mt-0.5 text-[9px] font-medium whitespace-nowrap">{meta.shortLabel}</span>
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-slate-900 px-1 text-[9px] font-bold text-amber-300 border border-white/15 tabular-nums">
                    {qty}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.requestHint()}
            aria-label="Show shot hint"
            className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-200 transition hover:bg-amber-500/25 active:scale-95"
          >
            <Lightbulb className="h-4 w-4" />
            <span className="mt-0.5 text-[9px] font-medium">Hint</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMoreBoosters((v) => !v)}
            aria-label="More boosters"
            className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-slate-200 hover:bg-white/15"
          >
            <Sparkles className="h-4 w-4" />
          </button>
        </div>
      </footer>

      {/* Extra boosters drawer */}
      {showMoreBoosters && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-4 backdrop-blur-xs" onClick={() => setShowMoreBoosters(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#101830] p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">Extra Boosters</h3>
              <button type="button" onClick={() => setShowMoreBoosters(false)} className="text-xs font-medium text-slate-300 hover:text-white">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto game-scroll">
              {BOOSTER_CATALOG.map((meta) => {
                const qty = save.inventory[meta.type] ?? 0;
                return (
                  <button
                    key={meta.type}
                    type="button"
                    disabled={qty <= 0}
                    onClick={() => handleUseBooster(meta.type)}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left transition hover:bg-white/10 disabled:opacity-40"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-xs font-semibold text-white">{meta.label}</div>
                      <div className="truncate text-[10px] text-slate-400">{meta.kind === 'projectile' ? 'Next shot' : 'Instant'}</div>
                    </div>
                    <span className="font-display text-sm font-bold text-amber-300 tabular-nums">{qty}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud?.phase === 'paused' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="animate-pop-in w-full max-w-xs rounded-3xl border border-white/15 bg-[#101830] p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-white">Paused</h2>
            <p className="mt-1 text-sm text-slate-300">{hud.levelName} · {hud.score.toLocaleString()} pts</p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playButton();
                  engineRef.current?.resume();
                }}
                className="flex items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 font-display text-lg font-bold text-slate-950 hover:bg-amber-300"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playButton();
                  engineRef.current?.restart();
                }}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 py-3 text-sm font-semibold text-white hover:bg-white/15"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Level
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playButton();
                  onExit();
                }}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <Home className="h-4 w-4" />
                Save & Exit Home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Overlay */}
      {hud?.phase === 'victory' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-amber-300/35 bg-[#101830] p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-amber-300">Level Clear!</h2>
            <p className="mt-1 text-sm text-slate-300">{hud.levelName}</p>

            <div className="my-5 flex items-center justify-center gap-3">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  style={{ animationDelay: `${idx * 90}ms` }}
                  className={`animate-star-burst h-11 w-11 ${
                    idx <= hud.earnedStars
                      ? 'fill-amber-400 text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.65)]'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-black/30 p-3 text-center tabular-nums">
              <div>
                <div className="font-display text-xl font-bold text-white">{hud.score.toLocaleString()}</div>
                <div className="text-[10px] text-slate-400">Score</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 font-display text-xl font-bold text-amber-300">
                  <Coins className="h-4 w-4" />
                  +{hud.coinsEarned}
                </div>
                <div className="text-[10px] text-slate-400">Coins</div>
              </div>
              <div>
                <div className="font-display text-xl font-bold text-sky-300">+{hud.xpEarned}</div>
                <div className="text-[10px] text-slate-400">XP</div>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-400 tabular-nums">
              Popped {hud.poppedThisRun} · Dropped {hud.droppedThisRun} · Max Combo {hud.maxCombo}x
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              {hud.mode === 'adventure' && hud.levelId < 120 && (
                <button
                  type="button"
                  onClick={() => onNextLevel(hud.levelId + 1)}
                  className="rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 py-3.5 font-display text-lg font-bold text-slate-950 hover:brightness-105"
                >
                  Next Level
                </button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.restart()}
                  className="rounded-2xl border border-white/15 bg-white/10 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
                >
                  Replay
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="rounded-2xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
                >
                  Home
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Defeat Overlay */}
      {hud?.phase === 'defeat' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-rose-400/30 bg-[#101830] p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-rose-300">Out of Moves</h2>
            <p className="mt-1 text-sm text-slate-300">{hud.levelName} · Score {hud.score.toLocaleString()}</p>
            <p className="mt-3 text-xs text-slate-400 tabular-nums">
              {hud.bubblesRemaining} bubbles left · Earned +{hud.coinsEarned} coins
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.restart()}
                className="flex items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 font-display text-lg font-bold text-slate-950 hover:bg-amber-300"
              >
                <RotateCcw className="h-5 w-5" />
                Try Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-2xl border border-white/15 bg-white/8 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/15"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const BoosterMiniIcon: React.FC<{ type: BoosterType }> = ({ type }) => {
  switch (type) {
    case 'fireball': return <Flame className="h-4 w-4 text-orange-400" />;
    case 'area_bomb': return <Sparkles className="h-4 w-4 text-rose-400" />;
    case 'rainbow_shooter': return <Sparkles className="h-4 w-4 text-fuchsia-300" />;
    case 'lightning_strike': return <Zap className="h-4 w-4 text-yellow-300" />;
    case 'undo_shot': return <Undo2 className="h-4 w-4 text-slate-300" />;
    default: return <Star className="h-4 w-4 text-emerald-300" />;
  }
};
