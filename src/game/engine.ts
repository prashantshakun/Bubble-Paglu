import { findBestShotHint, selectSmartBubbleColor } from './ai';
import { audioEngine } from './audio';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BUBBLE_COLORS,
  DANGER_LINE_Y,
  DEFAULT_AIM_DOTS,
  EXTENDED_AIM_DOTS,
  NEXT_BUBBLE_X,
  NEXT_BUBBLE_Y,
  PROJECTILE_SPEED,
  ROW_HEIGHT,
  SHOOTER_X,
  SHOOTER_Y,
  WALL_LEFT,
  WALL_RIGHT,
} from './constants';
import { getBubbleScoreValue, resolveShotOnGrid } from './graph';
import {
  cellKey,
  findNearestEmptyCell,
  getColsInRow,
  getLowestBubbleY,
  getPresentColors,
  gridToPixel,
} from './hexGrid';
import { buildModeLevel } from './levelGenerator';
import {
  angleFromPointer,
  clampAimAngle,
  predictTrajectory,
  stepProjectile,
} from './physics';
import {
  BubbleRenderer,
  type ActiveProjectile,
  type FallingBubble,
  type FloatingText,
  type LaserEffect,
  type Particle,
} from './renderer';
import { getWorldById } from './themes';
import type {
  AccessibilitySettings,
  BoosterType,
  BubbleColorId,
  BubbleSpec,
  BubbleType,
  BubbleVisualStyle,
  EnginePhase,
  GameHudSnapshot,
  GameMode,
  GridBubble,
  LevelDefinition,
  SavedSession,
  ShooterStyle,
  ThemeDefinition,
} from './types';

interface UndoSnapshot {
  grid: Array<GridBubble>;
  rowOffset: number;
  score: number;
  shotsLeft: number;
  shotsTaken: number;
  combo: number;
  starsCollected: number;
  currentBubble: BubbleSpec;
  nextBubble: BubbleSpec;
  bossHp: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onSessionChange?: (session: SavedSession | null) => void;
  onGameComplete?: (summary: {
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
  onBoosterConsumed?: (booster: BoosterType) => void;
}

export class BubbleGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new BubbleRenderer();
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private nextBubbleId = 1;

  private phase: EnginePhase = 'idle';
  private level: LevelDefinition = buildModeLevel('classic', 1);
  private grid = new Map<string, GridBubble>();
  private rowOffset = 0;
  private dropYOffset = 0;
  private bestScore = 0;

  private score = 0;
  private shotsLeft = 36;
  private shotsTaken = 0;
  private successfulShots = 0;
  private timeLeftSec = 0;
  private timerFrozenSec = 0;
  private doubleScoreShots = 0;
  private extendedAimActive = false;
  private elapsedSec = 0;

  private combo = 0;
  private maxCombo = 0;
  private poppedThisRun = 0;
  private droppedThisRun = 0;
  private starsCollected = 0;
  private coinsEarned = 0;

  private bossHp = 0;
  private bossMaxHp = 0;
  private bossAttackIn = 0;
  private bossHitFlash = 0;

  private aiScore = 0;
  private aiTimer = 0;
  private aiStatus = 'Warming up';

  private currentBubble: BubbleSpec = { color: 0, type: 'standard' };
  private nextBubble: BubbleSpec = { color: 1, type: 'standard' };
  private activeBooster: BoosterType | null = null;
  private undoStack: UndoSnapshot[] = [];

  private aimAngle = -Math.PI / 2;
  private isAiming = false;
  private pointerDown = false;
  private activePointerId: number | null = null;
  private hintTarget: { x: number; y: number; angle: number } | null = null;
  private hintTimer = 0;

  private projectile: ActiveProjectile | null = null;
  private falling: FallingBubble[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private lasers: LaserEffect[] = [];

  private shakeTimer = 0;
  private shakeMag = 0;
  private hudThrottle = 0;

  private theme: ThemeDefinition;
  private bubbleStyle: BubbleVisualStyle = 'jewel';
  private shooterStyle: ShooterStyle = 'royal';
  private accessibility: AccessibilitySettings = {
    colorblindSymbols: false,
    highContrast: false,
    reducedMotion: false,
    largeText: false,
    leftHanded: false,
    tapToShoot: false,
    aimSensitivity: 1,
    graphicsQuality: 'auto',
  };

  private keyState = new Set<string>();
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    theme: ThemeDefinition,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.theme = theme;
    this.callbacks = callbacks;

    this.bindEvents();
    this.handleResize();
    this.startLoop();
  }

  public setAppearance(
    theme: ThemeDefinition,
    bubbleStyle: BubbleVisualStyle,
    shooterStyle: ShooterStyle,
    accessibility: AccessibilitySettings
  ): void {
    this.theme = theme;
    this.bubbleStyle = bubbleStyle;
    this.shooterStyle = shooterStyle;
    this.accessibility = accessibility;
  }

  public startLevel(mode: GameMode, levelId = 1, bestScore = 0): void {
    this.level = buildModeLevel(mode, levelId);
    this.bestScore = bestScore;
    this.resetInternalState();

    for (const item of this.level.layout) {
      const id = this.nextBubbleId++;
      this.grid.set(cellKey(item.row, item.col), {
        id,
        row: item.row,
        col: item.col,
        color: item.color,
        type: item.type,
        hp: item.hp ?? 1,
        age: 0,
      });
    }

    this.currentBubble = { color: this.pickColor(), type: 'standard' };
    this.nextBubble = { color: this.pickColor(), type: 'standard' };
    this.phase = 'playing';
    this.saveSessionSnapshot();
    this.emitHud(true);
  }

  public restoreSession(session: SavedSession, bestScore = 0): void {
    this.level = buildModeLevel(session.mode, session.levelId);
    this.bestScore = bestScore;
    this.resetInternalState();

    this.score = session.score;
    this.shotsLeft = session.shotsLeft;
    this.shotsTaken = session.shotsTaken;
    this.timeLeftSec = session.timeLeftSec;
    this.rowOffset = session.rowOffset;
    this.combo = session.combo;
    this.maxCombo = session.maxCombo;
    this.starsCollected = session.starsCollected;
    this.bossHp = session.bossHp;
    this.bossMaxHp = session.bossMaxHp;
    this.aiScore = session.aiScore;
    this.currentBubble = { color: session.currentColor, type: session.currentType };
    this.nextBubble = { color: session.nextColor, type: session.nextType };

    for (const b of session.grid) {
      const id = this.nextBubbleId++;
      this.grid.set(cellKey(b.row, b.col), {
        id,
        row: b.row,
        col: b.col,
        color: b.color,
        type: b.type,
        hp: b.hp,
        age: 0,
      });
    }

    this.phase = 'playing';
    this.emitHud(true);
  }

  private resetInternalState(): void {
    this.grid.clear();
    this.rowOffset = 0;
    this.dropYOffset = 0;
    this.score = 0;
    this.shotsLeft = this.level.shots;
    this.shotsTaken = 0;
    this.successfulShots = 0;
    this.timeLeftSec = this.level.timeLimitSec ?? 0;
    this.timerFrozenSec = 0;
    this.doubleScoreShots = 0;
    this.extendedAimActive = false;
    this.elapsedSec = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.poppedThisRun = 0;
    this.droppedThisRun = 0;
    this.starsCollected = 0;
    this.coinsEarned = 0;
    this.bossMaxHp = this.level.bossHp ?? 0;
    this.bossHp = this.bossMaxHp;
    this.bossAttackIn = this.level.isBoss ? 5 : 0;
    this.bossHitFlash = 0;
    this.aiScore = 0;
    this.aiTimer = 2.5;
    this.aiStatus = 'Aiming...';
    this.activeBooster = null;
    this.undoStack = [];
    this.projectile = null;
    this.falling = [];
    this.particles = [];
    this.texts = [];
    this.lasers = [];
    this.hintTarget = null;
    this.hintTimer = 0;
    this.aimAngle = -Math.PI / 2;
    this.isAiming = false;
    this.pointerDown = false;
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.saveSessionSnapshot();
      this.emitHud(true);
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTs = performance.now();
      this.emitHud(true);
    }
  }

