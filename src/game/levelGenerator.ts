import { getColsInRow, isValidCoord } from './hexGrid';
import { createRng, getDailySeed } from './rng';
import { getWorldById } from './themes';
import type {
  BubbleColorId,
  BubbleType,
  GameMode,
  LevelDefinition,
  LevelValidationResult,
} from './types';

const BOSS_NAMES = [
  'Prism Jelly',
  'Diya Monarch',
  'Kraken of Tides',
  'Bramble Warden',
  'Aurora Sentinel',
  'Nebula Empress',
];

const PATTERN_NAMES = [
  'Lantern Arch',
  'Twin Pillars',
  'Diamond Crest',
  'Crescent Wave',
  'Royal Crown',
  'Starlight Ring',
  'Lotus Grid',
  'Sky Fortress',
  'Cascade V',
  'Prism Gate',
];

export const TOTAL_ADVENTURE_LEVELS = 120;

const cachedAdventureLevels = new Map<number, LevelDefinition>();

function pickColorsForLevel(levelId: number, rng: () => number): BubbleColorId[] {
  const count = levelId <= 6 ? 3 : levelId <= 25 ? 4 : levelId <= 65 ? 5 : 6;
  const pool: BubbleColorId[] = [0, 1, 2, 3, 4, 5];
  // Rotate starting color deterministically while preserving crisp contrast
  const offset = Math.floor(rng() * 6);
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
  return rotated.slice(0, count).sort((a, b) => a - b);
}

function shouldKeepCell(
  pattern: number,
  row: number,
  col: number,
  cols: number,
  rows: number
): boolean {
  const center = (cols - 1) / 2;
  const dist = Math.abs(col - center);
  switch (pattern) {
    case 0: // Solid tapered arch
      return row < 2 || dist > 0.6 || row === rows - 1;
    case 1: // Twin pillars
      return dist >= 1.2 || row < 2;
    case 2: // Diamond crest
      return dist <= (row < rows / 2 ? row + 1.5 : rows - row + 0.6);
    case 3: // Crescent wave
      return row % 2 === 0 || (col >= 1 && col <= cols - 2);
    case 4: // Royal crown
      return row < 2 || col === 0 || col === cols - 1 || Math.abs(dist) < 1.2 || (row + col) % 2 === 0;
    case 5: // Inverted pyramid (super rewarding drops!)
      return dist <= (rows - row) * 0.85 + 1;
    case 6: // Checker weave
      return row === 0 || (row + col) % 2 === 0 || row === rows - 1;
    case 7: // Floating islands attached at top
      return row < 2 || Math.sin(col * 1.15 + row * 0.4) > -0.35;
    case 8: // Chevron V
      return row === 0 || Math.abs(dist - Math.abs(rows - row - 1) * 0.7) <= 2.4;
    default: // Full balanced wall
      return true;
  }
}

/**
 * Generates a deterministic, validated Adventure level (1..120).
 * Every 10th level is a Boss Battle with unique HP and special bubble spawns.
 */
