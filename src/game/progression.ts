import type {
  AchievementDef,
  BoosterType,
  GameMode,
  MissionState,
  PlayerSave,
} from './types';

export const SAVE_VERSION = 1;

export const XP_PER_LEVEL_BASE = 250;

export function xpNeededForLevel(level: number): number {
  return Math.round(XP_PER_LEVEL_BASE + (level - 1) * 140);
}

export function getLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  let lvl = 1;
  let remaining = Math.max(0, Math.floor(xp));
  while (remaining >= xpNeededForLevel(lvl)) {
    remaining -= xpNeededForLevel(lvl);
    lvl += 1;
  }
  return { level: lvl, currentXp: remaining, nextLevelXp: xpNeededForLevel(lvl) };
}

export const DAILY_REWARDS: Array<{ day: number; label: string; coins: number; booster?: BoosterType }> = [
  { day: 1, label: '60 Coins', coins: 60 },
  { day: 2, label: '1 Fireball', coins: 40, booster: 'fireball' },
  { day: 3, label: '100 Coins', coins: 100 },
  { day: 4, label: '1 Rainbow', coins: 50, booster: 'rainbow_shooter' },
  { day: 5, label: '140 Coins', coins: 140 },
  { day: 6, label: '1 Bomb + Aim', coins: 80, booster: 'area_bomb' },
  { day: 7, label: 'Treasure Chest', coins: 260, booster: 'lightning_strike' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_pop', title: 'First Spark', description: 'Pop 30 bubbles across any mode.', rewardCoins: 50, metric: 'totalPopped', target: 30 },
  { id: 'pop_300', title: 'Bubble Enthusiast', description: 'Pop 300 total bubbles.', rewardCoins: 100, metric: 'totalPopped', target: 300 },
  { id: 'pop_1500', title: 'Arcade Legend', description: 'Pop 1,500 total bubbles.', rewardCoins: 240, metric: 'totalPopped', target: 1500 },
  { id: 'drop_50', title: 'Gravity Master', description: 'Drop 50 floating bubbles in cascades.', rewardCoins: 90, metric: 'droppedBubbles', target: 50 },
  { id: 'drop_250', title: 'Avalanche Maker', description: 'Drop 250 floating bubbles.', rewardCoins: 220, metric: 'droppedBubbles', target: 250 },
  { id: 'combo_3', title: 'Combo Starter', description: 'Reach a 3x pop combo streak.', rewardCoins: 60, metric: 'maxCombo', target: 3 },
  { id: 'combo_6', title: 'Unstoppable Flow', description: 'Reach a 6x pop combo streak.', rewardCoins: 160, metric: 'maxCombo', target: 6 },
  { id: 'clear_1', title: 'Trailblazer', description: 'Clear your first Adventure level.', rewardCoins: 60, metric: 'levelsCleared', target: 1 },
  { id: 'clear_15', title: 'Island Explorer', description: 'Clear 15 Adventure levels.', rewardCoins: 180, metric: 'levelsCleared', target: 15 },
  { id: 'clear_50', title: 'Realm Champion', description: 'Clear 50 Adventure levels.', rewardCoins: 420, metric: 'levelsCleared', target: 50 },
  { id: 'stars_25', title: 'Star Collector', description: 'Earn 25 stars in Adventure.', rewardCoins: 120, metric: 'starsEarned', target: 25 },
  { id: 'stars_100', title: 'Constellation', description: 'Earn 100 stars in Adventure.', rewardCoins: 350, metric: 'starsEarned', target: 100 },
  { id: 'boss_1', title: 'Guardian Slayer', description: 'Defeat your first Boss level.', rewardCoins: 180, metric: 'bossesDefeated', target: 1 },
  { id: 'daily_1', title: 'Daily Regular', description: 'Complete a Daily Challenge.', rewardCoins: 90, metric: 'dailyCompleted', target: 1 },
  { id: 'score_5000', title: 'High Roller', description: 'Score 5,000 points in one game.', rewardCoins: 120, metric: 'bestScore', target: 5000 },
  { id: 'score_15000', title: 'Grandmaster', description: 'Score 15,000 points in one game.', rewardCoins: 280, metric: 'bestScore', target: 15000 },
  { id: 'booster_5', title: 'Power Tactician', description: 'Use 5 boosters in gameplay.', rewardCoins: 100, metric: 'boostersUsed', target: 5 },
  { id: 'streak_5', title: 'Hot Streak', description: 'Win 5 games in a row.', rewardCoins: 160, metric: 'winStreak', target: 5 },
];

export function generateDailyMissions(dateKey: string): MissionState[] {
  return [
    {
      id: `d-pop-${dateKey}`,
      title: 'Pop 60 Bubbles',
      description: 'Clear 60 bubbles in any game mode today.',
      metric: 'pop',
      target: 60,
      progress: 0,
      rewardCoins: 70,
      rewardXp: 80,
      claimed: false,
      period: 'daily',
    },
    {
      id: `d-drop-${dateKey}`,
      title: 'Drop 20 Floating Bubbles',
      description: 'Trigger detached cluster falls.',
      metric: 'drop',
      target: 20,
      progress: 0,
      rewardCoins: 85,
      rewardXp: 95,
      claimed: false,
      period: 'daily',
    },
    {
      id: `d-win-${dateKey}`,
      title: 'Win 2 Games',
      description: 'Complete any 2 levels or modes.',
      metric: 'win',
      target: 2,
      progress: 0,
      rewardCoins: 110,
      rewardXp: 120,
      claimed: false,
      period: 'daily',
    },
    {
      id: `w-score-${dateKey.slice(0, 7)}`,
      title: 'Weekly Score Climb',
      description: 'Accumulate 12,000 total points.',
      metric: 'score',
      target: 12000,
      progress: 0,
      rewardCoins: 220,
      rewardXp: 250,
      claimed: false,
      period: 'weekly',
    },
    {
      id: `w-combo-${dateKey.slice(0, 7)}`,
      title: 'Reach a 4x Combo',
      description: 'Chain 4 consecutive popping shots.',
      metric: 'combo',
      target: 4,
      progress: 0,
      rewardCoins: 160,
      rewardXp: 180,
      claimed: false,
      period: 'weekly',
    },
  ];
}

export function createEmptyInventory(): Record<BoosterType, number> {
  return {
    fireball: 3,
    area_bomb: 2,
    rainbow_shooter: 3,
    lightning_strike: 2,
    laser_beam: 1,
    color_eliminator: 1,
    extra_bubbles: 2,
    extended_aim: 2,
    undo_shot: 3,
    bubble_shuffle: 2,
    freeze_timer: 2,
    row_destroyer: 1,
    double_score: 2,
    precision_shooter: 2,
  };
}

export function createEmptyModeScores(): Record<GameMode, number> {
  return {
    classic: 0,
    adventure: 0,
    arcade: 0,
    endless: 0,
    zen: 0,
    puzzle: 0,
    survival: 0,
    time_attack: 0,
    boss_battle: 0,
    daily_challenge: 0,
    ai_practice: 0,
  };
}

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function createDefaultSave(): PlayerSave {
  const today = getTodayKey();
  return {
    version: SAVE_VERSION,
    playerName: 'Player One',
    avatarColor: '#3b82f6',
    xp: 0,
    playerLevel: 1,
    coins: 450,
    gems: 15,
    levelStars: {},
    levelScores: {},
    highestUnlockedLevel: 1,
    inventory: createEmptyInventory(),
    stats: {
      totalPopped: 0,
      droppedBubbles: 0,
      totalShots: 0,
      successfulShots: 0,
      perfectShots: 0,
      levelsCleared: 0,
      bossesDefeated: 0,
      dailyCompleted: 0,
      boostersUsed: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      maxCombo: 0,
      winStreak: 0,
      bestWinStreak: 0,
      bestScore: 0,
      modeHighScores: createEmptyModeScores(),
    },
    achievementsClaimed: [],
    dailyStreak: 0,
    lastDailyClaimDate: '',
    dailyChallengeDates: [],
    missionsDate: today,
    missions: generateDailyMissions(today),
    audio: {
      sfxEnabled: true,
      sfxVolume: 0.72,
      musicEnabled: false,
      musicVolume: 0.3,
      vibrationEnabled: true,
    },
    accessibility: {
      colorblindSymbols: false,
      highContrast: false,
      reducedMotion: false,
      largeText: false,
      leftHanded: false,
      tapToShoot: false,
      aimSensitivity: 1.0,
      graphicsQuality: 'auto',
    },
    cosmetics: {
      themeId: 'midnight_arcade',
      bubbleStyle: 'jewel',
      shooterStyle: 'royal',
      unlockedThemes: ['midnight_arcade', 'minimal_dark'],
    },
    onboardingDone: true,
    tutorialSeen: false,
    savedSession: null,
    localLeaderboard: [
      { id: 'rival-1', name: 'Aarav', mode: 'classic', score: 8420, date: today, isPlayer: false },
      { id: 'rival-2', name: 'Maya', mode: 'arcade', score: 6950, date: today, isPlayer: false },
      { id: 'rival-3', name: 'Kabir', mode: 'time_attack', score: 5400, date: today, isPlayer: false },
      { id: 'rival-4', name: 'Sofia', mode: 'adventure', score: 11200, date: today, isPlayer: false },
      { id: 'rival-5', name: 'Rohan', mode: 'endless', score: 9150, date: today, isPlayer: false },
    ],
  };
}

export function getTotalStars(save: PlayerSave): number {
  return Object.values(save.levelStars).reduce((sum, s) => sum + s, 0);
}

export function getAchievementProgress(save: PlayerSave, def: AchievementDef): number {
  const s = save.stats;
  switch (def.metric) {
    case 'totalPopped': return s.totalPopped;
    case 'levelsCleared': return s.levelsCleared;
    case 'starsEarned': return getTotalStars(save);
    case 'maxCombo': return s.maxCombo;
    case 'bossesDefeated': return s.bossesDefeated;
    case 'dailyCompleted': return s.dailyCompleted;
    case 'themesUnlocked': return save.cosmetics.unlockedThemes.length;
    case 'bestScore': return s.bestScore;
    case 'winStreak': return s.bestWinStreak;
    case 'droppedBubbles': return s.droppedBubbles;
    case 'boostersUsed': return s.boostersUsed;
    case 'perfectShots': return s.perfectShots;
  }
}