  public restart(): void {
    this.startLevel(this.level.mode, this.level.id, this.bestScore);
  }

  public swapBubbles(): void {
    if (this.phase !== 'playing' || this.projectile) return;
    const temp = this.currentBubble;
    this.currentBubble = this.nextBubble;
    this.nextBubble = temp;
    this.activeBooster = null;
    this.hintTarget = null;
    audioEngine.playSwap();
    this.emitHud(true);
  }

  public requestHint(): void {
    if (this.phase !== 'playing' || this.projectile) return;
    const rec = findBestShotHint(
      this.grid,
      this.rowOffset,
      this.currentBubble.color,
      this.currentBubble.type,
      this.dropYOffset
    );
    if (rec) {
      this.hintTarget = { x: rec.snapPixel.x, y: rec.snapPixel.y, angle: rec.angle };
      this.hintTimer = 4.2;
      this.aimAngle = rec.angle;
      audioEngine.playButton();
      this.emitHud(true);
    }
  }

  public activateBooster(booster: BoosterType): boolean {
    if (this.phase !== 'playing' || this.projectile) return false;

    if (booster === 'undo_shot') {
      if (this.undoStack.length === 0) return false;
      const snap = this.undoStack.pop()!;
      this.grid.clear();
      for (const b of snap.grid) {
        this.grid.set(cellKey(b.row, b.col), { ...b });
      }
      this.rowOffset = snap.rowOffset;
      this.score = snap.score;
      this.shotsLeft = snap.shotsLeft;
      this.shotsTaken = snap.shotsTaken;
      this.combo = snap.combo;
      this.starsCollected = snap.starsCollected;
      this.currentBubble = { ...snap.currentBubble };
      this.nextBubble = { ...snap.nextBubble };
      this.bossHp = snap.bossHp;
      audioEngine.playBooster();
      this.spawnText(SHOOTER_X, SHOOTER_Y - 40, 'UNDONE', '#cbd5e1', 1);
      this.callbacks.onBoosterConsumed?.(booster);
      this.emitHud(true);
      return true;
    }

    if (booster === 'extra_bubbles') {
      if (this.level.shots === 0) return false;
      this.shotsLeft += 5;
      audioEngine.playBooster();
      this.spawnText(SHOOTER_X, SHOOTER_Y - 48, '+5 SHOTS', '#4ade80', 1.15);
      this.callbacks.onBoosterConsumed?.(booster);
      this.emitHud(true);
      return true;
    }

    if (booster === 'extended_aim' || booster === 'precision_shooter') {
      this.extendedAimActive = true;
      audioEngine.playBooster();
      this.spawnText(SHOOTER_X, SHOOTER_Y - 48, 'LONG SIGHT', '#38bdf8', 1.1);
      this.callbacks.onBoosterConsumed?.(booster);
      this.emitHud(true);
      return true;
    }

    if (booster === 'freeze_timer') {
      this.timerFrozenSec = Math.max(this.timerFrozenSec, 12);
      audioEngine.playBooster();
      this.spawnText(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 40, 'CLOCK FROZEN', '#67e8f9', 1.15);
      this.callbacks.onBoosterConsumed?.(booster);
      this.emitHud(true);
      return true;
    }

    if (booster === 'double_score') {
      this.doubleScoreShots = 5;
      audioEngine.playBooster();
      this.spawnText(SHOOTER_X, SHOOTER_Y - 48, '2X SCORE', '#fbbf24', 1.15);
      this.callbacks.onBoosterConsumed?.(booster);
      this.emitHud(true);
      return true;
    }

    if (booster === 'bubble_shuffle') {
      const colors = this.level.colors;
      for (const b of this.grid.values()) {
        if (b.type === 'stone' || b.type === 'metal') continue;
        b.color = colors[Math.floor(Math.random() * colors.length)];
        b.pulse = 0.35;
      }
      this.currentBubble = { color: this.pickColor(), type: 'standard' };
      audioEngine.playBooster();
      this.spawnText(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 80, 'SHUFFLED', '#2dd4bf', 1.15);
      this.callbacks.onBoosterConsumed?.(booster);
      this.emitHud(true);
      return true;
    }

    if (booster === 'color_eliminator') {
      const targetColor = this.currentBubble.color;
      const toClear: GridBubble[] = [];
      for (const b of this.grid.values()) {
        if (b.color === targetColor && b.type !== 'stone' && b.type !== 'metal') {
          toClear.push(b);
        }
      }
      if (toClear.length === 0) return false;
      for (const b of toClear) {
        this.grid.delete(cellKey(b.row, b.col));
        const pos = gridToPixel(b.row, b.col, this.rowOffset, this.dropYOffset);
        this.spawnBurst(pos.x, pos.y, this.theme.bubblePalette[b.color], 10);
      }
      this.addScore(toClear.length * 140);
      this.poppedThisRun += toClear.length;
      audioEngine.playBooster();
      this.spawnText(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 60, `CLEARED ${toClear.length}`, '#f472b6', 1.2);
      this.callbacks.onBoosterConsumed?.(booster);
      this.checkWinOrLoss();
      this.emitHud(true);
      return true;
    }

    if (booster === 'row_destroyer') {
      let maxRow = -1;
      for (const b of this.grid.values()) {
        if (b.row > maxRow) maxRow = b.row;
      }
      if (maxRow < 0) return false;
      const cleared: GridBubble[] = [];
      for (const b of this.grid.values()) {
        if (b.row === maxRow) cleared.push(b);
      }
      for (const b of cleared) {
        this.grid.delete(cellKey(b.row, b.col));
        const pos = gridToPixel(b.row, b.col, this.rowOffset, this.dropYOffset);
        this.spawnBurst(pos.x, pos.y, '#fb7185', 10);
      }
      const p0 = gridToPixel(maxRow, 0, this.rowOffset, this.dropYOffset);
      this.lasers.push({ x1: WALL_LEFT, y1: p0.y, x2: WALL_RIGHT, y2: p0.y, life: 0.34, maxLife: 0.34, color: '#f43f5e' });
      this.addScore(cleared.length * 160);
      this.poppedThisRun += cleared.length;
      this.triggerShake(7, 0.22);
      audioEngine.playBooster();
      this.callbacks.onBoosterConsumed?.(booster);
      this.checkWinOrLoss();
      this.emitHud(true);
      return true;
    }

    // Projectile boosters (arm for next shot!)
    if (
      booster === 'fireball' ||
      booster === 'area_bomb' ||
      booster === 'rainbow_shooter' ||
      booster === 'lightning_strike' ||
      booster === 'laser_beam'
    ) {
      if (this.activeBooster === booster) {
        this.activeBooster = null;
        this.emitHud(true);
        return false;
      }
      this.activeBooster = booster;
      if (booster === 'rainbow_shooter') {
        this.currentBubble = { color: this.currentBubble.color, type: 'rainbow' };
      }
      audioEngine.playBooster();
      this.callbacks.onBoosterConsumed?.(booster);
      this.emitHud(true);
      return true;
    }

    return false;
  }