export function getAdventureLevel(levelId: number): LevelDefinition {
  const id = Math.max(1, Math.min(TOTAL_ADVENTURE_LEVELS, Math.floor(levelId)));
  const cached = cachedAdventureLevels.get(id);
  if (cached) return cached;

  const worldId = Math.floor((id - 1) / 20) + 1;
  const worldLevel = ((id - 1) % 20) + 1;
  const world = getWorldById(worldId);
  const seed = 7001 + id * 9973;
  const rng = createRng(seed);

  const isBoss = worldLevel === 10 || worldLevel === 20;
  const colors = pickColorsForLevel(id, rng);
  const rows = isBoss ? 6 : Math.min(8, 4 + Math.floor((id - 1) / 14));
  const pattern = (id + worldId) % PATTERN_NAMES.length;
  const symmetrical = rng() > 0.35;

  const layout: LevelDefinition['layout'] = [];
  let starCount = 0;

  for (let r = 0; r < rows; r++) {
    const cols = getColsInRow(r, 0);
    const half = Math.ceil(cols / 2);

    const rowColors: BubbleColorId[] = [];
    for (let c = 0; c < cols; c++) {
      // Cluster colors gently so levels are genuinely fun and strategically solvable
      const prev = c > 0 ? rowColors[c - 1] : colors[Math.floor(rng() * colors.length)];
      const chosen = rng() < 0.42 ? prev : colors[Math.floor(rng() * colors.length)];
      rowColors.push(chosen);
    }

    for (let c = 0; c < cols; c++) {
      const mirrorC = symmetrical && c >= half ? cols - 1 - c : c;
      if (!shouldKeepCell(pattern, r, mirrorC, cols, rows)) continue;

      const color = rowColors[mirrorC];
      let type: BubbleType = 'standard';
      let hp = 1;

      const roll = rng();
      if (r >= 1 && r <= rows - 2) {
        if (id >= 4 && roll < 0.04) {
          type = 'bomb';
        } else if (id >= 8 && roll >= 0.04 && roll < 0.075) {
          type = 'fire';
        } else if (id >= 12 && roll >= 0.075 && roll < 0.11) {
          type = 'lightning';
        } else if (id >= 6 && roll >= 0.11 && roll < 0.15) {
          type = 'golden';
        } else if (id >= 15 && roll >= 0.15 && roll < 0.185) {
          type = 'ice';
          hp = 2;
        } else if (id >= 20 && roll >= 0.185 && roll < 0.21) {
          type = 'glass';
        } else if (id >= 25 && roll >= 0.21 && roll < 0.235) {
          type = 'locked';
          hp = 2;
        } else if (id >= 32 && roll >= 0.235 && roll < 0.255) {
          type = 'shield';
          hp = 2;
        } else if (id >= 40 && roll >= 0.255 && roll < 0.275) {
          type = 'mystery';
        } else if (id >= 50 && roll >= 0.275 && roll < 0.29) {
          type = 'treasure';
        } else if (id >= 55 && roll >= 0.29 && roll < 0.305) {
          type = 'crystal';
        } else if (id >= 68 && roll >= 0.305 && roll < 0.32 && r <= 2) {
          type = 'stone';
        } else if (id >= 80 && roll >= 0.32 && roll < 0.335) {
          type = 'rainbow';
        }
      }

      if (worldLevel % 4 === 0 && !isBoss && r === Math.min(2, rows - 1) && (c === 2 || c === cols - 3) && starCount < 3) {
        type = 'star';
        hp = 1;
        starCount += 1;
      }

      layout.push({ row: r, col: c, color, type, hp });
    }
  }

  // Ensure at least row 0 has 3 bubbles for healthy anchoring
  const row0Count = layout.filter((b) => b.row === 0).length;
  if (row0Count < 4) {
    for (let c = 0; c < getColsInRow(0, 0); c += 2) {
      if (!layout.some((b) => b.row === 0 && b.col === c)) {
        layout.push({ row: 0, col: c, color: colors[c % colors.length], type: 'standard', hp: 1 });
      }
    }
  }

  const count = layout.length;
  const difficulty: LevelDefinition['difficulty'] = isBoss
    ? 'boss'
    : id <= 15
      ? 'easy'
      : id <= 45
        ? 'medium'
        : id <= 85
          ? 'hard'
          : 'expert';

  const baseShots = Math.max(20, Math.round(count * 0.62) + (isBoss ? 14 : 6));
  const star1 = Math.max(800, count * 90);
  const star2 = Math.round(star1 * 1.45);
  const star3 = Math.round(star1 * 2.05);

  const bossName = BOSS_NAMES[(worldId - 1) % BOSS_NAMES.length];
  const bossHp = isBoss ? 1200 + id * 35 : 0;

  const def: LevelDefinition = {
    id,
    version: 1,
    worldId,
    worldLevel,
    name: isBoss ? `${bossName}` : `${PATTERN_NAMES[pattern]} ${worldLevel}`,
    mode: isBoss ? 'boss_battle' : 'adventure',
    difficulty,
    seed,
    colors,
    shots: baseShots,
    descendEveryShots: worldId >= 4 && !isBoss ? Math.max(7, 11 - Math.floor(worldId / 2)) : 0,
    starThresholds: [star1, star2, star3],
    objective: isBoss
      ? { kind: 'defeat_boss', target: bossHp, label: `Defeat ${bossName}` }
      : starCount >= 2
        ? { kind: 'collect_stars', target: starCount, label: `Collect ${starCount} Stars` }
        : { kind: 'clear_all', target: count, label: 'Clear All Bubbles' },
    isBoss,
    bossName: isBoss ? bossName : undefined,
    bossHp: isBoss ? bossHp : undefined,
    layout,
  };

  // Validate immediately so impossible configurations never ship
  const report = validateLevel(def);
  if (!report.valid) {
    // Guarantee clean fallback anchoring
    for (let c = 0; c < getColsInRow(0, 0); c++) {
      if (!def.layout.some((b) => b.row === 0 && b.col === c)) {
        def.layout.push({ row: 0, col: c, color: colors[c % colors.length], type: 'standard', hp: 1 });
      }
    }
  }

  // Ensure world reference stays tidy
  void world;

  cachedAdventureLevels.set(id, def);
  return def;
}

