import { BUBBLE_TYPE_CATALOG } from './constants';
import { cellKey, getBubblesWithinRadius, getNeighbors } from './hexGrid';
import type { BubbleColorId, GridBubble } from './types';

export interface ResolutionOutcome {
  popped: GridBubble[];
  dropped: GridBubble[];
  cracked: GridBubble[];
  triggeredSpecials: string[];
  coinsEarned: number;
  starsCollected: number;
  matchedCount: number;
}

function colorsMatch(a: GridBubble, b: GridBubble): boolean {
  if (a.type === 'stone' || a.type === 'metal' || b.type === 'stone' || b.type === 'metal') {
    return false;
  }
  if (a.type === 'rainbow' || b.type === 'rainbow') return true;
  if (a.color === b.color) return true;
  if (a.secondaryColor !== undefined && a.secondaryColor === b.color) return true;
  if (b.secondaryColor !== undefined && b.secondaryColor === a.color) return true;
  return false;
}

function matchesTargetColor(bubble: GridBubble, targetColor: BubbleColorId): boolean {
  if (bubble.type === 'stone' || bubble.type === 'metal') return false;
  if (bubble.type === 'rainbow') return true;
  if (bubble.color === targetColor) return true;
  return bubble.secondaryColor === targetColor;
}

/**
 * BFS connected component matching starting from the newly snapped bubble.
 * Handles rainbow wildcards cleanly by checking the best neighboring color group.
 */
export function findMatchingCluster(
  startBubble: GridBubble,
  grid: Map<string, GridBubble>,
  rowOffset: number
): GridBubble[] {
  if (startBubble.type === 'stone' || startBubble.type === 'metal') return [];

  // Rainbow bubble matches every neighboring color group that has >= 2 bubbles (+ itself >= 3)
  if (startBubble.type === 'rainbow') {
    const matched = new Map<string, GridBubble>();
    matched.set(cellKey(startBubble.row, startBubble.col), startBubble);
    const neighbors = getNeighbors(startBubble.row, startBubble.col, rowOffset);
    const candidateColors = new Set<BubbleColorId>();
    for (const n of neighbors) {
      const nb = grid.get(cellKey(n.row, n.col));
      if (nb && nb.type !== 'stone' && nb.type !== 'metal') {
        candidateColors.add(nb.color);
      }
    }

    for (const color of candidateColors) {
      const group = bfsColorGroup(startBubble, color, grid, rowOffset);
      if (group.length >= 3) {
        for (const b of group) matched.set(cellKey(b.row, b.col), b);
      }
    }
    return matched.size >= 3 ? Array.from(matched.values()) : [];
  }

  const primary = bfsColorGroup(startBubble, startBubble.color, grid, rowOffset);
  if (startBubble.secondaryColor !== undefined && startBubble.secondaryColor !== startBubble.color) {
    const secondary = bfsColorGroup(startBubble, startBubble.secondaryColor, grid, rowOffset);
    if (secondary.length > primary.length) return secondary;
  }
  return primary;
}

function bfsColorGroup(
  startBubble: GridBubble,
  targetColor: BubbleColorId,
  grid: Map<string, GridBubble>,
  rowOffset: number
): GridBubble[] {
  const visited = new Set<string>();
  const startKey = cellKey(startBubble.row, startBubble.col);
  const queue: GridBubble[] = [startBubble];
  visited.add(startKey);
  const cluster: GridBubble[] = [];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    cluster.push(cur);

    for (const n of getNeighbors(cur.row, cur.col, rowOffset)) {
      const nk = cellKey(n.row, n.col);
      if (visited.has(nk)) continue;
      const nb = grid.get(nk);
      if (!nb) continue;
      if (matchesTargetColor(nb, targetColor) && (colorsMatch(cur, nb) || nb.type === 'rainbow' || cur.type === 'rainbow')) {
        visited.add(nk);
        queue.push(nb);
      }
    }
  }

  return cluster;
}

