import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BUBBLE_COLORS,
  BUBBLE_RADIUS,
  CEILING_Y,
  DANGER_LINE_Y,
  NEXT_BUBBLE_X,
  NEXT_BUBBLE_Y,
  SHOOTER_X,
  SHOOTER_Y,
  WALL_LEFT,
  WALL_RIGHT,
} from './constants';
import { gridToPixel } from './hexGrid';
import type { TrajectoryPrediction } from './physics';
import type {
  AccessibilitySettings,
  BubbleColorId,
  BubbleSpec,
  BubbleType,
  BubbleVisualStyle,
  GridBubble,
  ShooterStyle,
  ThemeDefinition,
} from './types';

export interface ActiveProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColorId;
  type: BubbleType;
  trail: Array<{ x: number; y: number; alpha: number }>;
}

export interface FallingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  color: BubbleColorId;
  type: BubbleType;
  alpha: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'ring' | 'shard';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LaserEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface AmbientOrb {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
  hue: string;
}

export interface RenderState {
  grid: Map<string, GridBubble>;
  rowOffset: number;
  dropYOffset: number;
  currentBubble: BubbleSpec;
  nextBubble: BubbleSpec;
  aimAngle: number;
  isAiming: boolean;
  trajectory: TrajectoryPrediction | null;
  projectile: ActiveProjectile | null;
  falling: FallingBubble[];
  particles: Particle[];
  texts: FloatingText[];
  lasers: LaserEffect[];
  hintTarget: { x: number; y: number; angle: number } | null;
  theme: ThemeDefinition;
  bubbleStyle: BubbleVisualStyle;
  shooterStyle: ShooterStyle;
  accessibility: AccessibilitySettings;
  time: number;
  shakeX: number;
  shakeY: number;
  dangerProximity: number;
  isBoss: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossHitFlash: number;
  timerFrozen: boolean;
}

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

export class BubbleRenderer {
  private spriteCache = new Map<string, HTMLCanvasElement>();
  private cachedSignature = '';
  private ambient: AmbientOrb[] = [];
  private bossImage: HTMLImageElement | null = null;
  private heroBgImage: HTMLImageElement | null = null;

  constructor() {
    this.initAmbient();
    if (typeof Image !== 'undefined') {
      const bossImg = new Image();
      bossImg.src = '/src/assets/images/bubble_boss_octo_1797891757238.jpg';
      bossImg.onload = () => {
        this.bossImage = bossImg;
      };
      const bgImg = new Image();
      bgImg.src = '/src/assets/images/bubble_paglu_hero_bg_1797891753695.jpg';
      bgImg.onload = () => {
        this.heroBgImage = bgImg;
      };
    }
  }

  private initAmbient(): void {
    this.ambient = [];
    for (let i = 0; i < 24; i++) {
      this.ambient.push({
        x: Math.random() * ARENA_WIDTH,
        y: Math.random() * ARENA_HEIGHT,
        r: 2 + Math.random() * 8,
        vy: -14 - Math.random() * 20,
        vx: (Math.random() - 0.5) * 14,
        alpha: 0.08 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        hue: i % 3 === 0 ? '#fde68a' : i % 3 === 1 ? '#7dd3fc' : '#f472b6',
      });
    }
  }

  private ensureCache(
    theme: ThemeDefinition,
    style: BubbleVisualStyle,
    colorblind: boolean
  ): void {
    const sig = `${theme.id}|${style}|${colorblind}`;
    if (this.cachedSignature !== sig) {
      this.spriteCache.clear();
      this.cachedSignature = sig;
    }
  }

