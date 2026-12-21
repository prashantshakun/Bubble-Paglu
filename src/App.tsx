import React, { useCallback, useEffect, useState } from 'react';
import { DailyAndMissionsScreen } from './components/DailyAndMissionsScreen';
import { GameView } from './components/GameView';
import { HomeScreen } from './components/HomeScreen';
import { ModesScreen } from './components/ModesScreen';
import { OfflineToast } from './components/PWAInstallButton';
import { ProfileScreen } from './components/ProfileScreen';
import { SettingsModal } from './components/SettingsModal';
import { ShopAndThemesScreen } from './components/ShopAndThemesScreen';
import { WorldMapScreen } from './components/WorldMapScreen';
import { audioEngine } from './game/audio';
import {
  ACHIEVEMENTS,
  DAILY_REWARDS,
  getLevelFromXp,
  getTodayKey,
} from './game/progression';
import { getDailySeed } from './game/rng';
import {
  clearAllSavedData,
  loadSaveAsync,
  loadSaveSync,
  persistSave,
} from './game/storage';
import type {
  AccessibilitySettings,
  AudioSettings,
  BoosterType,
  BubbleVisualStyle,
  GameMode,
  PlayerSave,
  SavedSession,
  ShooterStyle,
} from './game/types';

type Screen = 'home' | 'game' | 'modes' | 'map' | 'daily' | 'shop' | 'profile';

