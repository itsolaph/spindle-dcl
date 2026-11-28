# SPINDLE — Fell the Strider

> **GAME OVER 2026: The Final Boss Fight** — Decentraland SDK7 Boss Encounter (≤ 5 minutes, solo-playable)

Your avatar trails a blazing golden thread with every step. You have no gun and no sword—**your movement is your weapon.** Run closed loops around each leg of the 30-meter Obsidian & Brass Tripod Strider to bind it in golden chains while dodging its thread-severing stomps and jumpable ground shockwaves. Bind all 3 legs to topple the colossus into a walkable spine bridge, climb to its summit, and shatter its crown.

## Controls
- **`W / A / S / D` + `Shift`** — Move / Sprint to spin your golden thread around each glowing leg
- **`Space`** — Jump over expanding ground shockwaves (Phase 2 & 3)
- **`E` / Left Click** (or walk directly into the fallen Crown Core) — Shatter the Crown for victory

## Boss Mechanics (3 Escalating Phases)
1. **Phase 1 (0/3 Legs Bound):** Step forward into the sanctuary to ignite your golden thread. Circle a glowing leg to fill its wrap ring and lock it with golden anchor cables. Watch for red ground telegraphs—a stomp cuts any unclosed thread inside its blast radius.
2. **Phase 2 (1/3 Legs Bound):** Faster stomp cadence plus expanding ground shockwaves from the Strider's furnace eye (`Space` to jump).
3. **Phase 3 (2/3 Legs Bound):** Berserk final leg cadence and faster shockwaves.
4. **Finale (3/3 Legs Bound):** All three golden cables cinch tight, toppling the 30m Strider across the arena into a walkable golden spine bridge. Ascend and shatter the Crown Core to win.

## Local Development & Deployment
```bash
npm install
npm run build
npm run start
```

To deploy to your Decentraland World (or RGL-assigned World), set your World name in `scene.json` under `worldConfiguration.name` and run:
```bash
npm run deploy -- --target-content https://worlds-content-server.decentraland.org
```

## Architecture
- `src/logic.ts` — Deterministic 2D winding-number loop enclosure, continuous angular wrap detection, and stomp thread-severing math (unit-tested in `tests/logic.test.mjs`)
- `src/boss.ts` — 30m sculptural Tripod Strider, articulated legs, shockwave ring pool, topple animation, walkable spine bridge, and crown shatter finale
- `src/thread.ts` — Pooled 72-segment emissive golden thread renderer
- `src/arena.ts` — 4×4 parcel volcanic-slate & bronze sanctuary arena
- `src/audio.ts` — Original synthesized WAV SFX (`sounds/*.wav`, CC0/MIT)
- `src/ui.tsx` — ReactEcs 2D HUD (leg seals, live wrap bar, 5-minute timer, HP hearts, Victory/Defeat modal)

## License
[MIT](LICENSE)
