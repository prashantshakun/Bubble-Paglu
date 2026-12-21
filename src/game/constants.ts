import type { BoosterType, BubbleColorId, BubbleType } from './types';

/** Logical arena dimensions (CSS pixels mapped cleanly onto any viewport with DPR) */
export const ARENA_WIDTH = 440;
export const ARENA_HEIGHT = 700;

/** Side wall padding inside the logical arena */
export const WALL_LEFT = 14;
export const WALL_RIGHT = ARENA_WIDTH - 14;
export const CEILING_Y = 26;

/** Exact hexagonal bubble geometry */
export const BUBBLE_RADIUS = 19;
export const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2; // 38
export const COLS_EVEN = 10; // 10 * 38 = 380 (+19 stagger => 399 inside 412 inner width)
export const COLS_ODD = 10; // staggered half-radius right, shifted symmetrically
export const HEX_GRID_WIDTH = COLS_EVEN * BUBBLE_DIAMETER + BUBBLE_RADIUS; // 399
export const GRID_ORIGIN_X = (ARENA_WIDTH - HEX_GRID_WIDTH) / 2 + BUBBLE_RADIUS; // center col 0 even row
export const ROW_HEIGHT = Math.round(BUBBLE_RADIUS * Math.sqrt(3) * 100) / 100; // ~32.91

/** Maximum rows that fit before hitting the danger line */
export const MAX_GRID_ROWS = 15;
export const DANGER_LINE_Y = CEILING_Y + 13 * ROW_HEIGHT + BUBBLE_RADIUS;

/** Shooter turret position */
export const SHOOTER_X = ARENA_WIDTH / 2;
export const SHOOTER_Y = ARENA_HEIGHT - 84;
export const NEXT_BUBBLE_X = SHOOTER_X - 72;
export const NEXT_BUBBLE_Y = SHOOTER_Y + 14;

/** Projectile physics */
export const PROJECTILE_SPEED = 940; // px / sec
export const PHYSICS_SUBSTEPS = 6; // prevents any tunneling even on slow frames
export const MIN_AIM_ANGLE = -Math.PI + 0.16; // slightly above horizontal left
export const MAX_AIM_ANGLE = -0.16; // slightly above horizontal right
export const DEFAULT_AIM_DOTS = 24;
export const EXTENDED_AIM_DOTS = 52;
export const AIM_DOT_SPACING = 16;

export const BUBBLE_COLORS: Record<
  BubbleColorId,
  { name: string; hex: string; light: string; dark: string; symbol: string }
> = {
  0: { name: 'Ruby', hex: '#f43f5e', light: '#fda4af', dark: '#881337', symbol: 'heart' },
  1: { name: 'Sapphire', hex: '#2f8cff', light: '#a5e4ff', dark: '#172554', symbol: 'diamond' },
  2: { name: 'Emerald', hex: '#10b981', light: '#a7f3d0', dark: '#064e3b', symbol: 'triangle' },
  3: { name: 'Amber', hex: '#f59e0b', light: '#fef08a', dark: '#78350f', symbol: 'circle' },
  4: { name: 'Amethyst', hex: '#a855f7', light: '#e9d5ff', dark: '#4c1d95', symbol: 'star' },
  5: { name: 'Cyan', hex: '#06b6d4', light: '#a5f3fc', dark: '#164e63', symbol: 'hex' },
};

export interface BubbleTypeMeta {
  type: BubbleType;
  label: string;
  rule: string;
  scoreBonus: number;
  destructibleByMatch: boolean;
}