/**
 * BFS from ceiling row (row === 0) to detect every anchored bubble.
 * Any bubble NOT reachable from row === 0 is floating and must detach & fall.
 */
export function findFloatingBubbles(
  grid: Map<string, GridBubble>,
  rowOffset: number
): GridBubble[] {
  const anchored = new Set<string>();
  const queue: GridBubble[] = [];

  for (const bubble of grid.values()) {
    if (bubble.row === 0) {
      const k = cellKey(bubble.row, bubble.col);
      anchored.add(k);
      queue.push(bubble);
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of getNeighbors(cur.row, cur.col, rowOffset)) {
      const nk = cellKey(n.row, n.col);
      if (anchored.has(nk)) continue;
      const nb = grid.get(nk);
      if (nb) {
        anchored.add(nk);
        queue.push(nb);
      }
    }
  }

  const floating: GridBubble[] = [];
  for (const [k, bubble] of grid.entries()) {
    if (!anchored.has(k)) floating.push(bubble);
  }
  return floating;
}

/**
 * Resolves a bubble impact: matches, special bubble chain reactions, armor cracking,
 * adjacent glass/mystery interactions, and detached cluster drops.
 */
export function resolveShotOnGrid(
  snapped: GridBubble,
  grid: Map<string, GridBubble>,
  rowOffset: number,
  options?: {
    forceBlast?: 'fireball' | 'area_bomb' | 'lightning_strike' | 'laser_beam';
    laserPathCells?: Array<{ row: number; col: number }>;
  }
): ResolutionOutcome {
  const toRemove = new Map<string, GridBubble>();
  const crackedMap = new Map<string, GridBubble>();
  const triggeredSpecials = new Set<string>();
  let matchedCount = 0;

  const markRemove = (b: GridBubble, ignoreArmor = false) => {
    const k = cellKey(b.row, b.col);
    if (toRemove.has(k)) return;
    if (!ignoreArmor && (b.type === 'ice' || b.type === 'locked' || b.type === 'chain' || b.type === 'shield') && b.hp > 1) {
      b.hp -= 1;
      b.pulse = 0.25;
      crackedMap.set(k, b);
      return;
    }
    toRemove.set(k, b);
  };

  const triggerQueue: GridBubble[] = [];
  const processedTriggers = new Set<string>();
  const enqueueTrigger = (b: GridBubble) => {
    const k = cellKey(b.row, b.col);
    if (processedTriggers.has(k)) return;
    if (
      b.type === 'bomb' ||
      b.type === 'fire' ||
      b.type === 'lightning' ||
      b.type === 'black_hole' ||
      b.type === 'crystal'
    ) {
      processedTriggers.add(k);
      triggerQueue.push(b);
    }
  };

  // Booster-driven forced impacts
  if (options?.forceBlast === 'fireball' || options?.forceBlast === 'area_bomb') {
    const radius = options.forceBlast === 'area_bomb' ? 2 : 2;
    const hit = getBubblesWithinRadius(snapped.row, snapped.col, radius, grid, rowOffset);
    triggeredSpecials.add(options.forceBlast);
    for (const b of hit) {
      markRemove(b, true);
      enqueueTrigger(b);
    }
    markRemove(snapped, true);
  } else if (options?.forceBlast === 'lightning_strike') {
    triggeredSpecials.add('lightning_strike');
    for (const b of grid.values()) {
      if (b.row === snapped.row) {
        markRemove(b, true);
        enqueueTrigger(b);
      }
    }
    markRemove(snapped, true);
  } else if (options?.forceBlast === 'laser_beam') {
    triggeredSpecials.add('laser_beam');
    if (options.laserPathCells) {
      for (const c of options.laserPathCells) {
        const b = grid.get(cellKey(c.row, c.col));
        if (b) {
          markRemove(b, true);
          enqueueTrigger(b);
        }
      }
    }
    for (const b of getBubblesWithinRadius(snapped.row, snapped.col, 1, grid, rowOffset)) {
      markRemove(b, true);
    }
    markRemove(snapped, true);
  } else {
    // Standard match-3+ BFS check
    const cluster = findMatchingCluster(snapped, grid, rowOffset);
    if (cluster.length >= 3) {
      matchedCount = cluster.length;
      for (const b of cluster) {
        markRemove(b, b.id === snapped.id);
        enqueueTrigger(b);
      }
    } else {
      // Even without a 3-match, hitting directly beside a bomb/fire/lightning triggers it if it's the snapped shooter type
      enqueueTrigger(snapped);
      // Cracking adjacent locked/ice/glass if adjacent to a triggered special
    }
  }

  // Also check adjacent fragile/special interactions when a match occurred
  if (matchedCount >= 3 || triggeredSpecials.size > 0) {
    const initialRemoved = Array.from(toRemove.values());
    for (const b of initialRemoved) {
      for (const n of getNeighbors(b.row, b.col, rowOffset)) {
        const nb = grid.get(cellKey(n.row, n.col));
        if (!nb || toRemove.has(cellKey(nb.row, nb.col))) continue;
        if (nb.type === 'glass') {
          markRemove(nb, true);
        } else if (nb.type === 'mystery') {
          nb.type = 'standard';
          crackedMap.set(cellKey(nb.row, nb.col), nb);
        } else if ((nb.type === 'ice' || nb.type === 'locked' || nb.type === 'chain' || nb.type === 'shield') && nb.hp > 1) {
          nb.hp -= 1;
          nb.pulse = 0.25;
          crackedMap.set(cellKey(nb.row, nb.col), nb);
        } else if (nb.type === 'bomb' || nb.type === 'fire' || nb.type === 'lightning' || nb.type === 'black_hole') {
          enqueueTrigger(nb);
        }
      }
    }
  }

  // Process special bubble chain reactions
  while (triggerQueue.length > 0) {
    const sp = triggerQueue.shift()!;
    triggeredSpecials.add(sp.type);
    markRemove(sp, true);

    if (sp.type === 'bomb' || sp.type === 'fire') {
      const blast = getBubblesWithinRadius(sp.row, sp.col, 2, grid, rowOffset);
      for (const b of blast) {
        markRemove(b, true);
        enqueueTrigger(b);
      }
    } else if (sp.type === 'lightning') {
      for (const b of grid.values()) {
        if (b.row === sp.row) {
          markRemove(b, true);
          enqueueTrigger(b);
        }
      }
    } else if (sp.type === 'black_hole') {
      const blast = getBubblesWithinRadius(sp.row, sp.col, 3, grid, rowOffset);
      for (const b of blast) {
        markRemove(b, true);
        enqueueTrigger(b);
      }
    } else if (sp.type === 'crystal') {
      const blast = getBubblesWithinRadius(sp.row, sp.col, 1, grid, rowOffset);
      for (const b of blast) {
        if (b.type === 'glass' || b.type === 'ice' || b.type === 'locked' || b.type === 'chain') {
          markRemove(b, true);
        }
      }
    }
  }

  // Commit removals from grid
  const popped = Array.from(toRemove.values());
  for (const b of popped) {
    grid.delete(cellKey(b.row, b.col));
  }

  // Find and remove disconnected floating clusters
  const dropped = popped.length > 0 ? findFloatingBubbles(grid, rowOffset) : [];
  for (const b of dropped) {
    grid.delete(cellKey(b.row, b.col));
  }

  let coinsEarned = 0;
  let starsCollected = 0;
  for (const b of [...popped, ...dropped]) {
    if (b.type === 'golden') coinsEarned += 25;
    if (b.type === 'treasure') coinsEarned += 40;
    if (b.type === 'star') starsCollected += 1;
  }

  return {
    popped,
    dropped,
    cracked: Array.from(crackedMap.values()),
    triggeredSpecials: Array.from(triggeredSpecials),
    coinsEarned,
    starsCollected,
    matchedCount,
  };
}

export function getBubbleScoreValue(type: GridBubble['type']): number {
  return BUBBLE_TYPE_CATALOG.find((m) => m.type === type)?.scoreBonus ?? 100;
}