  private getBubbleSprite(
    color: BubbleColorId,
    style: BubbleVisualStyle,
    theme: ThemeDefinition,
    colorblind: boolean
  ): HTMLCanvasElement {
    const key = `${color}`;
    const existing = this.spriteCache.get(key);
    if (existing) return existing;

    const size = Math.ceil(BUBBLE_RADIUS * 2.5);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cx = size / 2;
    const cy = size / 2;
    const r = BUBBLE_RADIUS - 0.8;

    const baseHex = theme.bubblePalette[color] ?? BUBBLE_COLORS[color].hex;
    const light = adjustHex(baseHex, 85);
    const mid = baseHex;
    const dark = adjustHex(baseHex, -95);

    ctx.save();
    // Subtle outer rim drop shadow
    ctx.beginPath();
    ctx.arc(cx, cy + 1.5, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();

    // Base body gradient by visual style
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (style === 'matte') {
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, adjustHex(baseHex, 42));
      g.addColorStop(0.85, baseHex);
      g.addColorStop(1, adjustHex(baseHex, -52));
      ctx.fillStyle = g;
    } else if (style === 'minimal') {
      ctx.fillStyle = baseHex;
    } else if (style === 'neon') {
      const g = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      g.addColorStop(0, '#0f172a');
      g.addColorStop(0.65, baseHex);
      g.addColorStop(1, light);
      ctx.fillStyle = g;
    } else {
      // jewel & glossy
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.36, r * 0.08, cx, cy, r * 1.05);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.24, light);
      g.addColorStop(0.62, mid);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
    }
    ctx.fill();

    // Inner bevel outline
    ctx.lineWidth = style === 'neon' ? 2.2 : 1.4;
    ctx.strokeStyle =
      style === 'neon' ? light : 'rgba(255, 255, 255, 0.24)';
    ctx.stroke();

    if (style === 'jewel' || style === 'glossy') {
      // Top glossy specular crescent
      ctx.save();
      ctx.translate(cx - r * 0.32, cy - r * 0.4);
      ctx.rotate(-0.48);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.36, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.fill();
      ctx.restore();

      // Secondary bottom inner caustic reflection
      ctx.beginPath();
      ctx.arc(cx + r * 0.15, cy + r * 0.25, r * 0.56, 0.25, 1.35);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.stroke();

      if (style === 'jewel') {
        // Subtle diamond facet line inside bubble
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.42);
        ctx.lineTo(cx + r * 0.42, cy);
        ctx.lineTo(cx, cy + r * 0.42);
        ctx.lineTo(cx - r * 0.42, cy);
        ctx.closePath();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Colorblind-friendly distinct geometric icon
    if (colorblind) {
      this.drawColorblindSymbol(ctx, cx, cy, r * 0.44, color);
    }

    ctx.restore();
    this.spriteCache.set(key, canvas);
    return canvas;
  }

  private drawColorblindSymbol(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    s: number,
    color: BubbleColorId
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();

    switch (color) {
      case 0: // Heart / triangle down
        ctx.moveTo(cx, cy + s);
        ctx.lineTo(cx - s, cy - s * 0.55);
        ctx.lineTo(cx + s, cy - s * 0.55);
        ctx.closePath();
        break;
      case 1: // Diamond
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx, cy + s);
        ctx.lineTo(cx - s, cy);
        ctx.closePath();
        break;
      case 2: // Triangle up
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s, cy + s * 0.8);
        ctx.lineTo(cx - s, cy + s * 0.8);
        ctx.closePath();
        break;
      case 3: // Circle ring
        ctx.arc(cx, cy, s * 0.75, 0, Math.PI * 2);
        break;
      case 4: { // 4-point Star
        const outer = s * 1.05;
        const inner = s * 0.4;
        for (let i = 0; i < 8; i++) {
          const rad = i % 2 === 0 ? outer : inner;
          const a = (i * Math.PI) / 4 - Math.PI / 2;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        break;
      }
      case 5: { // Square / hex
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const px = cx + Math.cos(a) * s * 0.9;
          const py = cy + Math.sin(a) * s * 0.9;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        break;
      }
    }

    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number, state: RenderState): void {
    const scaleX = width / ARENA_WIDTH;
    const scaleY = height / ARENA_HEIGHT;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (width - ARENA_WIDTH * scale) / 2;
    const offsetY = (height - ARENA_HEIGHT * scale) / 2;

    this.ensureCache(
      state.theme,
      state.bubbleStyle,
      state.accessibility.colorblindSymbols
    );

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // Outer ambient backdrop fill
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, state.theme.bgTop);
    bgGrad.addColorStop(0.5, state.theme.bgMid);
    bgGrad.addColorStop(1, state.theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    if (state.theme.useHeroArt && this.heroBgImage) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      const imgRatio = this.heroBgImage.width / this.heroBgImage.height;
      const viewRatio = width / height;
      let dw = width;
      let dh = height;
      let dx = 0;
      let dy = 0;
      if (viewRatio > imgRatio) {
        dh = width / imgRatio;
        dy = (height - dh) / 2;
      } else {
        dw = height * imgRatio;
        dx = (width - dw) / 2;
      }
      ctx.drawImage(this.heroBgImage, dx, dy, dw, dh);
      ctx.restore();
    }

    ctx.translate(offsetX + state.shakeX * scale, offsetY + state.shakeY * scale);
    ctx.scale(scale, scale);

    // Arena glass chamber
    ctx.save();
    this.roundRect(ctx, WALL_LEFT - 4, CEILING_Y - 12, WALL_RIGHT - WALL_LEFT + 8, ARENA_HEIGHT - CEILING_Y + 6, 22);
    ctx.fillStyle = state.theme.arenaBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = state.theme.arenaBorder;
    ctx.stroke();

    // Clip to arena for ambient particles and ceiling frost
    ctx.clip();
    if (state.accessibility.graphicsQuality !== 'low') {
      this.drawAmbient(ctx, state);
    }

    if (state.timerFrozen) {
      ctx.fillStyle = 'rgba(103, 232, 249, 0.08)';
      ctx.fillRect(WALL_LEFT, CEILING_Y, WALL_RIGHT - WALL_LEFT, ARENA_HEIGHT - CEILING_Y);
    }

    // Subtle ceiling anchor bar
    const ceilGrad = ctx.createLinearGradient(0, CEILING_Y - 8, 0, CEILING_Y + 12);
    ceilGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
    ceilGrad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(WALL_LEFT, CEILING_Y - 8, WALL_RIGHT - WALL_LEFT, 16);

    // Subtle side wall specular guides
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(WALL_LEFT, CEILING_Y, 2, SHOOTER_Y - CEILING_Y);
    ctx.fillRect(WALL_RIGHT - 2, CEILING_Y, 2, SHOOTER_Y - CEILING_Y);

    // Boss illustration subtly perched at top when in Boss Battle mode
    if (state.isBoss && this.bossImage) {
      ctx.save();
      ctx.globalAlpha = 0.24 + (state.bossHitFlash > 0 ? 0.3 : 0);
      const bSize = 112;
      ctx.drawImage(this.bossImage, ARENA_WIDTH / 2 - bSize / 2, CEILING_Y + 4, bSize, bSize);
      ctx.restore();
    }

    // Danger line warning
    ctx.save();
    const dangerAlpha = 0.2 + state.dangerProximity * 0.55 + (state.dangerProximity > 0.72 ? Math.sin(state.time * 8) * 0.16 : 0);
    ctx.strokeStyle = state.theme.dangerLine;
    ctx.globalAlpha = Math.max(0.18, Math.min(0.95, dangerAlpha));
    ctx.lineWidth = state.dangerProximity > 0.7 ? 2.2 : 1.3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(WALL_LEFT + 6, DANGER_LINE_Y);
    ctx.lineTo(WALL_RIGHT - 6, DANGER_LINE_Y);
    ctx.stroke();
    ctx.restore();

    // Dotted trajectory prediction
    if (state.trajectory && (state.isAiming || state.hintTarget)) {
      this.drawTrajectory(ctx, state);
    }

    // Hint glowing target marker
    if (state.hintTarget) {
      ctx.save();
      const pulse = 0.7 + Math.sin(state.time * 7) * 0.25;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(state.hintTarget.x, state.hintTarget.y, BUBBLE_RADIUS + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Grid bubbles
    for (const bubble of state.grid.values()) {
      const pos = gridToPixel(bubble.row, bubble.col, state.rowOffset, state.dropYOffset);
      const scalePulse = bubble.pulse && bubble.pulse > 0 ? 1 + Math.sin(bubble.pulse * 22) * 0.12 : 1;
      this.drawBubble(ctx, pos.x, pos.y, bubble.color, bubble.type, bubble.hp, state, scalePulse);
    }

    // Laser beam flash effects
    for (const laser of state.lasers) {
      const t = Math.max(0, laser.life / laser.maxLife);
      ctx.save();
      ctx.strokeStyle = laser.color;
      ctx.globalAlpha = t * 0.9;
      ctx.lineWidth = 10 * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(laser.x1, laser.y1);
      ctx.lineTo(laser.x2, laser.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4 * t;
      ctx.stroke();
      ctx.restore();
    }

    // Falling detached bubbles
    for (const fb of state.falling) {
      ctx.save();
      ctx.globalAlpha = fb.alpha;
      ctx.translate(fb.x, fb.y);
      ctx.rotate(fb.rot);
      this.drawBubble(ctx, 0, 0, fb.color, fb.type, 1, state, 1);
      ctx.restore();
    }

    // Active flying projectile + motion trail
    if (state.projectile) {
      const proj = state.projectile;
      for (const tr of proj.trail) {
        ctx.save();
        ctx.globalAlpha = tr.alpha * 0.42;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, BUBBLE_RADIUS * 0.56 * tr.alpha, 0, Math.PI * 2);
        ctx.fillStyle = state.theme.bubblePalette[proj.color] ?? '#ffffff';
        ctx.fill();
        ctx.restore();
      }
      this.drawBubble(ctx, proj.x, proj.y, proj.color, proj.type, 1, state, 1.03);
    }

    // Shooter deck subtle base glow
    const deckGrad = ctx.createRadialGradient(SHOOTER_X, SHOOTER_Y + 12, 8, SHOOTER_X, SHOOTER_Y + 12, 86);
    deckGrad.addColorStop(0, state.theme.accentSoft);
    deckGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.arc(SHOOTER_X, SHOOTER_Y + 12, 86, 0, Math.PI * 2);
    ctx.fill();

    // Next bubble preview & swap cradle
    this.drawNextBubbleCradle(ctx, state);

    // Shooter turret + current loaded bubble
    this.drawShooterTurret(ctx, state);

    // Particles
    for (const p of state.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.alpha * t;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * t;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.8 - t), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating score popups
    for (const ft of state.texts) {
      const t = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.font = `700 ${Math.round(18 * ft.scale)}px Fredoka, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8, 12, 24, 0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore(); // end clip
    ctx.restore(); // end transform
  }

  private drawAmbient(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const kind = state.theme.ambientKind;
    for (const orb of this.ambient) {
      const y = ((orb.y + state.time * orb.vy) % (ARENA_HEIGHT + 40) + ARENA_HEIGHT + 40) % (ARENA_HEIGHT + 40) - 20;
      const x = ((orb.x + Math.sin(state.time * 0.7 + orb.phase) * 16) % ARENA_WIDTH + ARENA_WIDTH) % ARENA_WIDTH;
      ctx.save();
      ctx.globalAlpha = orb.alpha * (0.7 + 0.3 * Math.sin(state.time * 1.6 + orb.phase));
      if (kind === 'diyas' || kind === 'lanterns') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(x, y, orb.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'snow') {
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(x, y, orb.r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'stars' || kind === 'sparks') {
        ctx.fillStyle = orb.hue;
        ctx.beginPath();
        ctx.arc(x, y, orb.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, orb.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawTrajectory(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const traj = state.trajectory!;
    const color =
      state.currentBubble.type === 'rainbow'
        ? '#f472b6'
        : state.currentBubble.type === 'fire'
          ? '#fb923c'
          : state.theme.bubblePalette[state.currentBubble.color] ?? '#ffffff';

    ctx.save();
    for (let i = 0; i < traj.points.length; i++) {
      const p = traj.points[i];
      const fade = 1 - (i / Math.max(1, traj.points.length)) * 0.45;
      ctx.globalAlpha = fade * 0.88;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, i % 3 === 0 ? 3.8 : 2.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    for (const bp of traj.bouncePoints) {
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (traj.snapPixel) {
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(traj.snapPixel.x, traj.snapPixel.y, BUBBLE_RADIUS - 1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawNextBubbleCradle(ctx: CanvasRenderingContext2D, state: RenderState): void {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(NEXT_BUBBLE_X, NEXT_BUBBLE_Y, BUBBLE_RADIUS + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Small curved swap indicator line between next and current
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(NEXT_BUBBLE_X + BUBBLE_RADIUS + 8, NEXT_BUBBLE_Y - 2);
    ctx.quadraticCurveTo(SHOOTER_X - 36, NEXT_BUBBLE_Y - 12, SHOOTER_X - BUBBLE_RADIUS - 12, SHOOTER_Y + 4);
    ctx.stroke();
    ctx.setLineDash([]);

    this.drawBubble(
      ctx,
      NEXT_BUBBLE_X,
      NEXT_BUBBLE_Y,
      state.nextBubble.color,
      state.nextBubble.type,
      1,
      state,
      0.82
    );
    ctx.restore();
  }

  private drawShooterTurret(ctx: CanvasRenderingContext2D, state: RenderState): void {
    ctx.save();
    ctx.translate(SHOOTER_X, SHOOTER_Y);

    // Base pedestal ring
    ctx.beginPath();
    ctx.arc(0, 0, BUBBLE_RADIUS + 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle =
      state.shooterStyle === 'royal'
        ? 'rgba(251, 191, 36, 0.65)'
        : state.shooterStyle === 'cyber'
          ? 'rgba(34, 211, 238, 0.65)'
          : state.shooterStyle === 'crystal'
            ? 'rgba(192, 132, 252, 0.65)'
            : 'rgba(148, 163, 184, 0.5)';
    ctx.stroke();

    // Rotating pointer barrel
    ctx.save();
    ctx.rotate(state.aimAngle + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-10, -BUBBLE_RADIUS - 2);
    ctx.lineTo(0, -BUBBLE_RADIUS - 24);
    ctx.lineTo(10, -BUBBLE_RADIUS - 2);
    ctx.closePath();
    ctx.fillStyle = state.theme.accent;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.stroke();
    ctx.restore();

    // Loaded active bubble
    this.drawBubble(
      ctx,
      0,
      0,
      state.currentBubble.color,
      state.currentBubble.type,
      1,
      state,
      1.02
    );

    ctx.restore();
  }

  private drawBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: BubbleColorId,
    type: BubbleType,
    hp: number,
    state: RenderState,
    scale = 1
  ): void {
    ctx.save();
    ctx.translate(x, y);
    if (scale !== 1) ctx.scale(scale, scale);

    if (type === 'rainbow') {
      const g = ctx.createConicGradient(state.time * 1.8, 0, 0);
      g.addColorStop(0, '#f43f5e');
      g.addColorStop(0.2, '#f59e0b');
      g.addColorStop(0.4, '#10b981');
      g.addColorStop(0.6, '#06b6d4');
      g.addColorStop(0.8, '#3b82f6');
      g.addColorStop(1, '#f43f5e');
      ctx.beginPath();
      ctx.arc(0, 0, BUBBLE_RADIUS - 0.8, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      this.drawHighlight(ctx);
      ctx.restore();
      return;
    }

    if (type === 'stone' || type === 'metal') {
      const r = BUBBLE_RADIUS - 0.8;
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
      if (type === 'metal') {
        g.addColorStop(0, '#e2e8f0');
        g.addColorStop(0.55, '#64748b');
        g.addColorStop(1, '#1e293b');
      } else {
        g.addColorStop(0, '#94a3b8');
        g.addColorStop(0.65, '#475569');
        g.addColorStop(1, '#1e293b');
      }
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = type === 'metal' ? '#cbd5e1' : '#334155';
      ctx.stroke();
      if (type === 'metal') {
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    if (type === 'bomb') {
      const r = BUBBLE_RADIUS - 0.8;
      const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, r);
      g.addColorStop(0, '#64748b');
      g.addColorStop(0.5, '#1e293b');
      g.addColorStop(1, '#090d16');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ef4444';
      ctx.stroke();
      // Pulsing core spark
      const pulse = 5 + Math.sin(state.time * 10) * 1.4;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, 0, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, pulse * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (type === 'black_hole') {
      const r = BUBBLE_RADIUS - 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#030712';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#a855f7';
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Standard colored sprite base
    const sprite = this.getBubbleSprite(
      color,
      state.bubbleStyle,
      state.theme,
      state.accessibility.colorblindSymbols
    );
    ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);

    // Special type overlays
    switch (type) {
      case 'fire':
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, BUBBLE_RADIUS - 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(6, 3);
        ctx.lineTo(0, 7);
        ctx.lineTo(-6, 3);
        ctx.closePath();
        ctx.fill();
        break;
      case 'lightning':
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, BUBBLE_RADIUS - 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.lineTo(-5, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 9);
        ctx.lineTo(5, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
        break;
      case 'golden':
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, BUBBLE_RADIUS - 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'treasure':
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, BUBBLE_RADIUS - 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-6, -4, 12, 8);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-6, -1, 12, 2);
        break;
      case 'star':
        this.drawStar(ctx, 0, 0, 5, 9, 4.2, '#fef08a', '#b45309');
        break;
      case 'ice':
        ctx.fillStyle = hp > 1 ? 'rgba(186, 230, 253, 0.44)' : 'rgba(186, 230, 253, 0.2)';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = hp > 1 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, BUBBLE_RADIUS - 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      case 'locked':
      case 'chain':
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-BUBBLE_RADIUS + 4, -BUBBLE_RADIUS + 6);
        ctx.lineTo(BUBBLE_RADIUS - 4, BUBBLE_RADIUS - 6);
        if (hp > 1) {
          ctx.moveTo(BUBBLE_RADIUS - 4, -BUBBLE_RADIUS + 6);
          ctx.lineTo(-BUBBLE_RADIUS + 4, BUBBLE_RADIUS - 6);
        }
        ctx.stroke();
        break;
      case 'shield':
        ctx.strokeStyle = hp > 1 ? '#67e8f9' : 'rgba(103, 232, 249, 0.5)';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, BUBBLE_RADIUS - 1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      case 'glass':
        ctx.strokeStyle = 'rgba(255,255,255,0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, BUBBLE_RADIUS - 2, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'mystery':
        ctx.font = '700 18px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('?', 0, 1);
        break;
      case 'crystal':
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.stroke();
        break;
      default:
        break;
    }

    ctx.restore();
  }

  private drawHighlight(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(-BUBBLE_RADIUS * 0.3, -BUBBLE_RADIUS * 0.36);
    ctx.rotate(-0.48);
    ctx.beginPath();
    ctx.ellipse(0, 0, BUBBLE_RADIUS * 0.34, BUBBLE_RADIUS * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fill();
    ctx.restore();
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerR: number,
    innerR: number,
    fill: string,
    stroke: string
  ): void {
    ctx.save();
    ctx.beginPath();
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