export const BUBBLE_TYPE_CATALOG: BubbleTypeMeta[] = [
  { type: 'standard', label: 'Standard', rule: 'Matches 3 or more of the same color.', scoreBonus: 100, destructibleByMatch: true },
  { type: 'rainbow', label: 'Rainbow', rule: 'Wildcard that matches every adjacent color cluster.', scoreBonus: 220, destructibleByMatch: true },
  { type: 'fire', label: 'Fire', rule: 'Scorches a 2-cell flame burst when popped or hit.', scoreBonus: 260, destructibleByMatch: true },
  { type: 'ice', label: 'Ice', rule: 'Takes two hits: first hit cracks ice, second pops.', scoreBonus: 180, destructibleByMatch: true },
  { type: 'bomb', label: 'Bomb', rule: 'Detonates a large blast clearing nearby bubbles.', scoreBonus: 300, destructibleByMatch: true },
  { type: 'stone', label: 'Stone', rule: 'Heavy rock blocker; only clears by dropping or blasts.', scoreBonus: 240, destructibleByMatch: false },
  { type: 'metal', label: 'Metal', rule: 'Armored sphere; immune to standard pops, clear via drop or laser.', scoreBonus: 320, destructibleByMatch: false },
  { type: 'glass', label: 'Glass', rule: 'Fragile shell; shatters whenever an adjacent match pops.', scoreBonus: 160, destructibleByMatch: true },
  { type: 'lightning', label: 'Lightning', rule: 'Zaps and clears its entire horizontal row on trigger.', scoreBonus: 320, destructibleByMatch: true },
  { type: 'mystery', label: 'Mystery', rule: 'Reveals a random color or bonus spark when adjacent pops.', scoreBonus: 240, destructibleByMatch: true },
  { type: 'locked', label: 'Locked', rule: 'Padlocked bubble; first adjacent match breaks the lock.', scoreBonus: 190, destructibleByMatch: true },
  { type: 'chain', label: 'Chain', rule: 'Wrapped in chains; requires two adjacent matches to free.', scoreBonus: 210, destructibleByMatch: true },
  { type: 'poison', label: 'Poison', rule: 'Spreads gloom if ignored; clear fast for bonus points.', scoreBonus: 250, destructibleByMatch: true },
  { type: 'ghost', label: 'Ghost', rule: 'Semi-transparent bubble that phases slightly when pulsing.', scoreBonus: 210, destructibleByMatch: true },
  { type: 'magnetic', label: 'Magnetic', rule: 'Draws nearby floating score bonus particles on pop.', scoreBonus: 230, destructibleByMatch: true },
  { type: 'color_changing', label: 'Chameleon', rule: 'Shifts hue after every few shots until matched.', scoreBonus: 230, destructibleByMatch: true },
  { type: 'portal', label: 'Portal', rule: 'Links matching clusters for extra cascade bonus.', scoreBonus: 280, destructibleByMatch: true },
  { type: 'shield', label: 'Shield', rule: 'Energy shield absorbs one hit before cracking open.', scoreBonus: 220, destructibleByMatch: true },
  { type: 'golden', label: 'Golden', rule: 'Awards +25 bonus coins and triple points when popped.', scoreBonus: 450, destructibleByMatch: true },
  { type: 'star', label: 'Star', rule: 'Objective bubble; collect or drop to complete levels.', scoreBonus: 380, destructibleByMatch: true },
  { type: 'crystal', label: 'Crystal', rule: 'High-value prism that bursts adjacent glass and ice.', scoreBonus: 320, destructibleByMatch: true },
  { type: 'multicolor', label: 'Multicolor', rule: 'Matches any of its paired colors when connected.', scoreBonus: 220, destructibleByMatch: true },
  { type: 'treasure', label: 'Treasure', rule: 'Grants bonus coins (+40) and sparks when dropped.', scoreBonus: 500, destructibleByMatch: true },
  { type: 'black_hole', label: 'Black Hole', rule: 'Absorbs all bubbles within a wide gravitational ring.', scoreBonus: 400, destructibleByMatch: true },
  { type: 'expanding', label: 'Expanding', rule: 'Grows slightly menacingly; pop before it pushes down.', scoreBonus: 240, destructibleByMatch: true },
];

export interface BoosterMeta {
  type: BoosterType;
  label: string;
  shortLabel: string;
  description: string;
  costCoins: number;
  kind: 'projectile' | 'instant';
  accent: string;
}

export const BOOSTER_CATALOG: BoosterMeta[] = [
  { type: 'fireball', label: 'Fireball', shortLabel: 'Fire', description: 'Explodes on impact in a wide scorching blast.', costCoins: 120, kind: 'projectile', accent: '#f97316' },
  { type: 'area_bomb', label: 'Area Bomb', shortLabel: 'Bomb', description: 'Detonates a 2-ring hex cluster at the impact point.', costCoins: 140, kind: 'projectile', accent: '#ef4444' },
  { type: 'rainbow_shooter', label: 'Rainbow Shot', shortLabel: 'Prism', description: 'Wildcard bubble that matches every touching color.', costCoins: 110, kind: 'projectile', accent: '#a855f7' },
  { type: 'lightning_strike', label: 'Lightning Bolt', shortLabel: 'Zap', description: 'Clears the full row where the shot lands.', costCoins: 150, kind: 'projectile', accent: '#eab308' },
  { type: 'laser_beam', label: 'Laser Beam', shortLabel: 'Laser', description: 'Slices straight through bubbles to the ceiling.', costCoins: 180, kind: 'projectile', accent: '#06b6d4' },
  { type: 'color_eliminator', label: 'Color Burst', shortLabel: 'Clear', description: 'Pops every bubble matching your loaded color.', costCoins: 200, kind: 'instant', accent: '#ec4899' },
  { type: 'extra_bubbles', label: '+5 Shots', shortLabel: '+5', description: 'Adds 5 extra shots to the current level.', costCoins: 95, kind: 'instant', accent: '#22c55e' },
  { type: 'extended_aim', label: 'Long Sight', shortLabel: 'Sight', description: 'Doubles aiming guideline reflection length.', costCoins: 75, kind: 'instant', accent: '#38bdf8' },
  { type: 'undo_shot', label: 'Undo Shot', shortLabel: 'Undo', description: 'Rewinds the board to before your last shot.', costCoins: 65, kind: 'instant', accent: '#94a3b8' },
  { type: 'bubble_shuffle', label: 'Shuffle Colors', shortLabel: 'Mix', description: 'Remixes remaining bubble colors into fresh clusters.', costCoins: 130, kind: 'instant', accent: '#14b8a6' },
  { type: 'freeze_timer', label: 'Freeze Clock', shortLabel: 'Freeze', description: 'Pauses countdown timers for 12 seconds.', costCoins: 90, kind: 'instant', accent: '#67e8f9' },
  { type: 'row_destroyer', label: 'Row Sweeper', shortLabel: 'Sweep', description: 'Eliminates the lowest row of bubbles instantly.', costCoins: 170, kind: 'instant', accent: '#f43f5e' },
  { type: 'double_score', label: 'Double Score', shortLabel: '2x', description: 'Doubles all points for the next 5 shots.', costCoins: 100, kind: 'instant', accent: '#fbbf24' },
  { type: 'precision_shooter', label: 'Precision Aim', shortLabel: 'Aim', description: 'Extends trajectory preview with crisp bounce rings.', costCoins: 80, kind: 'instant', accent: '#818cf8' },
];
