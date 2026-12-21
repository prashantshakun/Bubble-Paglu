import {
  BUBBLE_DIAMETER,
  BUBBLE_RADIUS,
  CEILING_Y,
  COLS_EVEN,
  COLS_ODD,
  GRID_ORIGIN_X,
  MAX_GRID_ROWS,
  ROW_HEIGHT,
  WALL_LEFT,
  WALL_RIGHT,
} from './constants';
import type { BubbleColorId, GridBubble } from './types';

export interface HexCoord {
  row: number;
  col: number;
}

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

/**
 * Row parity helper so descending row shifts preserve exact visual stagger
 * without shifting already-placed bubbles horizontally.
 */
export function isRowShifted(row: number, rowOffset: number): boolean {
  return ((row + rowOffset) & 1) === 1;
}

export function getColsInRow(row: number, rowOffset: number): number {
  return isRowShifted(row, rowOffset) ? COLS_ODD : COLS_EVEN;
}

export function gridToPixel(
  row: number,
  col: number,
  rowOffset: number,
  dropYOffset = 0
): { x: number; y: number } {
  const shifted = isRowShifted(row, rowOffset);
  const x = GRID_ORIGIN_X + col * BUBBLE_DIAMETER + (shifted ? BUBBLE_RADIUS : 0);
  const y = CEILING_Y + BUBBLE_RADIUS + row * ROW_HEIGHT + dropYOffset;
  return { x, y };
}

export function isValidCoord(row: number, col: number, rowOffset: number): boolean {
  if (row < 0 || row > MAX_GRID_ROWS + 2) return false;
  const maxCols = getColsInRow(row, rowOffset);
  return col >= 0 && col < maxCols;
}

export function getNeighbors(row: number, col: number, rowOffset: number): HexCoord[] {
  const shifted = isRowShifted(row, rowOffset);
  const deltas: Array<[number, number]> = shifted
    ? [
        [0, -1],
        [0, 1],
        [-1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
      ]
    : [
        [0, -1],
        [0, 1],
        [-1, -1],
        [-1, 0],
        [1, -1],
        [1, 0],
      ];

  const neighbors: HexCoord[] = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (isValidCoord(nr, nc, rowOffset)) {
      neighbors.push({ row: nr, col: nc });
    }
  }
  return neighbors;
}

export function getBubblesWithinRadius(
  centerRow: number,
  centerCol: number,
  radiusSteps: number,
  grid: Map<string, GridBubble>,
  rowOffset: number
): GridBubble[] {
  const visited = new Set<string>();
  const queue: Array<{ row: number; col: number; dist: number }> = [
    { row: centerRow, col: centerCol, dist: 0 },
  ];
  visited.add(cellKey(centerRow, centerCol));
  const result: GridBubble[] = [];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const bubble = grid.get(cellKey(cur.row, cur.col));
    if (bubble) result.push(bubble);
    if (cur.dist >= radiusSteps) continue;

    for (const n of getNeighbors(cur.row, cur.col, rowOffset)) {
      const k = cellKey(n.row, n.col);
      if (!visited.has(k)) {
        visited.add(k);
        queue.push({ row: n.row, col: n.col, dist: cur.dist + 1 });
      }
    }
  }

  return result;
}

/**
 * Finds the exact nearest valid unoccupied hex grid cell to an impact point,
 * ensuring bubbles never overlap, clip through walls, or land on occupied cells.
 */
export function findNearestEmptyCell(
  x: number,
  y: number,
  grid: Map<string, GridBubble>,
  rowOffset: number,
  dropYOffset = 0
): HexCoord {
  const clampedX = Math.max(WALL_LEFT + BUBBLE_RADIUS, Math.min(WALL_RIGHT - BUBBLE_RADIUS, x));
  const clampedY = Math.max(CEILING_Y + BUBBLE_RADIUS, y);
  const approxRow = Math.max(0, Math.round((clampedY - dropYOffset - CEILING_Y - BUBBLE_RADIUS) / ROW_HEIGHT));

  let best: HexCoord | null = null;
  let bestDistSq = Infinity;

  const minRow = Math.max(0, approxRow - 2);
  const maxRow = Math.min(MAX_GRID_ROWS + 1, approxRow + 2);

  for (let r = minRow; r <= maxRow; r++) {
    const cols = getColsInRow(r, rowOffset);
    for (let c = 0; c < cols; c++) {
      if (grid.has(cellKey(r, c))) continue;
      const pos = gridToPixel(r, c, rowOffset, dropYOffset);
      const dx = clampedX - pos.x;
      const dy = clampedY - pos.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { row: r, col: c };
      }
    }
  }

  if (best) return best;

  // Fallback global search if local neighborhood is saturated
  for (let r = 0; r <= MAX_GRID_ROWS + 1; r++) {
    const cols = getColsInRow(r, rowOffset);
    for (let c = 0; c < cols; c++) {
      if (grid.has(cellKey(r, c))) continue;
      const pos = gridToPixel(r, c, rowOffset, dropYOffset);
      const dSq = (clampedX - pos.x) ** 2 + (clampedY - pos.y) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { row: r, col: c };
      }
    }
  }

  return best ?? { row: 0, col: 0 };
}

export function getLowestBubbleY(
  grid: Map<string, GridBubble>,
  rowOffset: number,
  dropYOffset = 0
): number {
  let lowest = CEILING_Y;
  for (const b of grid.values()) {
    const { y } = gridToPixel(b.row, b.col, rowOffset, dropYOffset);
    if (y + BUBBLE_RADIUS > lowest) {
      lowest = y + BUBBLE_RADIUS;
    }
  }
  return lowest;
}

export function getPresentColors(grid: Map<string, GridBubble>): BubbleColorId[] {
  const seen = new Set<BubbleColorId>();
  for (const b of grid.values()) {
    if (b.type !== 'stone' && b.type !== 'metal') {
      seen.add(b.color);
      if (b.secondaryColor !== undefined) seen.add(b.secondaryColor);
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

/**
 * Returns colors visible on the lowest exposed frontier so the AI color selector
 * always prefers immediately useful shots.
 */
export function getReachableColors(
  grid: Map<string, GridBubble>,
  rowOffset: number
): BubbleColorId[] {
  const counts = new Map<BubbleColorId, number>();
  for (const b of grid.values()) {
    if (b.type === 'stone' || b.type === 'metal') continue;
    const neighbors = getNeighbors(b.row, b.col, rowOffset);
    const hasOpenBelow = neighbors.some((n) => n.row >= b.row && !grid.has(cellKey(n.row, n.col)));
    if (hasOpenBelow) {
      const weight = 1 + b.row * 0.25;
      counts.set(b.color, (counts.get(b.color) ?? 0) + weight);
    }
  }
  if (counts.size === 0) return getPresentColors(grid);
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([color]) => color);
}
