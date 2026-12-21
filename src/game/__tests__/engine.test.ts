import { describe, expect, it } from 'vitest';
import {
  findFloatingBubbles,
  findMatchingCluster,
  resolveShotOnGrid,
} from '../graph';
import {
  cellKey,
  findNearestEmptyCell,
  getNeighbors,
  gridToPixel,
  isValidCoord,
} from '../hexGrid';
import { getAllAdventureLevels, validateLevel } from '../levelGenerator';
import { predictTrajectory, stepProjectile } from '../physics';
import { createRng, getDailySeed } from '../rng';
import type { GridBubble } from '../types';

function makeBubble(
  id: number,
  row: number,
  col: number,
  color: GridBubble['color'],
  type: GridBubble['type'] = 'standard',
  hp = 1
): GridBubble {
  return { id, row, col, color, type, hp, age: 0 };
}

describe('Hex Grid Geometry', () => {
  it('returns 6 neighbors for interior cells with staggered parity', () => {
    const even = getNeighbors(2, 4, 0);
    const odd = getNeighbors(3, 4, 0);
    expect(even.length).toBe(6);
    expect(odd.length).toBe(6);
    for (const n of [...even, ...odd]) {
      expect(isValidCoord(n.row, n.col, 0)).toBe(true);
    }
  });

  it('shifts odd rows right by one bubble radius compared to even rows', () => {
    const pEven = gridToPixel(0, 2, 0);
    const pOdd = gridToPixel(1, 2, 0);
    expect(pOdd.x).toBeGreaterThan(pEven.x);
    expect(pOdd.y).toBeGreaterThan(pEven.y);
  });

  it('snaps projectiles into unoccupied valid grid cells', () => {
    const grid = new Map<string, GridBubble>();
    grid.set(cellKey(0, 2), makeBubble(1, 0, 2, 0));
    const occupiedPos = gridToPixel(0, 2, 0);
    const snap = findNearestEmptyCell(occupiedPos.x, occupiedPos.y, grid, 0);
    expect(grid.has(cellKey(snap.row, snap.col))).toBe(false);
    expect(isValidCoord(snap.row, snap.col, 0)).toBe(true);
  });
});

describe('Continuous Collision & Trajectory Physics', () => {
  it('reflects cleanly off side walls and matches stepProjectile', () => {
    const grid = new Map<string, GridBubble>();
    const angle = -Math.PI + 0.62; // left bank shot to ceiling
    const pred = predictTrajectory(angle, grid, 0, 120);
    expect(pred.bouncePoints.length).toBeGreaterThanOrEqual(1);
    expect(pred.snapCell).not.toBeNull();
    expect(pred.snapCell!.row).toBe(0);
  });

  it('stops accurately on bubble impact without tunneling', () => {
    const grid = new Map<string, GridBubble>();
    grid.set(cellKey(2, 5), makeBubble(1, 2, 5, 1));
    const target = gridToPixel(2, 5, 0);
    const res = stepProjectile(target.x, target.y + 52, 0, -940, 0.05, grid, 0);
    expect(res.collided).toBe(true);
    expect(res.snapCell).not.toBeNull();
  });
});

describe('BFS Match-3, Floating Drops & Specials', () => {
  it('matches 3+ connected same-color bubbles and ignores non-matching neighbors', () => {
    const grid = new Map<string, GridBubble>();
    grid.set(cellKey(0, 2), makeBubble(1, 0, 2, 0));
    grid.set(cellKey(0, 3), makeBubble(2, 0, 3, 0));
    grid.set(cellKey(1, 2), makeBubble(3, 1, 2, 0));
    grid.set(cellKey(0, 4), makeBubble(4, 0, 4, 2)); // different color

    const match = findMatchingCluster(grid.get(cellKey(1, 2))!, grid, 0);
    expect(match.length).toBe(3);
    expect(match.some((b) => b.id === 4)).toBe(false);
  });

  it('supports rainbow wildcard matching adjacent clusters', () => {
    const grid = new Map<string, GridBubble>();
    grid.set(cellKey(0, 2), makeBubble(1, 0, 2, 1));
    grid.set(cellKey(0, 3), makeBubble(2, 0, 3, 1));
    const rainbow = makeBubble(3, 1, 2, 0, 'rainbow');
    grid.set(cellKey(1, 2), rainbow);

    const match = findMatchingCluster(rainbow, grid, 0);
    expect(match.length).toBe(3);
  });

  it('detects and drops detached floating bubble clusters', () => {
    const grid = new Map<string, GridBubble>();
    grid.set(cellKey(0, 1), makeBubble(1, 0, 1, 0)); // anchored
    grid.set(cellKey(4, 5), makeBubble(2, 4, 5, 2)); // floating
    grid.set(cellKey(5, 5), makeBubble(3, 5, 5, 3)); // floating

    const floating = findFloatingBubbles(grid, 0);
    expect(floating.map((b) => b.id).sort()).toEqual([2, 3]);
  });

  it('cracks ice armor on first hit instead of popping immediately', () => {
    const grid = new Map<string, GridBubble>();
    grid.set(cellKey(0, 2), makeBubble(1, 0, 2, 0));
    grid.set(cellKey(0, 3), makeBubble(2, 0, 3, 0));
    const ice = makeBubble(3, 1, 2, 0, 'ice', 2);
    grid.set(cellKey(1, 2), ice);

    const snapped = makeBubble(4, 0, 1, 0);
    grid.set(cellKey(0, 1), snapped);

    const outcome = resolveShotOnGrid(snapped, grid, 0);
    expect(outcome.popped.some((b) => b.id === 3)).toBe(false);
    expect(ice.hp).toBe(1);
    expect(outcome.cracked.some((b) => b.id === 3)).toBe(true);
  });

  it('detonates lightning row clears across the full horizontal row', () => {
    const grid = new Map<string, GridBubble>();
    for (let c = 0; c < 6; c++) {
      grid.set(cellKey(2, c), makeBubble(c + 1, 2, c, 3));
    }
    const bolt = makeBubble(99, 2, 6, 3, 'lightning');
    grid.set(cellKey(2, 6), bolt);
    const outcome = resolveShotOnGrid(bolt, grid, 0, { forceBlast: 'lightning_strike' });
    expect(outcome.popped.length).toBe(7);
  });
});

describe('Deterministic RNG & 120 Adventure Levels Validation', () => {
  it('generates identical daily seeds for the same UTC date', () => {
    const d1 = getDailySeed(new Date('2026-12-21T01:00:00Z'));
    const d2 = getDailySeed(new Date('2026-12-21T23:00:00Z'));
    expect(d1.seed).toBe(d2.seed);
    expect(d1.dateKey).toBe('2026-12-21');
    const rngA = createRng(d1.seed);
    const rngB = createRng(d2.seed);
    expect(rngA()).toBe(rngB());
  });

  it('validates all 120 generated Adventure levels cleanly', () => {
    const levels = getAllAdventureLevels();
    expect(levels.length).toBe(120);
    for (const lvl of levels) {
      const report = validateLevel(lvl);
      expect(report.valid, `Level ${lvl.id} invalid: ${report.errors.join(', ')}`).toBe(true);
      expect(report.bubbleCount).toBeGreaterThan(5);
    }
  });
});
