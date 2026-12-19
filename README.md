# Fortnite Lobby & Locker Prototype

Website if you want to play instead of downloading: https://fan-made-fortnite-lobby-still-in-development-v2.yousefantigravity2.workers.dev/

> [!CAUTION]
> **Early Development — Just Started Being Built**  
> This repo is a very early work in progress and only recently started. Expect broken or shifting layouts, rough responsive scaling, missing local assets, loading/fallback states, rig-specific quirks, and frequent breaking changes.

Interactive browser-based Fortnite lobby and locker prototype built with Vite, React, TypeScript, Tailwind CSS, and Three.js (`@react-three/fiber` and `@react-three/drei`). It pairs a locker HUD with a live 3D character pedestal to test outfit swapping, scale normalization, grounding, and idle motion.

## Current Setup & Features
- **Skin Registry (`lockerskins.ts`):** Tracks outfit metadata (`modelUrl`, `iconUrl`, `targetHeight`, `groundOffsetY`) for six `.glb` skins: Deadpool, Leon S. Kennedy, Midas, Psycho Bandit, Renegade Raider, and Jonesy the Secondst.
- **3D Pedestal Pipeline:** Uses `Box3` scaling and floor grounding (`floorY + groundOffsetY`), `frustumCulled = false`, texture/UV fixes, and `useGLTF.preload` to cut swap latency.
- **Locker & HUD UI:** Tightened top navigation bar, left category rail, 3x2 loadout/outfit slots, saved-character strip, and bottom-right rarity/mode metadata.

## Known Rough Edges
- Exact filenames (including spaces, punctuation, and custom spellings like `secondst`) and local asset paths must match what is in your public folders.
- Swapping heavier `.glb` files can still trigger loading/fallback flashes until preloading and caching are tuned.
- Procedural bone offsets and remapped idle clips vary across rigs; Chris Redfield was removed from the active roster.

## Run Locally
```bash
npm install
npm run dev
