import {
  createDefaultSave,
  generateDailyMissions,
  getTodayKey,
  SAVE_VERSION,
} from './progression';
import type { PlayerSave } from './types';

const LS_KEY = 'bubble_paglu_save_v1';
const IDB_NAME = 'bubble_paglu_db';
const IDB_STORE = 'player_state';
const IDB_KEY = 'primary_save';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function migrateSave(raw: Partial<PlayerSave> | null | undefined): PlayerSave {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;

  const today = getTodayKey();
  const merged: PlayerSave = {
    ...base,
    ...raw,
    version: SAVE_VERSION,
    inventory: { ...base.inventory, ...(raw.inventory ?? {}) },
    stats: {
      ...base.stats,
      ...(raw.stats ?? {}),
      modeHighScores: {
        ...base.stats.modeHighScores,
        ...(raw.stats?.modeHighScores ?? {}),
      },
    },
    audio: { ...base.audio, ...(raw.audio ?? {}) },
    accessibility: { ...base.accessibility, ...(raw.accessibility ?? {}) },
    cosmetics: {
      ...base.cosmetics,
      ...(raw.cosmetics ?? {}),
      unlockedThemes: Array.from(
        new Set([
          'midnight_arcade',
          'minimal_dark',
          ...(raw.cosmetics?.unlockedThemes ?? []),
        ])
      ),
    },
    levelStars: { ...(raw.levelStars ?? {}) },
    levelScores: { ...(raw.levelScores ?? {}) },
    achievementsClaimed: Array.isArray(raw.achievementsClaimed) ? raw.achievementsClaimed : [],
    dailyChallengeDates: Array.isArray(raw.dailyChallengeDates) ? raw.dailyChallengeDates : [],
    localLeaderboard: Array.isArray(raw.localLeaderboard) && raw.localLeaderboard.length > 0
      ? raw.localLeaderboard
      : base.localLeaderboard,
  };

  if (merged.missionsDate !== today || !Array.isArray(merged.missions) || merged.missions.length === 0) {
    merged.missionsDate = today;
    merged.missions = generateDailyMissions(today);
  }

  return merged;
}

export function loadSaveSync(): PlayerSave {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return createDefaultSave();
    return migrateSave(JSON.parse(raw) as Partial<PlayerSave>);
  } catch {
    return createDefaultSave();
  }
}

export async function loadSaveAsync(): Promise<PlayerSave> {
  const db = await openDatabase();
  if (!db) return loadSaveSync();

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        if (req.result) {
          resolve(migrateSave(req.result as Partial<PlayerSave>));
        } else {
          resolve(loadSaveSync());
        }
      };
      req.onerror = () => resolve(loadSaveSync());
    } catch {
      resolve(loadSaveSync());
    }
  });
}

export function persistSave(save: PlayerSave): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(save));
  } catch {
    // Storage quota fallback silently handled
  }

  void openDatabase().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(save, IDB_KEY);
    } catch {
      // Ignore IDB write failures
    }
  });
}

export function exportSaveData(save: PlayerSave): string {
  return JSON.stringify(save, null, 2);
}

export function importSaveData(jsonText: string): { save?: PlayerSave; error?: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<PlayerSave>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.coins !== 'number') {
      return { error: 'Invalid Bubble Paglu save file.' };
    }
    return { save: migrateSave(parsed) };
  } catch {
    return { error: 'Could not parse save file JSON.' };
  }
}

export function clearAllSavedData(): PlayerSave {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
  void openDatabase().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
    } catch {
      // ignore
    }
  });
  return createDefaultSave();
}