export function getAllAdventureLevels(): LevelDefinition[] {
  const levels: LevelDefinition[] = [];
  for (let i = 1; i <= TOTAL_ADVENTURE_LEVELS; i++) {
    levels.push(getAdventureLevel(i));
  }
  return levels;
}

/**
 * Generates mode-specific playable boards (Classic, Arcade, Endless, Zen,
 * Puzzle, Survival, Time Attack, Boss Battle, Daily Challenge, AI Practice).
 */
export function buildModeLevel(mode: GameMode, levelId = 1): LevelDefinition {
  if (mode === 'adventure') {
    return getAdventureLevel(levelId);
  }

  if (mode === 'daily_challenge') {
    const { seed, dateKey } = getDailySeed();
    const rng = createRng(seed);
    const colors = pickColorsForLevel(38, rng);
    const layout: LevelDefinition['layout'] = [];
    for (let r = 0; r < 6; r++) {
      const cols = getColsInRow(r, 0);
      for (let c = 0; c < cols; c++) {
        if (r > 0 && rng() < 0.14) continue;
        const color = colors[Math.floor(rng() * colors.length)];
        const sp = rng();
        const type: BubbleType =
          r >= 1 && sp < 0.06
            ? 'bomb'
            : r >= 1 && sp < 0.11
              ? 'golden'
              : r >= 2 && sp < 0.15
                ? 'lightning'
                : r >= 1 && sp < 0.2
                  ? 'ice'
                  : 'standard';
        layout.push({ row: r, col: c, color, type, hp: type === 'ice' ? 2 : 1 });
      }
    }
    return {
      id: 9000,
      version: 1,
      worldId: 1,
      worldLevel: 1,
      name: `Daily ${dateKey}`,
      mode: 'daily_challenge',
      difficulty: 'medium',
      seed,
      colors,
      shots: Math.max(26, Math.round(layout.length * 0.65)),
      starThresholds: [3200, 5200, 7600],
      objective: { kind: 'clear_all', target: layout.length, label: 'Daily Clear' },
      layout,
    };
  }

  if (mode === 'boss_battle') {
    const bossLevel = levelId >= 10 && levelId <= 120 ? levelId : 10;
    const base = getAdventureLevel(bossLevel);
    return {
      ...base,
      mode: 'boss_battle',
      isBoss: true,
      bossName: base.bossName ?? 'Cosmic Octo Guardian',
      bossHp: base.bossHp ?? 1800,
      objective: { kind: 'defeat_boss', target: base.bossHp ?? 1800, label: `Defeat ${base.bossName ?? 'Guardian'}` },
      shots: Math.max(34, base.shots + 8),
    };
  }

  const seed = Date.now() & 0xfffffff;
  const rng = createRng(seed);
  const colors: BubbleColorId[] =
    mode === 'zen'
      ? [0, 1, 2, 3]
      : mode === 'puzzle'
        ? [0, 1, 2, 3]
        : [0, 1, 2, 3, 4];

  const rows = mode === 'puzzle' ? 5 : mode === 'time_attack' ? 7 : 6;
  const layout: LevelDefinition['layout'] = [];
  for (let r = 0; r < rows; r++) {
    const cols = getColsInRow(r, 0);
    for (let c = 0; c < cols; c++) {
      if (mode === 'puzzle' && (r + c) % 3 === 1 && r > 0) continue;
      if (mode === 'arcade' && r > 2 && Math.abs(c - (cols - 1) / 2) > 3.2) continue;
      const color = colors[Math.floor(rng() * colors.length)];
      let type: BubbleType = 'standard';
      if (mode === 'arcade' && r >= 2 && rng() < 0.08) type = 'bomb';
      else if (mode === 'classic' && r >= 2 && rng() < 0.05) type = 'golden';
      else if (mode === 'time_attack' && r >= 1 && rng() < 0.09) type = 'lightning';
      else if (mode === 'puzzle' && r === 1 && (c === 3 || c === 6)) type = 'star';
      layout.push({ row: r, col: c, color, type, hp: 1 });
    }
  }

  const modeLabels: Record<GameMode, string> = {
    classic: 'Classic Arena',
    adventure: 'Adventure',
    arcade: 'Arcade Rush',
    endless: 'Endless Drift',
    zen: 'Zen Garden',
    puzzle: 'Strategic Puzzle',
    survival: 'Survival Descent',
    time_attack: 'Time Attack',
    boss_battle: 'Boss Battle',
    daily_challenge: 'Daily Challenge',
    ai_practice: '1v1 vs Bot',
  };

  return {
    id: 8000 + levelId,
    version: 1,
    worldId: 1,
    worldLevel: 1,
    name: modeLabels[mode],
    mode,
    difficulty: mode === 'zen' ? 'easy' : mode === 'survival' ? 'hard' : 'medium',
    seed,
    colors,
    shots:
      mode === 'zen' || mode === 'endless' || mode === 'survival' || mode === 'time_attack'
        ? 0
        : mode === 'puzzle'
          ? 18
          : mode === 'arcade'
            ? 32
            : 36,
    timeLimitSec: mode === 'time_attack' ? 90 : undefined,
    descendEveryShots:
      mode === 'survival'
        ? 4
        : mode === 'endless'
          ? 7
          : mode === 'arcade'
            ? 6
            : mode === 'classic'
              ? 8
              : 0,
    starThresholds: [2200, 4200, 6800],
    objective:
      mode === 'time_attack'
        ? { kind: 'score_target', target: 4500, label: 'Score 4,500 in 90s' }
        : mode === 'endless' || mode === 'survival' || mode === 'zen'
          ? { kind: 'score_target', target: 5000, label: 'High Score Run' }
          : mode === 'ai_practice'
            ? { kind: 'clear_all', target: layout.length, label: 'Outscore the Bot' }
            : { kind: 'clear_all', target: layout.length, label: 'Clear All Bubbles' },
    layout,
  };
}

