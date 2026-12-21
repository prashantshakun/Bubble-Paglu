export type BubbleColorId = 0 | 1 | 2 | 3 | 4 | 5;

export type BubbleType =
  | 'standard'
  | 'rainbow'
  | 'fire'
  | 'ice'
  | 'bomb'
  | 'stone'
  | 'metal'
  | 'glass'
  | 'lightning'
  | 'mystery'
  | 'locked'
  | 'chain'
  | 'poison'
  | 'ghost'
  | 'magnetic'
  | 'color_changing'
  | 'portal'
  | 'shield'
  | 'golden'
  | 'star'
  | 'crystal'
  | 'multicolor'
  | 'treasure'
  | 'black_hole'
  | 'expanding';

export type BoosterType =
  | 'fireball'
  | 'area_bomb'
  | 'rainbow_shooter'
  | 'lightning_strike'
  | 'color_eliminator'
  | 'extra_bubbles'
  | 'extended_aim'
  | 'undo_shot'
  | 'bubble_shuffle'
  | 'freeze_timer'
  | 'row_destroyer'
  | 'precision_shooter'
  | 'double_score'
  | 'laser_beam';

export type GameMode =
  | 'classic'
  | 'adventure'
  | 'arcade'
  | 'endless'
  | 'zen'
  | 'puzzle'
  | 'survival'
  | 'time_attack'
  | 'boss_battle'
  | 'daily_challenge'
  | 'ai_practice';

export type EnginePhase =
  | 'idle'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'defeat';

export type BubbleVisualStyle = 'jewel' | 'glossy' | 'matte' | 'neon' | 'minimal';
export type ShooterStyle = 'royal' | 'classic' | 'cyber' | 'crystal';
export type GraphicsQuality = 'auto' | 'high' | 'low';

export interface GridBubble {
  id: number;
  row: number;
  col: number;
  color: BubbleColorId;
  type: BubbleType;
  /** Remaining hits for ice/locked/chain/shield/stone/glass bubbles */
  hp: number;
  /** Secondary color for multicolor bubbles */
  secondaryColor?: BubbleColorId;
  /** Turns since placement for expanding/color_changing bubbles */
  age: number;
  /** Pop/shake visual pulse timer (seconds) */
  pulse?: number;
}

export interface BubbleSpec {
  color: BubbleColorId;
  type: BubbleType;
  hp?: number;
  secondaryColor?: BubbleColorId;
}

export interface LevelObjective {
  kind: 'clear_all' | 'collect_stars' | 'score_target' | 'defeat_boss' | 'clear_ice' | 'survive_time';
  target: number;
  label: string;
}

export interface LevelDefinition {
  id: number;
  version: number;
  worldId: number;
  worldLevel: number;
  name: string;
  mode: GameMode;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert' | 'boss';
  seed: number;
  colors: BubbleColorId[];
  shots: number; // 0 = unlimited
  timeLimitSec?: number;
  descendEveryShots?: number;
  starThresholds: [number, number, number];
  objective: LevelObjective;
  isBoss?: boolean;
  bossName?: string;
  bossHp?: number;
  layout: Array<{
    row: number;
    col: number;
    color: BubbleColorId;
    type: BubbleType;
    hp?: number;
  }>;
}

export interface LevelValidationResult {
  levelId: number;
  valid: boolean;
  errors: string[];
  warnings: string[];
  bubbleCount: number;
  colorDistribution: Record<number, number>;
  reachableColors: number;
  estimatedMinShots: number;
  difficultyScore: number;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  cost: number;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  arenaBg: string;
  arenaBorder: string;
  accent: string;
  accentSoft: string;
  dangerLine: string;
  ambientKind: 'stars' | 'bokeh' | 'snow' | 'diyas' | 'petals' | 'sparks' | 'lanterns' | 'leaves';
  bubblePalette: [string, string, string, string, string, string];
  useHeroArt?: boolean;
}

export interface WorldDefinition {
  id: number;
  name: string;
  subtitle: string;
  themeId: string;
  accent: string;
  levelRange: [number, number];
  unlockStars: number;
}

export interface AccessibilitySettings {
  colorblindSymbols: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  largeText: boolean;
  leftHanded: boolean;
  tapToShoot: boolean;
  aimSensitivity: number; // 0.6 to 1.5
  graphicsQuality: GraphicsQuality;
}

