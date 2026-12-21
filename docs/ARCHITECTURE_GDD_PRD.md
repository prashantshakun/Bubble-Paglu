# Bubble Paglu – The Ultimate Bubble Shooter (GDD, PRD & Architecture v1.0)

## 1. Product Overview
- **Title**: Bubble Paglu – The Ultimate Bubble Shooter
- **Package ID**: `com.paglu.bubbleshooter`
- **Core Promise**: Offline-first, jewel-toned 2D bubble shooter with exact staggered hexagonal physics, continuous collision detection, 120 validated Adventure levels across 6 worlds, 11 game modes, 14 functional boosters, 25 defined bubble types, 24 unlockable visual themes, daily seeded challenges, and full accessibility support.

## 2. Technical Architecture
The game engine is strictly decoupled from React under `src/game/`:
- `constants.ts` – Hex geometry, physics constants, 25 bubble type specs, 14 booster specs
- `hexGrid.ts` – Staggered row parity math, neighbors, radius queries, nearest empty slot snapping
- `physics.ts` – Sub-stepped continuous collision detection shared identically by trajectory preview and projectile flight
- `graph.ts` – BFS connected-color matching (with rainbow/multicolor wildcards), ceiling-anchored floating bubble detection, special chain reactions
- `levelGenerator.ts` – Seeded deterministic generator for 120 Adventure levels + 11 modes + automated solvability validator (`validateLevel`)
- `ai.ts` – Smart frontier color selector, physics-based shot hint solver, player skill rating estimator
- `renderer.ts` – High-DPI cached sprite canvas renderer with jewel/glossy/matte/neon/minimal finishes, shooter turret styles, particles, lasers, floating popups, and colorblind geometric symbols
- `audio.ts` – Procedural Web Audio API synthesizer + optional ambient chord loop + haptic vibration
- `storage.ts` – Versioned offline-first IndexedDB + localStorage persistence with export/import/delete
- `engine.ts` – Self-contained game loop, touch/mouse/keyboard controller, undo stack, Boss wave logic, AI 1v1 simulation

UI layer under `src/components/` consumes only throttled HUD snapshots from `BubbleGameEngine`.

## 3. Packaging & Deployment
### Hostinger Business Hosting (Web / PWA)
1. Run `npm run build` to produce `dist/`.
2. Upload `dist/` contents to `public_html/`.
3. Apply `backend/migrations/001_initial_schema.sql` in Hostinger phpMyAdmin.
4. Deploy `backend/api/index.php` under `/api/` with environment credentials `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`.

### Android & iOS (Capacitor)
1. `npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios`
2. `npm run build && npx cap sync`
3. Open Android Studio (`npx cap open android`) to generate signed `.apk` / `.aab`.
4. Open Xcode (`npx cap open ios`) on macOS for `.ipa`.

### Desktop (Tauri)
Wrap `dist/` with Tauri (`@tauri-apps/cli`) for lightweight Windows, macOS, and Linux executables.

## 4. Honest Integration Status
- **Completed & playable now**: Core physics, trajectory & wall reflections, BFS matching & floating cluster drops, 120 validated Adventure levels, 11 game modes (including Boss Battle & offline 1v1 vs Bot), 14 boosters, 24 themes, daily rewards/missions, 18 achievements, IndexedDB offline save/restore/export/import, Web Audio SFX & haptics, accessibility controls, PWA manifest/icons/service worker, Vitest unit suite, MySQL migration SQL, PHP API starter.
- **Requires external infrastructure / credentials (documented, not simulated)**: Live cloud account sync & OAuth, real-money platform billing (Google Play Billing / StoreKit), live AdMob ad units, real-time online 1v1 matchmaking server, standalone deployed admin panel instance, signed native `.apk`/`.aab`/`.ipa` binaries.