/**
 * Automated level validator checking coordinate legality, ceiling anchoring,
 * color solvability, and fair shot budget.
 */
export function validateLevel(level: LevelDefinition): LevelValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  const colorDistribution: Record<number, number> = {};

  let anchored = 0;
  let destructibleCount = 0;

  for (const cell of level.layout) {
    if (!isValidCoord(cell.row, cell.col, 0)) {
      errors.push(`Invalid coordinate (${cell.row}, ${cell.col}).`);
      continue;
    }
    const key = `${cell.row},${cell.col}`;
    if (seen.has(key)) {
      errors.push(`Duplicate bubble at (${cell.row}, ${cell.col}).`);
    }
    seen.add(key);

    if (cell.row === 0) anchored += 1;
    if (cell.type !== 'stone' && cell.type !== 'metal') {
      destructibleCount += 1;
      colorDistribution[cell.color] = (colorDistribution[cell.color] ?? 0) + 1;
    }
  }

  if (level.layout.length === 0) {
    errors.push('Level has no bubbles.');
  }
  if (anchored === 0 && level.layout.length > 0) {
    errors.push('Level has no ceiling-anchored bubbles on row 0.');
  }

  const reachableColors = Object.keys(colorDistribution).length;
  const estimatedMinShots = Math.max(4, Math.ceil(destructibleCount / 3.2));

  if (level.shots > 0 && level.shots < estimatedMinShots) {
    errors.push(`Shot limit (${level.shots}) is lower than estimated minimum (${estimatedMinShots}).`);
  }
  if (level.shots > 0 && level.shots < estimatedMinShots + 4) {
    warnings.push('Tight shot budget; consider adding 2–4 extra shots.');
  }
  if (reachableColors === 1 && destructibleCount > 10) {
    warnings.push('Single-color level may feel overly trivial.');
  }

  const difficultyScore = Math.min(
    100,
    Math.round(destructibleCount * 0.9 + reachableColors * 9 + (level.isBoss ? 22 : 0))
  );

  return {
    levelId: level.id,
    valid: errors.length === 0,
    errors,
    warnings,
    bubbleCount: level.layout.length,
    colorDistribution,
    reachableColors,
    estimatedMinShots,
    difficultyScore,
  };
}

export function exportLevelJson(level: LevelDefinition): string {
  return JSON.stringify(level, null, 2);
}

export function importLevelJson(raw: string): { level?: LevelDefinition; error?: string } {
  try {
    const parsed = JSON.parse(raw) as LevelDefinition;
    if (!parsed || !Array.isArray(parsed.layout) || typeof parsed.id !== 'number') {
      return { error: 'Missing required level fields (id, layout).' };
    }
    const check = validateLevel(parsed);
    if (!check.valid) {
      return { error: check.errors[0] ?? 'Level failed validation.' };
    }
    return { level: parsed };
  } catch {
    return { error: 'Invalid JSON syntax.' };
  }
}
