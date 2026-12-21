import {
  AIM_DOT_SPACING,
  BUBBLE_RADIUS,
  CEILING_Y,
  MAX_AIM_ANGLE,
  MIN_AIM_ANGLE,
  PHYSICS_SUBSTEPS,
  PROJECTILE_SPEED,
  SHOOTER_X,
  SHOOTER_Y,
  WALL_LEFT,
  WALL_RIGHT,
} from './constants';
import { findNearestEmptyCell, gridToPixel, type HexCoord } from './hexGrid';
import type { GridBubble } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ProjectileStepResult {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounced: boolean;
  collided: boolean;
  hitCell: HexCoord | null;
  snapCell: HexCoord | null;
}

export interface TrajectoryPrediction {
  points: Vec2[];
  bouncePoints: Vec2[];
  snapCell: HexCoord | null;
  snapPixel: Vec2 | null;
  hitBubble: GridBubble | null;
}

export function clampAimAngle(angle: number): number {
  let a = angle;
  // Ensure angle points upwards into the arena
  if (a > 0) {
    a = a > Math.PI / 2 ? MIN_AIM_ANGLE : MAX_AIM_ANGLE;
  }
  return Math.max(MIN_AIM_ANGLE, Math.min(MAX_AIM_ANGLE, a));
}

export function angleFromPointer(px: number, py: number): number {
  const dx = px - SHOOTER_X;
  const dy = Math.min(-18, py - SHOOTER_Y);
  return clampAimAngle(Math.atan2(dy, dx));
}

const COLLISION_DIST = BUBBLE_RADIUS * 1.88; // Slight forgiveness avoids frustrating grazes
const COLLISION_DIST_SQ = COLLISION_DIST * COLLISION_DIST;

/**
 * Advances a moving projectile using sub-stepped continuous collision detection.
 * Identical logic is used by both trajectory prediction and live shot flight.
 */
export function stepProjectile(
  startX: number,
  startY: number,
  startVx: number,
  startVy: number,
  dt: number,
  grid: Map<string, GridBubble>,
  rowOffset: number,
  dropYOffset = 0
): ProjectileStepResult {
  let x = startX;
  let y = startY;
  let vx = startVx;
  let vy = startVy;
  let bounced = false;
  const subDt = dt / PHYSICS_SUBSTEPS;

  const minX = WALL_LEFT + BUBBLE_RADIUS;
  const maxX = WALL_RIGHT - BUBBLE_RADIUS;
  const minY = CEILING_Y + BUBBLE_RADIUS;

  for (let s = 0; s < PHYSICS_SUBSTEPS; s++) {
    x += vx * subDt;
    y += vy * subDt;

    if (x < minX) {
      x = minX + (minX - x);
      vx = Math.abs(vx);
      bounced = true;
    } else if (x > maxX) {
      x = maxX - (x - maxX);
      vx = -Math.abs(vx);
      bounced = true;
    }

    if (y <= minY) {
      y = minY;
      const snap = findNearestEmptyCell(x, y, grid, rowOffset, dropYOffset);
      return { x, y, vx, vy, bounced, collided: true, hitCell: null, snapCell: snap };
    }

    for (const bubble of grid.values()) {
      const pos = gridToPixel(bubble.row, bubble.col, rowOffset, dropYOffset);
      const dx = x - pos.x;
      const dy = y - pos.y;
      if (dx * dx + dy * dy <= COLLISION_DIST_SQ) {
        const snap = findNearestEmptyCell(x, y, grid, rowOffset, dropYOffset);
        return {
          x,
          y,
          vx,
          vy,
          bounced,
          collided: true,
          hitCell: { row: bubble.row, col: bubble.col },
          snapCell: snap,
        };
      }
    }
  }

  return { x, y, vx, vy, bounced, collided: false, hitCell: null, snapCell: null };
}

/**
 * Predicts exact trajectory dots, wall bounces, and final snapped hex cell
 * using the same collision step as actual shot projectiles.
 */
export function predictTrajectory(
  angle: number,
  grid: Map<string, GridBubble>,
  rowOffset: number,
  maxDots: number,
  dropYOffset = 0
): TrajectoryPrediction {
  const safeAngle = clampAimAngle(angle);
  let x = SHOOTER_X;
  let y = SHOOTER_Y;
  let vx = Math.cos(safeAngle) * PROJECTILE_SPEED;
  let vy = Math.sin(safeAngle) * PROJECTILE_SPEED;

  const points: Vec2[] = [];
  const bouncePoints: Vec2[] = [];
  let accumDist = 0;
  const fixedDt = 1 / 120;
  const maxSteps = Math.max(90, maxDots * 7);

  for (let i = 0; i < maxSteps; i++) {
    const prevX = x;
    const prevY = y;
    const res = stepProjectile(x, y, vx, vy, fixedDt, grid, rowOffset, dropYOffset);
    const stepDist = Math.hypot(res.x - prevX, res.y - prevY);
    accumDist += stepDist;

    x = res.x;
    y = res.y;
    vx = res.vx;
    vy = res.vy;

    if (res.bounced) {
      bouncePoints.push({ x, y });
    }

    if (accumDist >= AIM_DOT_SPACING) {
      accumDist = 0;
      points.push({ x, y });
      if (points.length >= maxDots && !res.collided) {
        return {
          points,
          bouncePoints,
          snapCell: null,
          snapPixel: null,
          hitBubble: null,
        };
      }
    }

    if (res.collided && res.snapCell) {
      const snapPixel = gridToPixel(res.snapCell.row, res.snapCell.col, rowOffset, dropYOffset);
      const hitBubble = res.hitCell
        ? grid.get(`${res.hitCell.row},${res.hitCell.col}`) ?? null
        : null;
      return { points, bouncePoints, snapCell: res.snapCell, snapPixel, hitBubble };
    }
  }

  return { points, bouncePoints, snapCell: null, snapPixel: null, hitBubble: null };
}
