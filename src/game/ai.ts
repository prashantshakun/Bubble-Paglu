import { MAX_AIM_ANGLE, MIN_AIM_ANGLE } from './constants';
import { findFloatingBubbles, findMatchingCluster } from './graph';
import { cellKey, getPresentColors, getReachableColors } from './hexGrid';
import { predictTrajectory } from './physics';
import type { BubbleColorId, BubbleType, GridBubble } from './types';

export interface HintRecommendation {
  angle: number;
  expectedPop: number;
  expectedDrop: number;
  snapPixel: { x: number; y: number };
}

/**
 * Intelligent bubble color selector that prioritizes colors visible on the
 * lower exposed frontier so the player never receives strings of useless colors.
 */
export function selectSmartBubbleColor(
  grid: Map<string, GridBubble>,
  fallbackColors: BubbleColorId[],
  rowOffset: number,
  rng: () => number = Math.random
): BubbleColorId {
  const reachable = getReachableColors(grid, rowOffset);
  const present = getPresentColors(grid);
  const pool = reachable.length > 0 ? reachable : present.length > 0 ? present : fallbackColors;
  if (pool.length === 0) return 0;

  // Weight toward the top 2-3 most exposed frontier colors while keeping variety
  if (pool.length >= 2 && rng() < 0.58) {
    return pool[Math.floor(rng() * Math.min(2, pool.length))];
  }
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * Offline algorithmic hint generator: samples aiming angles using the exact
 * same trajectory physics to recommend the highest-value pop + drop shot.
 */
export function findBestShotHint(
  grid: Map<string, GridBubble>,
  rowOffset: number,
  color: BubbleColorId,
  type: BubbleType,
  dropYOffset = 0
): HintRecommendation | null {
  if (grid.size === 0) return null;

  let best: HintRecommendation | null = null;
  let bestScore = -1;

  const steps = 29;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const angle = MIN_AIM_ANGLE + t * (MAX_AIM_ANGLE - MIN_AIM_ANGLE);
    const prediction = predictTrajectory(angle, grid, rowOffset, 120, dropYOffset);
    if (!prediction.snapCell || !prediction.snapPixel) continue;

    // Simulate placement on a shallow clone
    const clone = new Map(grid);
    const ghostBubble: GridBubble = {
      id: -999,
      row: prediction.snapCell.row,
      col: prediction.snapCell.col,
      color,
      type,
      hp: 1,
      age: 0,
    };
    clone.set(cellKey(ghostBubble.row, ghostBubble.col), ghostBubble);

    const cluster = findMatchingCluster(ghostBubble, clone, rowOffset);
    if (cluster.length >= 3) {
      for (const b of cluster) {
        clone.delete(cellKey(b.row, b.col));
      }
      const dropped = findFloatingBubbles(clone, rowOffset);
      const value = cluster.length * 12 + dropped.length * 25;
      if (value > bestScore) {
        bestScore = value;
        best = {
          angle,
          expectedPop: cluster.length,
          expectedDrop: dropped.length,
          snapPixel: prediction.snapPixel,
        };
      }
    } else if (best === null && prediction.hitBubble?.color === color) {
      // Fallback: aim next to a matching bubble to prepare a future combo
      best = {
        angle,
        expectedPop: 0,
        expectedDrop: 0,
        snapPixel: prediction.snapPixel,
      };
    }
  }

  return best;
}

export function estimatePlayerSkill(stats: {
  totalShots: number;
  successfulShots: number;
  maxCombo: number;
  droppedBubbles: number;
}): { rating: string; accuracyPct: number } {
  const accuracyPct =
    stats.totalShots > 0 ? Math.round((stats.successfulShots / stats.totalShots) * 100) : 0;
  const score = accuracyPct + stats.maxCombo * 6 + Math.min(20, stats.droppedBubbles / 10);
  if (score >= 90) return { rating: 'Master', accuracyPct };
  if (score >= 70) return { rating: 'Sharp Shooter', accuracyPct };
  if (score >= 50) return { rating: 'Rising Star', accuracyPct };
  return { rating: 'Explorer', accuracyPct };
}