  public shootCurrent(): void {
    if (this.phase !== 'playing' || this.projectile) return;
    if (this.level.shots > 0 && this.shotsLeft <= 0) return;

    this.pushUndoSnapshot();
    const angle = clampAimAngle(this.aimAngle);
    const boosterType = this.activeBooster;

    let projType: BubbleType = this.currentBubble.type;
    if (boosterType === 'fireball') projType = 'fire';
    else if (boosterType === 'area_bomb') projType = 'bomb';
    else if (boosterType === 'lightning_strike') projType = 'lightning';
    else if (boosterType === 'rainbow_shooter') projType = 'rainbow';

    if (boosterType === 'laser_beam') {
      this.fireLaserBeam(angle);
      this.activeBooster = null;
      return;
    }

    this.projectile = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx: Math.cos(angle) * PROJECTILE_SPEED,
      vy: Math.sin(angle) * PROJECTILE_SPEED,
      color: this.currentBubble.color,
      type: projType,
      trail: [],
    };

    this.activeBooster = null;
    this.hintTarget = null;
    this.shotsTaken += 1;
    if (this.level.shots > 0) this.shotsLeft -= 1;
    if (this.doubleScoreShots > 0) this.doubleScoreShots -= 1;

    // Advance next bubble immediately
    this.currentBubble = this.nextBubble;
    this.nextBubble = { color: this.pickColor(), type: 'standard' };
    audioEngine.playShoot();
    this.emitHud(true);
  }

  private fireLaserBeam(angle: number): void {
    const endX = SHOOTER_X + Math.cos(angle) * 760;
    const endY = SHOOTER_Y + Math.sin(angle) * 760;
    const pred = predictTrajectory(angle, this.grid, this.rowOffset, 80, this.dropYOffset);
    const hitCells: Array<{ row: number; col: number }> = [];
    for (const b of this.grid.values()) {
      const pos = gridToPixel(b.row, b.col, this.rowOffset, this.dropYOffset);
      const dist = pointToSegmentDistance(pos.x, pos.y, SHOOTER_X, SHOOTER_Y, endX, endY);
      if (dist <= 26) hitCells.push({ row: b.row, col: b.col });
    }
    const targetCell = pred.snapCell ?? { row: 0, col: 5 };
    const pseudo: GridBubble = {
      id: this.nextBubbleId++,
      row: targetCell.row,
      col: targetCell.col,
      color: this.currentBubble.color,
      type: 'standard',
      hp: 1,
      age: 0,
    };
    const outcome = resolveShotOnGrid(pseudo, this.grid, this.rowOffset, {
      forceBlast: 'laser_beam',
      laserPathCells: hitCells,
    });
    this.lasers.push({ x1: SHOOTER_X, y1: SHOOTER_Y, x2: endX, y2: endY, life: 0.36, maxLife: 0.36, color: '#06b6d4' });
    this.applyOutcomeEffects(outcome, SHOOTER_X, SHOOTER_Y - 180);
    this.triggerShake(6, 0.2);
    audioEngine.playBooster();
    this.shotsTaken += 1;
    if (this.level.shots > 0) this.shotsLeft -= 1;
    this.currentBubble = this.nextBubble;
    this.nextBubble = { color: this.pickColor(), type: 'standard' };
    this.checkWinOrLoss();
    this.emitHud(true);
  }

  private pushUndoSnapshot(): void {
    const snap: UndoSnapshot = {
      grid: Array.from(this.grid.values()).map((b) => ({ ...b })),
      rowOffset: this.rowOffset,
      score: this.score,
      shotsLeft: this.shotsLeft,
      shotsTaken: this.shotsTaken,
      combo: this.combo,
      starsCollected: this.starsCollected,
      currentBubble: { ...this.currentBubble },
      nextBubble: { ...this.nextBubble },
      bossHp: this.bossHp,
    };
    this.undoStack.push(snap);
    if (this.undoStack.length > 5) this.undoStack.shift();
  }

  private pickColor(): BubbleColorId {
    return selectSmartBubbleColor(this.grid, this.level.colors, this.rowOffset);
  }

  private addScore(points: number): void {
    const mul = this.doubleScoreShots > 0 ? 2 : 1;
    this.score += Math.round(points * mul);
    if (this.score > this.bestScore) this.bestScore = this.score;
  }

  private applyOutcomeEffects(
    outcome: ReturnType<typeof resolveShotOnGrid>,
    impactX: number,
    impactY: number
  ): void {
    const poppedCount = outcome.popped.length;
    const droppedCount = outcome.dropped.length;

    if (poppedCount > 0) {
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.successfulShots += 1;
    } else {
      this.combo = 0;
    }

    let gained = 0;
    for (const b of outcome.popped) {
      const pos = gridToPixel(b.row, b.col, this.rowOffset, this.dropYOffset);
      this.spawnBurst(pos.x, pos.y, this.theme.bubblePalette[b.color], 11);
      gained += getBubbleScoreValue(b.type);
    }
    for (const b of outcome.dropped) {
      const pos = gridToPixel(b.row, b.col, this.rowOffset, this.dropYOffset);
      this.falling.push({
        x: pos.x,
        y: pos.y,
        vx: (Math.random() - 0.5) * 140,
        vy: -90 - Math.random() * 80,
        rot: 0,
        vRot: (Math.random() - 0.5) * 5,
        color: b.color,
        type: b.type,
        alpha: 1,
      });
      gained += getBubbleScoreValue(b.type) * 1.5;
    }

    if (poppedCount > 0) {
      const comboMult = 1 + Math.min(2.2, (this.combo - 1) * 0.25);
      const totalPts = Math.round(gained * comboMult);
      this.addScore(totalPts);
      this.poppedThisRun += poppedCount;
      this.droppedThisRun += droppedCount;
      this.coinsEarned += outcome.coinsEarned;
      this.starsCollected += outcome.starsCollected;

      if (this.level.isBoss && this.bossHp > 0) {
        const dmg = poppedCount * 55 + droppedCount * 95 + (outcome.triggeredSpecials.length * 120);
        this.bossHp = Math.max(0, this.bossHp - dmg);
        this.bossHitFlash = 0.25;
        this.spawnText(ARENA_WIDTH / 2, 108, `-${dmg} HP`, '#fbbf24', 1.15);
      }

      const label = this.combo >= 2 ? `+${totalPts}  ${this.combo}x!` : `+${totalPts}`;
      this.spawnText(impactX, impactY - 12, label, this.combo >= 3 ? '#fde047' : '#ffffff', this.combo >= 2 ? 1.22 : 1);
      if (droppedCount >= 3) {
        this.spawnText(impactX, impactY + 20, `DROP ${droppedCount}!`, '#38bdf8', 1.05);
      }

      audioEngine.playPop(this.combo, poppedCount);
      if (droppedCount > 0) audioEngine.playDrop(droppedCount);
      if (poppedCount >= 5 || outcome.triggeredSpecials.length > 0 || droppedCount >= 4) {
        this.triggerShake(Math.min(10, 3 + outcome.triggeredSpecials.length * 3 + droppedCount * 0.4), 0.2);
      }
    } else {
      audioEngine.playSnap();
    }

    // Descend row check
    const descendEvery = this.level.descendEveryShots ?? 0;
    if (descendEvery > 0 && this.shotsTaken > 0 && this.shotsTaken % descendEvery === 0 && poppedCount === 0) {
      this.pushCeilingRowDown();
    }

    // Boss counter-attack row push
    if (this.level.isBoss && this.bossHp > 0) {
      this.bossAttackIn -= 1;
      if (this.bossAttackIn <= 0) {
        this.bossAttackIn = 6;
        this.pushCeilingRowDown();
        this.spawnText(ARENA_WIDTH / 2, 140, 'BOSS WAVE!', '#fb7185', 1.2);
      }
    }

    // Ensure loaded colors remain present on board
    const present = getPresentColors(this.grid);
    if (present.length > 0) {
      if (this.currentBubble.type === 'standard' && !present.includes(this.currentBubble.color)) {
        this.currentBubble.color = this.pickColor();
      }
      if (this.nextBubble.type === 'standard' && !present.includes(this.nextBubble.color)) {
        this.nextBubble.color = this.pickColor();
      }
    }
  }

  private pushCeilingRowDown(): void {
    const newGrid = new Map<string, GridBubble>();
    for (const b of this.grid.values()) {
      const nextRow = b.row + 1;
      newGrid.set(cellKey(nextRow, b.col), { ...b, row: nextRow });
    }
    this.rowOffset = (this.rowOffset + 1) & 1;
    const cols = getColsInRow(0, this.rowOffset);
    for (let c = 0; c < cols; c++) {
      const color = this.level.colors[Math.floor(Math.random() * this.level.colors.length)];
      newGrid.set(cellKey(0, c), {
        id: this.nextBubbleId++,
        row: 0,
        col: c,
        color,
        type: 'standard',
        hp: 1,
        age: 0,
      });
    }
    this.grid = newGrid;
    this.dropYOffset = -ROW_HEIGHT;
    this.triggerShake(4, 0.16);
  }

  private checkWinOrLoss(): void {
    if (this.phase !== 'playing') return;

    // 1. Victory checks
    if (this.level.isBoss && this.bossHp <= 0) {
      this.finishRun(true);
      return;
    }
    if (this.level.objective.kind === 'collect_stars' && this.starsCollected >= this.level.objective.target) {
      this.finishRun(true);
      return;
    }
    if (this.grid.size === 0) {
      // Bonus points for remaining shots
      if (this.level.shots > 0 && this.shotsLeft > 0) {
        this.addScore(this.shotsLeft * 180);
      }
      this.finishRun(true);
      return;
    }

    // 2. Defeat checks
    const lowestY = getLowestBubbleY(this.grid, this.rowOffset, 0);
    if (lowestY >= DANGER_LINE_Y) {
      this.finishRun(false);
      return;
    }
    if (this.level.timeLimitSec && this.timeLeftSec <= 0) {
      this.finishRun(this.score >= this.level.objective.target);
      return;
    }
    if (this.level.shots > 0 && this.shotsLeft <= 0) {
      if (this.level.mode === 'ai_practice') {
        this.finishRun(this.score >= this.aiScore);
      } else {
        this.finishRun(false);
      }
      return;
    }

    this.saveSessionSnapshot();
  }

  private finishRun(won: boolean): void {
    this.phase = won ? 'victory' : 'defeat';
    this.callbacks.onSessionChange?.(null);

    const stars = won ? this.computeStars() : 0;
    const bonusCoins = won
      ? 30 + stars * 22 + (this.level.isBoss ? 120 : 0) + (this.level.mode === 'daily_challenge' ? 80 : 0)
      : Math.max(8, Math.round(this.poppedThisRun * 0.4));
    const totalCoins = this.coinsEarned + bonusCoins;
    const xpEarned = won
      ? 60 + stars * 35 + Math.round(this.score / 120)
      : 20 + Math.round(this.poppedThisRun * 1.2);

    this.coinsEarned = totalCoins;
    if (won) audioEngine.playVictory();
    else audioEngine.playDefeat();

    this.callbacks.onGameComplete?.({
      won,
      mode: this.level.mode,
      levelId: this.level.id,
      score: this.score,
      stars,
      coinsEarned: totalCoins,
      xpEarned,
      popped: this.poppedThisRun,
      dropped: this.droppedThisRun,
      shotsTaken: this.shotsTaken,
      successfulShots: this.successfulShots,
      maxCombo: this.maxCombo,
      isBoss: Boolean(this.level.isBoss),
      bossDefeated: Boolean(this.level.isBoss && this.bossHp <= 0),
    });

    this.emitHud(true);
  }

  private computeStars(): number {
    const [s1, s2, s3] = this.level.starThresholds;
    if (this.score >= s3) return 3;
    if (this.score >= s2) return 2;
    if (this.score >= s1) return 1;
    return 1;
  }

  private saveSessionSnapshot(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') {
      this.callbacks.onSessionChange?.(null);
      return;
    }
    const session: SavedSession = {
      mode: this.level.mode,
      levelId: this.level.id,
      seed: this.level.seed,
      score: this.score,
      shotsLeft: this.shotsLeft,
      shotsTaken: this.shotsTaken,
      timeLeftSec: this.timeLeftSec,
      rowOffset: this.rowOffset,
      currentColor: this.currentBubble.color,
      currentType: this.currentBubble.type,
      nextColor: this.nextBubble.color,
      nextType: this.nextBubble.type,
      combo: this.combo,
      maxCombo: this.maxCombo,
      starsCollected: this.starsCollected,
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      aiScore: this.aiScore,
      grid: Array.from(this.grid.values()).map((b) => ({
        row: b.row,
        col: b.col,
        color: b.color,
        type: b.type,
        hp: b.hp,
      })),
      savedAt: Date.now(),
    };
    this.callbacks.onSessionChange?.(session);
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    const reduced = this.accessibility.reducedMotion;
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 20,
      color,
      alpha: 0.75,
      life: 0.28,
      maxLife: 0.28,
      kind: 'ring',
    });
    const actualCount = reduced ? Math.min(4, count) : count;
    for (let i = 0; i < actualCount; i++) {
      const a = (Math.PI * 2 * i) / actualCount + Math.random() * 0.4;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        size: 3 + Math.random() * 4,
        color: i % 3 === 0 ? '#ffffff' : color,
        alpha: 0.95,
        life: 0.36 + Math.random() * 0.24,
        maxLife: 0.6,
        kind: 'spark',
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.texts.push({
      x: Math.max(70, Math.min(ARENA_WIDTH - 70, x)),
      y: Math.max(60, Math.min(SHOOTER_Y - 40, y)),
      vy: -48,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  private triggerShake(mag: number, dur: number): void {
    if (this.accessibility.reducedMotion) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTimer = Math.max(this.shakeTimer, dur);
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.update(dt);
      this.renderFrame();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.time += dt;

    // Keyboard fine aiming
    if (this.phase === 'playing') {
      const turnRate = 1.65 * this.accessibility.aimSensitivity;
      if (this.keyState.has('ArrowLeft') || this.keyState.has('KeyA')) {
        this.aimAngle = clampAimAngle(this.aimAngle - turnRate * dt);
        this.isAiming = true;
      }
      if (this.keyState.has('ArrowRight') || this.keyState.has('KeyD')) {
        this.aimAngle = clampAimAngle(this.aimAngle + turnRate * dt);
        this.isAiming = true;
      }
    }

    if (this.phase === 'playing') {
      this.elapsedSec += dt;

      if (this.timerFrozenSec > 0) {
        this.timerFrozenSec = Math.max(0, this.timerFrozenSec - dt);
      } else if (this.level.timeLimitSec && this.timeLeftSec > 0) {
        this.timeLeftSec = Math.max(0, this.timeLeftSec - dt);
        if (this.timeLeftSec <= 0) {
          this.checkWinOrLoss();
        }
      }

      // AI practice opponent simulation
      if (this.level.mode === 'ai_practice') {
        this.aiTimer -= dt;
        if (this.aiTimer <= 0) {
          this.aiTimer = 2.6 + Math.random() * 2.1;
          const burst = Math.random() < 0.7 ? Math.floor(240 + Math.random() * 480) : 0;
          if (burst > 0) {
            this.aiScore += burst;
            this.aiStatus = `Bot +${burst}`;
          } else {
            this.aiStatus = 'Bot missed';
          }
        }
      }
    }

    // Smooth drop-row spring
    if (this.dropYOffset < 0) {
      this.dropYOffset = Math.min(0, this.dropYOffset + dt * 190);
    }

    // Boss flash decay
    if (this.bossHitFlash > 0) this.bossHitFlash = Math.max(0, this.bossHitFlash - dt);

    // Hint timeout
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hintTarget = null;
    }

    // Bubble pulse timers
    for (const b of this.grid.values()) {
      if (b.pulse && b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt);
    }

    // Screen shake decay
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shakeMag = 0;
    }

    // Update projectile physics with continuous collision detection
    if (this.projectile && this.phase === 'playing') {
      const p = this.projectile;
      p.trail.unshift({ x: p.x, y: p.y, alpha: 1 });
      if (p.trail.length > 9) p.trail.pop();
      for (const tr of p.trail) tr.alpha = Math.max(0, tr.alpha - dt * 4.2);

      const res = stepProjectile(
        p.x,
        p.y,
        p.vx,
        p.vy,
        dt,
        this.grid,
        this.rowOffset,
        this.dropYOffset
      );
      p.x = res.x;
      p.y = res.y;
      p.vx = res.vx;
      p.vy = res.vy;

      if (res.bounced) audioEngine.playBounce();

      if (res.collided) {
        const snap = res.snapCell ?? findNearestEmptyCell(p.x, p.y, this.grid, this.rowOffset, this.dropYOffset);
        const placed: GridBubble = {
          id: this.nextBubbleId++,
          row: snap.row,
          col: snap.col,
          color: p.color,
          type: p.type,
          hp: 1,
          age: 0,
        };
        this.grid.set(cellKey(placed.row, placed.col), placed);
        const forceBlast =
          p.type === 'fire'
            ? 'fireball'
            : p.type === 'bomb'
              ? 'area_bomb'
              : p.type === 'lightning'
                ? 'lightning_strike'
                : undefined;
        const pos = gridToPixel(placed.row, placed.col, this.rowOffset, this.dropYOffset);
        this.projectile = null;

        const outcome = resolveShotOnGrid(placed, this.grid, this.rowOffset, { forceBlast });
        this.applyOutcomeEffects(outcome, pos.x, pos.y);
        this.checkWinOrLoss();
        this.emitHud(true);
      }
    }

    // Falling bubbles with gravity
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const fb = this.falling[i];
      fb.vy += 860 * dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      fb.rot += fb.vRot * dt;
      if (fb.x < WALL_LEFT + 18 || fb.x > WALL_RIGHT - 18) fb.vx *= -0.7;
      if (fb.y > ARENA_HEIGHT - 120) fb.alpha -= dt * 2.2;
      if (fb.y > ARENA_HEIGHT + 40 || fb.alpha <= 0) {
        this.falling.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 260 * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      this.lasers[i].life -= dt;
      if (this.lasers[i].life <= 0) this.lasers.splice(i, 1);
    }

    // Floating score texts
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const ft = this.texts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.texts.splice(i, 1);
    }

    // Throttled HUD updates (timers, danger meter)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.14) {
      this.hudThrottle = 0;
      if (this.phase === 'playing') this.emitHud(false);
    }
  }

  private renderFrame(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = this.canvas.width / dpr;
    const cssH = this.canvas.height / dpr;

    this.ctx.save();
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const dots = this.extendedAimActive ? EXTENDED_AIM_DOTS : DEFAULT_AIM_DOTS;
    const trajectory =
      this.phase === 'playing' && !this.projectile && (this.isAiming || this.pointerDown || this.hintTarget)
        ? predictTrajectory(this.aimAngle, this.grid, this.rowOffset, dots, this.dropYOffset)
        : null;

    this.renderer.render(this.ctx, cssW, cssH, {
      grid: this.grid,
      rowOffset: this.rowOffset,
      dropYOffset: this.dropYOffset,
      currentBubble: this.currentBubble,
      nextBubble: this.nextBubble,
      aimAngle: this.aimAngle,
      isAiming: this.isAiming || this.pointerDown,
      trajectory,
      projectile: this.projectile,
      falling: this.falling,
      particles: this.particles,
      texts: this.texts,
      lasers: this.lasers,
      hintTarget: this.hintTarget,
      theme: this.theme,
      bubbleStyle: this.bubbleStyle,
      shooterStyle: this.shooterStyle,
      accessibility: this.accessibility,
      time: this.time,
      shakeX,
      shakeY,
      dangerProximity: this.getDangerProximity(),
      isBoss: Boolean(this.level.isBoss),
      bossName: this.level.bossName ?? '',
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      bossHitFlash: this.bossHitFlash,
      timerFrozen: this.timerFrozenSec > 0,
    });

    this.ctx.restore();
  }

  private getDangerProximity(): number {
    if (this.grid.size === 0) return 0;
    const lowest = getLowestBubbleY(this.grid, this.rowOffset, this.dropYOffset);
    return Math.max(0, Math.min(1, (lowest - 180) / (DANGER_LINE_Y - 180)));
  }

  private emitHud(force: boolean): void {
    void force;
    const world = getWorldById(this.level.worldId);
    const descendEvery = this.level.descendEveryShots ?? 0;
    const descendIn = descendEvery > 0 ? descendEvery - (this.shotsTaken % descendEvery) : 0;

    let objectiveCurrent = 0;
    if (this.level.objective.kind === 'defeat_boss') {
      objectiveCurrent = Math.max(0, this.bossMaxHp - this.bossHp);
    } else if (this.level.objective.kind === 'collect_stars') {
      objectiveCurrent = this.starsCollected;
    } else if (this.level.objective.kind === 'score_target') {
      objectiveCurrent = this.score;
    } else {
      objectiveCurrent = Math.max(0, this.level.layout.length - this.grid.size);
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.level.mode,
      levelId: this.level.id,
      levelName: this.level.name,
      worldName: world.name,
      score: this.score,
      bestScore: this.bestScore,
      shotsLeft: this.shotsLeft,
      totalShots: this.level.shots,
      unlimitedShots: this.level.shots === 0,
      timeLeftSec: Math.ceil(this.timeLeftSec),
      hasTimer: Boolean(this.level.timeLimitSec),
      timerFrozenSec: Math.ceil(this.timerFrozenSec),
      doubleScoreShots: this.doubleScoreShots,
      extendedAimActive: this.extendedAimActive,
      combo: this.combo,
      maxCombo: this.maxCombo,
      bubblesRemaining: this.grid.size,
      starsCollected: this.starsCollected,
      starThresholds: this.level.starThresholds,
      earnedStars: this.computeStars(),
      objectiveLabel: this.level.objective.label,
      objectiveCurrent,
      objectiveTarget: this.level.objective.target,
      currentBubble: { ...this.currentBubble },
      nextBubble: { ...this.nextBubble },
      activeBooster: this.activeBooster,
      canUndo: this.undoStack.length > 0,
      isBoss: Boolean(this.level.isBoss),
      bossName: this.level.bossName ?? '',
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      bossAttackIn: this.bossAttackIn,
      aiMode: this.level.mode === 'ai_practice',
      aiScore: this.aiScore,
      aiStatus: this.aiStatus,
      descendIn,
      dangerProximity: this.getDangerProximity(),
      coinsEarned: this.coinsEarned,
      xpEarned: this.phase === 'victory' ? 60 + this.computeStars() * 35 : 20,
      poppedThisRun: this.poppedThisRun,
      droppedThisRun: this.droppedThisRun,
      hintAvailable: this.grid.size > 0,
      elapsedSec: this.elapsedSec,
    });
  }

  private pointerToArena(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / ARENA_WIDTH, rect.height / ARENA_HEIGHT);
    const offsetX = (rect.width - ARENA_WIDTH * scale) / 2;
    const offsetY = (rect.height - ARENA_HEIGHT * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    audioEngine.unlock();
    const pt = this.pointerToArena(e.clientX, e.clientY);

    // Tapping the next bubble cradle swaps current and next bubble!
    if (Math.hypot(pt.x - NEXT_BUBBLE_X, pt.y - NEXT_BUBBLE_Y) <= 28) {
      this.swapBubbles();
      return;
    }

    this.pointerDown = true;
    this.isAiming = true;
    this.activePointerId = e.pointerId;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.aimAngle = angleFromPointer(pt.x, pt.y);

    if (this.accessibility.tapToShoot) {
      this.shootCurrent();
      this.pointerDown = false;
      this.isAiming = false;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    const pt = this.pointerToArena(e.clientX, e.clientY);
    if (this.pointerDown || e.pointerType === 'mouse') {
      this.isAiming = true;
      const targetAngle = angleFromPointer(pt.x, pt.y);
      const sens = this.accessibility.aimSensitivity;
      if (sens !== 1 && this.pointerDown) {
        const diff = targetAngle - this.aimAngle;
        this.aimAngle = clampAimAngle(this.aimAngle + diff * Math.min(1.4, sens));
      } else {
        this.aimAngle = targetAngle;
      }
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.pointerDown || (this.activePointerId !== null && e.pointerId !== this.activePointerId)) {
      return;
    }
    this.pointerDown = false;
    this.activePointerId = null;
    if (this.phase === 'playing' && !this.accessibility.tapToShoot) {
      const pt = this.pointerToArena(e.clientX, e.clientY);
      if (pt.y < SHOOTER_Y + 42) {
        this.aimAngle = angleFromPointer(pt.x, pt.y);
        this.shootCurrent();
      }
    }
    this.isAiming = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keyState.add(e.code);
    if (this.phase === 'playing') {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.shootCurrent();
      } else if (e.code === 'KeyS' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') {
        e.preventDefault();
        this.swapBubbles();
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        this.requestHint();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        this.pause();
      }
    } else if (this.phase === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) {
      e.preventDefault();
      this.resume();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keyState.delete(e.code);
  };

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(360, Math.floor(rect.height));
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
  };

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
  }
}

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export { BUBBLE_COLORS };