export default function App() {
  const [save, setSave] = useState<PlayerSave>(() => loadSaveSync());
  const [screen, setScreen] = useState<Screen>('home');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [launchConfig, setLaunchConfig] = useState<{
    mode: GameMode;
    levelId: number;
    resumeSession?: SavedSession | null;
  }>({ mode: 'adventure', levelId: 1 });

  // Hydrate newer IndexedDB snapshot if present
  useEffect(() => {
    let active = true;
    void loadSaveAsync().then((loaded) => {
      if (active) setSave(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  // Register offline service worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }
  }, []);

  // Sync audio preferences
  useEffect(() => {
    audioEngine.configure(save.audio);
  }, [save.audio]);

  const updateSave = useCallback((updater: (prev: PlayerSave) => PlayerSave) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  const handlePlayAdventure = (levelId: number) => {
    audioEngine.playButton();
    setLaunchConfig({ mode: 'adventure', levelId, resumeSession: null });
    setScreen('game');
  };

  const handleStartMode = (mode: GameMode) => {
    audioEngine.playButton();
    const levelId = mode === 'boss_battle' ? 10 : 1;
    setLaunchConfig({ mode, levelId, resumeSession: null });
    setScreen('game');
  };

  const handleResumeSession = () => {
    if (!save.savedSession) return;
    audioEngine.playButton();
    setLaunchConfig({
      mode: save.savedSession.mode,
      levelId: save.savedSession.levelId,
      resumeSession: save.savedSession,
    });
    setScreen('game');
  };

  const handleGameComplete = useCallback(
    (summary: {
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
    }) => {
      updateSave((prev) => {
        const nextXp = prev.xp + summary.xpEarned;
        const { level: playerLevel } = getLevelFromXp(nextXp);
        const levelStars = { ...prev.levelStars };
        const levelScores = { ...prev.levelScores };
        let highestUnlockedLevel = prev.highestUnlockedLevel;
        let levelsCleared = prev.stats.levelsCleared;

        if (summary.mode === 'adventure' && summary.won) {
          const prevStars = levelStars[summary.levelId] ?? 0;
          if (prevStars === 0) levelsCleared += 1;
          if (summary.stars > prevStars) levelStars[summary.levelId] = summary.stars;
          if (summary.score > (levelScores[summary.levelId] ?? 0)) {
            levelScores[summary.levelId] = summary.score;
          }
          if (summary.levelId >= highestUnlockedLevel && summary.levelId < 120) {
            highestUnlockedLevel = summary.levelId + 1;
          }
        }

        const { dateKey } = getDailySeed();
        const dailyChallengeDates =
          summary.mode === 'daily_challenge' && summary.won && !prev.dailyChallengeDates.includes(dateKey)
            ? [...prev.dailyChallengeDates, dateKey]
            : prev.dailyChallengeDates;

        const modeHighScores = { ...prev.stats.modeHighScores };
        if (summary.score > (modeHighScores[summary.mode] ?? 0)) {
          modeHighScores[summary.mode] = summary.score;
        }

        const winStreak = summary.won ? prev.stats.winStreak + 1 : 0;
        const bestWinStreak = Math.max(prev.stats.bestWinStreak, winStreak);

        const missions = prev.missions.map((m) => {
          if (m.claimed) return m;
          let delta = 0;
          if (m.metric === 'pop') delta = summary.popped;
          else if (m.metric === 'drop') delta = summary.dropped;
          else if (m.metric === 'win') delta = summary.won ? 1 : 0;
          else if (m.metric === 'score') delta = summary.score;
          else if (m.metric === 'combo') {
            return { ...m, progress: Math.max(m.progress, summary.maxCombo) };
          }
          return { ...m, progress: m.progress + delta };
        });

        const localLeaderboard = [...prev.localLeaderboard];
        if (summary.score > 500) {
          localLeaderboard.push({
            id: `p-${Date.now()}`,
            name: prev.playerName,
            mode: summary.mode,
            score: summary.score,
            date: getTodayKey(),
            isPlayer: true,
          });
        }
        localLeaderboard.sort((a, b) => b.score - a.score);

        return {
          ...prev,
          xp: nextXp,
          playerLevel,
          coins: prev.coins + summary.coinsEarned,
          levelStars,
          levelScores,
          highestUnlockedLevel,
          dailyChallengeDates,
          savedSession: null,
          missions,
          localLeaderboard: localLeaderboard.slice(0, 15),
          stats: {
            ...prev.stats,
            totalPopped: prev.stats.totalPopped + summary.popped,
            droppedBubbles: prev.stats.droppedBubbles + summary.dropped,
            totalShots: prev.stats.totalShots + summary.shotsTaken,
            successfulShots: prev.stats.successfulShots + summary.successfulShots,
            levelsCleared,
            bossesDefeated: prev.stats.bossesDefeated + (summary.bossDefeated ? 1 : 0),
            dailyCompleted:
              summary.mode === 'daily_challenge' && summary.won
                ? prev.stats.dailyCompleted + 1
                : prev.stats.dailyCompleted,
            gamesPlayed: prev.stats.gamesPlayed + 1,
            gamesWon: prev.stats.gamesWon + (summary.won ? 1 : 0),
            maxCombo: Math.max(prev.stats.maxCombo, summary.maxCombo),
            winStreak,
            bestWinStreak,
            bestScore: Math.max(prev.stats.bestScore, summary.score),
            modeHighScores,
          },
        };
      });
    },
    [updateSave]
  );

  const handleConsumeBooster = useCallback(
    (booster: BoosterType) => {
      updateSave((prev) => ({
        ...prev,
        inventory: {
          ...prev.inventory,
          [booster]: Math.max(0, (prev.inventory[booster] ?? 0) - 1),
        },
        stats: {
          ...prev.stats,
          boostersUsed: prev.stats.boostersUsed + 1,
        },
      }));
    },
    [updateSave]
  );

  const handleSessionUpdate = useCallback(
    (session: SavedSession | null) => {
      updateSave((prev) => ({ ...prev, savedSession: session }));
    },
    [updateSave]
  );

  const handleBuyBooster = (booster: BoosterType, cost: number) => {
    audioEngine.playButton();
    updateSave((prev) => {
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        inventory: {
          ...prev.inventory,
          [booster]: (prev.inventory[booster] ?? 0) + 1,
        },
      };
    });
  };

  const handleSelectOrBuyTheme = (themeId: string, cost: number) => {
    audioEngine.playButton();
    updateSave((prev) => {
      const unlocked = prev.cosmetics.unlockedThemes.includes(themeId) || cost === 0;
      if (unlocked) {
        return { ...prev, cosmetics: { ...prev.cosmetics, themeId } };
      }
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        cosmetics: {
          ...prev.cosmetics,
          themeId,
          unlockedThemes: [...prev.cosmetics.unlockedThemes, themeId],
        },
      };
    });
  };

  const handleClaimDailyReward = () => {
    const today = getTodayKey();
    if (save.lastDailyClaimDate === today) return;
    audioEngine.playVictory();
    updateSave((prev) => {
      const nextStreak = prev.dailyStreak + 1;
      const reward = DAILY_REWARDS[(nextStreak - 1) % DAILY_REWARDS.length];
      const nextInventory = { ...prev.inventory };
      if (reward.booster) {
        nextInventory[reward.booster] = (nextInventory[reward.booster] ?? 0) + 1;
      }
      return {
        ...prev,
        dailyStreak: nextStreak,
        lastDailyClaimDate: today,
        coins: prev.coins + reward.coins,
        inventory: nextInventory,
      };
    });
  };

  const handleClaimMission = (missionId: string) => {
    audioEngine.playVictory();
    updateSave((prev) => {
      const target = prev.missions.find((m) => m.id === missionId);
      if (!target || target.claimed || target.progress < target.target) return prev;
      return {
        ...prev,
        coins: prev.coins + target.rewardCoins,
        xp: prev.xp + target.rewardXp,
        missions: prev.missions.map((m) => (m.id === missionId ? { ...m, claimed: true } : m)),
      };
    });
  };

  const handleClaimAchievement = (id: string) => {
    audioEngine.playVictory();
    updateSave((prev) => {
      if (prev.achievementsClaimed.includes(id)) return prev;
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) return prev;
      return {
        ...prev,
        coins: prev.coins + def.rewardCoins,
        achievementsClaimed: [...prev.achievementsClaimed, id],
      };
    });
  };

  const rootClasses = [
    'h-full w-full overflow-hidden',
    save.accessibility.reducedMotion ? 'reduced-motion' : '',
    save.accessibility.highContrast ? 'high-contrast-ui' : '',
    save.accessibility.largeText ? 'text-lg' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClasses}>
      {screen === 'home' && (
        <HomeScreen
          save={save}
          onPlayAdventure={handlePlayAdventure}
          onResumeSession={handleResumeSession}
          onQuickMode={handleStartMode}
          onOpenScreen={(s) => {
            audioEngine.playButton();
            setScreen(s);
          }}
          onOpenSettings={() => {
            audioEngine.playButton();
            setSettingsOpen(true);
          }}
        />
      )}

      {screen === 'game' && (
        <GameView
          save={save}
          launchConfig={launchConfig}
          onExit={() => setScreen('home')}
          onNextLevel={handlePlayAdventure}
          onToggleMute={() =>
            updateSave((prev) => ({
              ...prev,
              audio: { ...prev.audio, sfxEnabled: !prev.audio.sfxEnabled },
            }))
          }
          onConsumeBooster={handleConsumeBooster}
          onSessionUpdate={handleSessionUpdate}
          onGameComplete={handleGameComplete}
        />
      )}

      {screen === 'modes' && (
        <ModesScreen
          save={save}
          onSelectMode={handleStartMode}
          onOpenWorldMap={() => setScreen('map')}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'map' && (
        <WorldMapScreen
          save={save}
          onSelectLevel={handlePlayAdventure}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'daily' && (
        <DailyAndMissionsScreen
          save={save}
          onStartDaily={() => handleStartMode('daily_challenge')}
          onClaimDailyReward={handleClaimDailyReward}
          onClaimMission={handleClaimMission}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'shop' && (
        <ShopAndThemesScreen
          save={save}
          onBuyBooster={handleBuyBooster}
          onSelectOrBuyTheme={handleSelectOrBuyTheme}
          onSetBubbleStyle={(style: BubbleVisualStyle) =>
            updateSave((prev) => ({
              ...prev,
              cosmetics: { ...prev.cosmetics, bubbleStyle: style },
            }))
          }
          onSetShooterStyle={(style: ShooterStyle) =>
            updateSave((prev) => ({
              ...prev,
              cosmetics: { ...prev.cosmetics, shooterStyle: style },
            }))
          }
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'profile' && (
        <ProfileScreen
          save={save}
          onUpdateName={(name) => updateSave((prev) => ({ ...prev, playerName: name }))}
          onClaimAchievement={handleClaimAchievement}
          onReplaceSave={(next) => {
            persistSave(next);
            setSave(next);
          }}
          onResetAllData={() => setSave(clearAllSavedData())}
          onBack={() => setScreen('home')}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          save={save}
          onUpdateAudio={(patch: Partial<AudioSettings>) =>
            updateSave((prev) => ({ ...prev, audio: { ...prev.audio, ...patch } }))
          }
          onUpdateAccessibility={(patch: Partial<AccessibilitySettings>) =>
            updateSave((prev) => ({
              ...prev,
              accessibility: { ...prev.accessibility, ...patch },
            }))
          }
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <OfflineToast />
    </div>
  );
}