export interface AudioSettings {
  sfxEnabled: boolean;
  sfxVolume: number; // 0 to 1
  musicEnabled: boolean;
  musicVolume: number; // 0 to 1
  vibrationEnabled: boolean;
}

export interface CosmeticSettings {
  themeId: string;
  bubbleStyle: BubbleVisualStyle;
  shooterStyle: ShooterStyle;
  unlockedThemes: string[];
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  metric:
    | 'totalPopped'
    | 'levelsCleared'
    | 'starsEarned'
    | 'maxCombo'
    | 'bossesDefeated'
    | 'dailyCompleted'
    | 'themesUnlocked'
    | 'bestScore'
    | 'winStreak'
    | 'droppedBubbles'
    | 'boostersUsed'
    | 'perfectShots';
  target: number;
}

export interface MissionState {
  id: string;
  title: string;
  description: string;
  metric: 'pop' | 'drop' | 'combo' | 'win' | 'booster' | 'score';
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
  period: 'daily' | 'weekly';
}

export interface SavedSession {
  mode: GameMode;
  levelId: number;
  seed: number;
  score: number;
  shotsLeft: number;
  shotsTaken: number;
  timeLeftSec: number;
  rowOffset: number;
  currentColor: BubbleColorId;
  currentType: BubbleType;
  nextColor: BubbleColorId;
  nextType: BubbleType;
  combo: number;
  maxCombo: number;
  starsCollected: number;
  bossHp: number;
  bossMaxHp: number;
  aiScore: number;
  grid: Array<{
    row: number;
    col: number;
    color: BubbleColorId;
    type: BubbleType;
    hp: number;
  }>;
  savedAt: number;
}

export interface PlayerStats {
  totalPopped: number;
  droppedBubbles: number;
  totalShots: number;
  successfulShots: number;
  perfectShots: number;
  levelsCleared: number;
  bossesDefeated: number;
  dailyCompleted: number;
  boostersUsed: number;
  gamesPlayed: number;
  gamesWon: number;
  maxCombo: number;
  winStreak: number;
  bestWinStreak: number;
  bestScore: number;
  modeHighScores: Record<GameMode, number>;
}

export interface PlayerSave {
  version: number;
  playerName: string;
  avatarColor: string;
  xp: number;
  playerLevel: number;
  coins: number;
  gems: number;
  /** Map of levelId -> stars earned (1..3) */
  levelStars: Record<number, number>;
  /** Map of levelId -> best score */
  levelScores: Record<number, number>;
  highestUnlockedLevel: number;
  inventory: Record<BoosterType, number>;
  stats: PlayerStats;
  achievementsClaimed: string[];
  dailyStreak: number;
  lastDailyClaimDate: string;
  dailyChallengeDates: string[];
  missionsDate: string;
  missions: MissionState[];
  audio: AudioSettings;
  accessibility: AccessibilitySettings;
  cosmetics: CosmeticSettings;
  onboardingDone: boolean;
  tutorialSeen: boolean;
  savedSession: SavedSession | null;
  localLeaderboard: Array<{
    id: string;
    name: string;
    mode: GameMode;
    score: number;
    date: string;
    isPlayer: boolean;
  }>;
}

export interface GameHudSnapshot {
  phase: EnginePhase;
  mode: GameMode;
  levelId: number;
  levelName: string;
  worldName: string;
  score: number;
  bestScore: number;
  shotsLeft: number;
  totalShots: number;
  unlimitedShots: boolean;
  timeLeftSec: number;
  hasTimer: boolean;
  timerFrozenSec: number;
  doubleScoreShots: number;
  extendedAimActive: boolean;
  combo: number;
  maxCombo: number;
  bubblesRemaining: number;
  starsCollected: number;
  starThresholds: [number, number, number];
  earnedStars: number;
  objectiveLabel: string;
  objectiveCurrent: number;
  objectiveTarget: number;
  currentBubble: BubbleSpec;
  nextBubble: BubbleSpec;
  activeBooster: BoosterType | null;
  canUndo: boolean;
  isBoss: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossAttackIn: number;
  aiMode: boolean;
  aiScore: number;
  aiStatus: string;
  descendIn: number; // shots until next row push, 0 if disabled
  dangerProximity: number; // 0..1
  coinsEarned: number;
  xpEarned: number;
  poppedThisRun: number;
  droppedThisRun: number;
  hintAvailable: boolean;
  elapsedSec: number;
}
