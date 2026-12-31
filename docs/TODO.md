# HELLGATE — v3 work plan

**Status (v3.0 pass shipped in tree):** W01 W02 W03 W04 W05 W06 W07 W08 W09 W10 W11 W12 W13 W14 W15 W16 W20 done; W17 (lane flow fields + 8-neighbour Dijkstra + separation) done in part; W18 W21 W22 W23 done; W19 W24 done in part; W25 open. Current priorities are in "Roadmap" just below.

Source: maya's playtest review list. Order = order of attack: visible breakage first, then combat core, then systems, then platform.
Size: **S** < 1 h · **M** one sitting · **L** several sessions · **XL** multi-session.
Done = Playwright smoke passes with zero console errors, screenshot in `docs/screenshots/`, README/HUD copy matches, `node scripts/build.mjs` and `node scripts/validate-levels.mjs` clean.

---

## Roadmap (2026-12-31)

### v8 pass: v4 maps, the hunt, rooms that shut, keepers with acts
- **Done:** v4's map generator with a gate hall and trap rooms added (`src/gen.js`), the director (`src/director.js`), keeper intros, lore, acts and ordeals (`src/boss.js`, `src/lore.js`), revive for half your score, one screen between sectors. The v7 shapes and a v8 small-room generator were tried and dropped for the v4 halls.
- **Bot:** no crashes or errors in about 30 runs. Quiet time in a sector is about 5%, with 4-5 demons in view.
- **Check by hand:** whether the ordeals read clearly the first time, whether the Iron Judge on BERSERK is cruel or unfair (it stopped the bot 9 times in one run), the sound mix, a real pad.
- **Next:** new screenshots for the README, a melee slot, secret rooms, a brightness slider.

### v7 pass: shapes, dark, recorded sound, harder keepers, echoes (never released; the shapes are gone, the rest went into v8)
- **Done:** nine level shapes, baked darkness, plain walls, CC0 recordings (`src/samples.js`), ambushes, rally, off-hand attacks and last stand for keepers, stick calibration, echoes (`src/lore.js`).
- **Bot:** SLAYER finished 4 of 4 runs with 4-8 deaths each; keepers took 27-241 s including retries. GRUNT finished 3 of 3 with no deaths. BERSERK stopped at sector 6. 2,100 generated sectors, none broken. Endless: 304 kills, no errors.
- **Check by hand:** everything you can hear (levels were set by measurement, nobody has listened), a real pad with real drift, whether ambushes feel tense or cheap, whether it is too dark on your screen.
- **Next:** a melee slot, secret rooms, a brightness slider, new screenshots for the README.

### v6 pass: Grimoire, keepers, risk, controller, murals, score
- **Done:** nine guns that behave differently, five keepers with one rule each, sins, altars, wagers, the Collector, five difficulties, the Grimoire, the controller screen, wall murals, 12 songs.
- **Bot (imperfect aim, no learning):** GRUNT finishes. SLAYER finished 1 of the last 3 runs and stopped at sector 6 in the others (Ironbound Tyrant). BERSERK 3-6, IRON SOUL up to 7, NIGHTMARE 2-3. Endless ran to wave 35 with no errors. The Bone Warden was the outlier and was softened.
- **Check by hand:** the pad on real hardware (tested with a simulated one), the mix of the new songs against the guns, whether late SLAYER keepers feel cruel or unfair, whether aim assist is too sticky.
- **Next:** a melee slot, secret rooms, more murals per sector.

### v5 pass: gatekeepers, rolled guns, omens
- **Done:** gate flow (tithe, sealed arena, keeper, hold to descend), three keepers with phases and stagger, retry at the gate, damage rolls, 13 gun traits in three rarities, breeds, omens, themes, campaign pacts, jump pads, glow pass, bullet holes. Code: `src/boss.js`, `src/guns.js`, `src/post.js`.
- **Fixed on the way:** you could be sealed in with no ammo (the arena now resupplies); the first keeper dropped no gun because Ripper and Thumper had no pickup art.
- **Bot, SLAYER:** keepers take 20-60 s including retries. It finishes most runs; sector 6 stopped it once. NIGHTMARE stopped it at sector 5.
- **Play by hand:** is a keeper fun and readable at real speed, are Relics too strong late, does the boss music work, does `R` / D-pad up feel right?
- **Next:** more keepers per pool, a melee slot, secret rooms, a shop or altar between sectors.

### Check by hand
1. **Late-game difficulty on SLAYER.** A bot (`scripts/bot.js`) finished all 3 GRUNT runs. On SLAYER it clears sectors 1-3 most of the time and hits a wall from sector 5 on. A person learns and it does not, so play sectors 5-7 before changing numbers. Main damage sources there: grunts, imps and hounds, not bosses.
2. **How it feels in the hand:** recoil pattern, headshot height (top 20%), Warden leap timing (0.78 s), grenade bounce.
3. **How it sounds:** left/right placement and the new sounds were run without errors but nobody has listened to them.
4. **Gamepad** on real hardware.

### Next
1. **W19 shadows** behind a quality toggle.
2. **Sunken pits and arches** (raised ground is in; lowered ground is not).
3. **Per-sector palettes** for demons (rest of W24), **crosshair options**, **colour-blind-safe gate**.
4. **W25 world scores**, then co-op. Co-op is a rebuild of the simulation, so keep it last.

### Done in the feel pass
- W18 raised ground: balconies, half steps, towers, beams; demons vault; shots and blasts respect height.
- W23 gun feel: tracers from the barrel, learnable recoil, spread-driven crosshair, headshots, kill marks, spent shells.
- W22 Railgun and Hellbouncer. Second boss: Bone Warden. W24 cursed elites.
- Placed sound, brighter sectors, short HUD weapon names, `?perf=1`.
- Fixed: retries could restore 1 HP forever; Endless wave 1 slept out of sight; the service worker served old builds on localhost. Builds are now version-stamped, so players never need to clear their cache.

### Done in this pass
- **Bugs:** dead demons no longer count against the surge cap; dash kill bonus no longer shortens the wrong way; vent cap enforced; blasts stopped by walls; GREED applied once; SWARM pierces with Ripper and Vulcan; idle gamepad no longer cancels the keyboard; abandoned Endless and Daily runs are recorded; dash pip no longer shows full early; demons route around lava and can climb out.
- **Play field:** two-cell corridors, larger halls, a second link for single-door halls, lava never cuts the dry route. `validate-gen.mjs 200`: 1,400 maps, 0 bad.
- **Feel:** spring camera and gun, smooth shake, landing dip, strafe lean, dash FOV kick, squash and stretch, knockback, thrown deaths, bouncing loot, attack tells, hurt direction arcs, rocket-jump, jump buffer.
- **Settings:** key rebinding (W21), screen shake, FOV.

---

## 0 · State of the tree (uncommitted, build green)

| File | State |
|---|---|
| `src/gen.js` | new. Seeded procedural sector generator (34×26 grid, 8–10 rooms, L-corridors + loops, quadrant lava, pillars, role-placed spawn/exit/lockdown/vents/barrels/pickups/enemies). 420 test maps, 0 failures, all reachable. |
| `src/vfx.js` | rewritten. Streak pool, `hit()` composite, `mark()`, `muzzle()`, `embers()`, `dash()`, crack/acid decals, 36 decal slots, 64 streaks. Same API. |
| `src/main.js` | partially wired: gen maps cached per run (`G.runSeed`, `G.maps`), pickups 0.7× and hidden within 1.9 m of player, new vfx calls on fire/hit/kill/explosion/dash. |
| `dist/game.js` | rebuilt, not playtested. |
| `scripts/_gentest.mjs` | temp harness — move to `scripts/validate-gen.mjs` or delete before commit. |

Verify this in browser first, then commit as the v3.0 base. Everything below sits on top of it.

---

## P0 — hotfix (visible breakage / unfairness)

### W01 · Endless leaks campaign UI — "descend is there when it isn't part of it yet"
- **What:** In Endless/Daily the clear screen still shows `DESCEND DEEPER` / `CLAIM THE RUN`.
- **Where:** `src/main.js` — `show_dead`/sector-clear overlay, `dom.btnDescend` text at ~3412, `on_button('btn-descend')` ~3740, `finish_level` path.
- **How:** branch the overlay on `G.endless`: hide `btn-descend`, show only restart/claim; guard `next_level()` on `!G.endless`; verify `finish_level` is unreachable in endless (exit locked + no descend).
- **Risk:** low. Check Daily banks score once and does not expose retry.

### W02 · Crosshair + weapon eat the screen — "can't see the enemies"
- **What:** Crosshair sits over the enemy, gun canvas (58vw/700px wide, bottom 72px) covers center-low targets; "duplicate gun" was the pickup sprite — already shrunk/hid in tree, confirm in browser.
- **Where:** `styles.css` (`.weapon`, crosshair styles), `index.html` (`.crosshair` markup).
- **How:** reticle: 3–4px dot + thin 4-arm ticks, no center fill, drop background/halo to near-zero; weapon: scale to `min(46vw,560px)`, `bottom: 24px`, lower anchor point so barrel stays under the reticle line; add low-alpha vignette mask behind weapon instead of hiding the scene. Re-screenshot sector 1 + 4.
- **Risk:** cosmetic, iteration on screenshots.

### W03 · Finisher key V → F
- **Where:** `src/main.js` key handler (`KeyV` → `KeyF`), `index.html` help (`<kbd>V</kbd>`) and `#rip-hint`, README controls table, gamepad stays `X`.
- **How:** bind `F` for RIP; keep middle mouse; `V` unbound. No other change.

### W04 · RIP bar fills too slowly
- **Where:** `src/main.js` — `EMBER_RIP` thresholds, ember gain on damage, `rip` charge accrual in `damage_enemy`.
- **How:** raise ember per hit ~1.6× and lower the threshold for grunt/imp/hound to ~0.18–0.22; keep tyrant high. Target: first finisher within ~2 magazines of body shots on Slayer. Tune with logged `G.ripCharge` numbers in Playwright.

### W05 · Enemy rush comes down one lane — "pressing S and shooting in the same line"
- **What:** Everything funnels along the single flow field toward the player's cell; player backs up and mows a line.
- **Where:** `src/main.js` `update_enemy` (`W.flow_dir`), `update_flow`, `spawn_enemy` pre-placement; `src/gen.js` enemy/vent placement in `SECTOR_SPECS` / `SECTOR_SPECS[].mixes`.
- **How:**
  1. Spawn spread: enemies are seeded into ≥3 distinct rooms, not clustered by one anchor; add a second wave of enemies from vents/rooms behind the player once awareness triggers.
  2. Per-enemy lane offset: each enemy samples a different target cell near the player (ring of 8 cells, hashed by enemy id) instead of `P` cell; flow field rebuilt per target cell group (build 2–3 flow fields around P, one per lane).
  3. Attack angles: hounds and imps flank — when within aggro, lerp target cell to a side cell instead of the direct cell; brutes/tyrants stay direct.
  4. Vent placement: one vent per quadrant minimum, not only far rooms.
- **Risk:** medium — lane flow fields cost CPU; cache 3 fields, refresh with `G.flowT`.

### W06 · Enemy health rebalance — "fix the health of the monsters"
- **Where:** `src/main.js` `ENEMY_DEFS` `hp` column, elite multiplier.
- **How:** after W05 the player faces more bodies, not less. Audit time-to-kill per weapon (log TTK in a Playwright run): target Ripper 0.5–0.7 s, Vulcan 0.6–0.9 s, Scattergun 0.4–0.6 s per grunt/imp; brutes ~2×, tyrants boss-scaled. Drop elite hp bonus if elites feel spongy. Encode the TTK table in `docs/TUNING.md` so future changes are measured.

### W07 · Exit gate light must be red while closed, green when clear
- **What:** Gate reads unlocked by tithe; light should scream state.
- **Where:** `src/world.js` — `set_exit_unlocked`, `exit_light`, `exit_pad_mat`, `exit_glow_mat`, `exit_glow`; update pulse in `world.update`.
- **How:** closed = red (0xff2a1a), open = green (0x37ff7a) for pad, glow, light, and beacon strip materials; pulse frequency rises when closed (urgent) and steadies when open. Keep the `exit_locked` sound.
- **Note:** ties to existing tithe rule (`S.tithe >= S.need`); copy "RED = SEALED, GREEN = OPEN" in the tip line.

### W08 · Vents spawn more monsters
- **Where:** `src/gen.js` vent count/spec, `src/main.js` `update_vent` spawn cadence and per-vent quota.
- **How:** vent spawn interval down ~35% and add a per-vent batch of 2 every third spawn; cap live vent-spawned enemies (`G.liveVentEnemies`) so budget never blows past sector total. Pair with W05 (vents in all quadrants).

### W09 · Boss rush on room entry
- **What:** Player can clear trash, then walk in and duel the boss. Boss must trigger the moment the player crosses the room threshold.
- **Where:** `src/main.js` enemy `aware`/`aggro` logic, boss spawn tag; `src/gen.js` boss room marking.
- **How:** tag boss enemies with `bossRoom` bounds; in `update_enemy`, if player is inside the room rect (padded 0.5 cell) force `alert_enemy` regardless of LOS, and pull the boss + room adds into an active phase. Optional: room doors visually lock while boss alive (fits "clear before green" theme).
- **Risk:** medium — depends on gen marking a boss room; `gen.js` has role placement already, add `room.role = 'boss'`.

---

## P1 — combat core (difficulty, enemies, maps)

### W10 · More bosses per sector
- **Rule (maya):** sectors 1–4 → 1 boss; every sector after that adds +1 boss.
- **Where:** `src/gen.js` `SECTOR_SPECS` boss count, `src/main.js` boss spawn in `load_level` / `spawn_enemy`.
- **How:** `bossCount = index < 4 ? 1 : 1 + (index - 3)` → sector 5: 2, sector 6: 3, sector 7: 4. Boss types rotate tyrant → hound-alpha → ranged boss (once W16 lands). Boss total replaces part of the normal enemy budget so TTK doesn't double. Spawn bosses in separate rooms, one per boss; each gets its own room trigger (W09).
- **Risk:** medium; check sector 6–7 clear time against par.

### W11 · Boss intelligence
- **Where:** `src/main.js` enemy AI state machine (`update_enemy`, `perform_enemy_attack`), `src/world.js` if cover checks needed.
- **How:** phase table per boss type:
  - **Phase 1** (100–66 %): current move + slam, add gap-closing charge with windup tell.
  - **Phase 2** (66–33 %): add ranged volley (projectile fan) every 3rd attack; strafe instead of straight-line advance; sidestep player shots (roll a dodge when player fires and boss has LOS).
  - **Phase 3** (< 33 %): enrage — faster cd, summon 2 adds once, mix charge + volley.
  - Break line-of-sight: if player breaks LOS > 2 s, boss repositions via flow to a side cell rather than waiting at the door.
- **Risk:** M/L; keep state machine deterministic and cheap (no per-frame path search on bosses).

### W12 · Flying monster
- **What:** "so I don't just aim at ground level."
- **Where:** `src/main.js` `ENEMY_DEFS` + model/sprite factory, `update_enemy` movement (y axis), `src/world.js` no collision on y for flyers; `src/gen.js` enemy mixes.
- **How:** new type `wisp` (ranged, fast, low hp): hovers `y = 2.2–3.2`, orbits at 6–9 m, dives for melee every ~6 s; no grid pathing — steering with obstacle raycast; immune to melee RIP unless lunged; hit test uses 3D distance; add to `SECTOR_SPECS` mixes from sector 2 onward, more in later sectors. Give it a distinct audio whine and a shadow blob on the floor (ties to W17).
- **Risk:** L — new movement code; keep steering simple.

### W13 · Separate ammo per gun
- **Where:** `src/main.js` `WEAPONS` already has `ammo` keys (`bullets`, `shells`, `rockets`, `cells`) — split `bullets` into `ripper` and `vulcan` pools (`ripperRounds`, `vulcanRounds`); `start_level`, `try_fire`, ammo pickups, HUD ammo readout.
- **How:** each gun owns a pool; pickup drops become per-gun boxes (Ripper ammo, Vulcan belt, shells, rockets, cells); HUD shows current gun's count and secondary's count. Default starting ammo per class in `WEAPON_DEFAULT_AMMO`.
- **Risk:** medium — touches pickup placement, HUD, pacts (e.g. any ammo pact). Update pact text.

### W14 · Drop rates
- **Where:** `src/main.js` `spawn_pickup` weights, enemy death drops, barrel drops, `src/gen.js` pickup counts.
- **How:** build a drop table (per enemy type: health/ammo/rare weights) and log observed drops over a 500-kill simulated run; target: health every ~12 kills, ammo for held weapon every ~8, secondary ammo every ~15, rare/overcharge every ~40. Remove pure-RNG dry streaks with a pity counter.

### W15 · Difficulty curve — Grunt vs Slayer vs Nightmare
- **Where:** `src/main.js` `DIFFS`.
- **How:** Grunt stays tutorial. Slayer: raise `dmg` 1.0 → 1.12, `speed` 1.0 → 1.04, `elite` 0.22 → 0.28, `cd` 1.0 → 0.94. Keep Nightmare at 1.4 / 1.08 / 0.8 / 0.40 / 0.75. Document the ladder in `docs/TUNING.md` so gaps are explicit (Grunt → Slayer +12 % dmg, Slayer → Nightmare +25 %).
- **Also (maya): "scaling difficulty by character"** — interpret as per-loadout scaling: each primary gets its own damage/handling coefficient and the difficulty multiplier compounds with it; implement as `DIFFS[key].power[weaponId]` once W22 lands, not before.

### W16 · Pressure from hounds + ranged; more lock-downs
- **Where:** `src/main.js` lockdown config (`G.lockdown`), vent cadence, spawn tables; `src/gen.js` `SECTOR_SPECS` enemy mixes.
- **How:** raise hound and ranged share in mixes from sector 2 onward; lower lockdown trigger threshold and add a second lockdown wave per sector from sector 2 (increase `lockdown.wave` allowance / lower `TITHE_FRACTION` step). Add option knob `LOCKDOWN_WAVES = 2` + `LOCKDOWN_INTERVAL` per sector in `SECTOR_SPECS`. Target: player faces 2–3 lock-down waves per sector instead of 1.
- **Risk:** medium — rebalance against par times.

### W17 · Better pathfinding
- **Where:** `src/world.js` `build_flow` / `flow_dir` (BFS/Dijkstra on grid), `src/main.js` `update_enemy`.
- **How:** replace single-target flow with multi-source Dijkstra from the player's cell (8-neighbour, corner-cut prevention); precompute per-room eikonal-like distance for boss chases; add local steering avoidance (simple separation force between enemies so they don't stack into a conga line). This is the mechanism that makes W05 hold.
- **Risk:** L; verify maps stay cheap (34×26 is small).

### W18 · Procedural geometry (beyond flat tiles)
- **Where:** `src/world.js` wall/building geometry, `src/gen.js` room descriptors.
- **How:** room archetypes from gen: plain hall, pillared hall, pit room (sunken floor), raised dais room (boss), corridor arches; vary wall heights (already `wallH`), add ceiling beams, broken wall segments, corner rubble, wall torches/braziers as real props; accent-wall material trim per archetype. All seeded through `level_seed` so a run is reproducible.
- **Risk:** L; do after P0 and W17 so maps already behave.

### W19 · Shadows and lighting mood
- **Where:** `src/world.js` lights, renderer shadow map, `src/main.js` player light/flashlight.
- **How:** enable `renderer.shadowMap` (PCFSoft) on key lights + a handful of shadow casters (enemies, pillars, props), cap shadow casters for perf; player light drops to warm rim, gate light casts; add flicker + fog density variation per sector. Measure frame time in SwiftShader and on real GPU (`?perf=1` log).
- **Risk:** medium — perf; gate behind a quality toggle if frame time regresses.

### W20 · Controller settings
- **What:** "controller settings fix" — deadzones, look sensitivity, invert Y, remap on gamepad, prompt glyphs.
- **Where:** `src/main.js` `poll_gamepad`, `G.settings`, settings panel, `index.html` settings rows.
- **How:** separate pad look sensitivity slider, deadzone slider (0.08–0.30), invert-Y toggle, per-button remap table persisted in `localStorage`, auto-detect pad and swap keyboard glyphs to pad glyphs in prompts. Fix any sticking axis by normalizing circular deadzone.

---

## P2 — systems and platform

### W21 · Key rebinding ("control key editing")
- **Where:** new `src/input.js` or top of `main.js`; settings UI; `localStorage` `hellgate_keys`.
- **How:** action map (`forward/back/left/right/jump/dash/rip/interact/reload/swap/primary1-3/secondary`) → array of codes; capture UI on click; reset defaults; conflict warning; keyboard only for v1, pad comes from W20.
- **Risk:** medium; do together with W20.

### W22 · More guns ("Guns", "Variations")
- **Where:** `src/main.js` `WEAPONS`, `PRIMARY_ORDER`, viewmodel canvas (`set_weapon_canvas` / weapon art), audio `sfx`.
- **How:** add 2 primaries and 1 secondary: e.g. **RAILGUN** (piercing hitscan, slow, high dmg), **FLAMER** (short cone DoT, ammo `fuel`), secondary **GRENADE LAUNCHER** (arc, bounce, timed). New viewmodel sprite per gun, new sfx set, per-gun ammo (W13) required first. "Variations" = per-sector palette/geometry variants (W18) + gun alt-fire skins. W22 is what makes "scaling difficulty by character" (W15b) concrete.
- **Risk:** L.

### W23 · Aim + bullet feel
- **Where:** `src/main.js` `try_fire`, hitscan/tracer, recoil (`kick`), `src/vfx.js` streaks; crosshair.
- **How:** tighten Ripper spread; add hit-scan tracer start at muzzle world position derived from viewmodel barrel offset (not screen center); recoil pattern curve instead of random; crosshair expands with spread; bullet impact decals/wall chips already via `mark()` — tune. Add optional "aim assist" lightness for gamepad (W20).

### W24 · Accessible/extra variations
- Enemy palette swaps per sector (brute/tyrant/hound variants), elite visual tell (glow trim), rare "cursed" elites with one extra trait.
- Run modifiers in Daily (fixed seed already) + weekly seed rotation; keep IP clean.

### W25 · Multiplayer hell with world scores
- **Interpretation:** two layers, ship in order.
  1. **World scores (L):** global leaderboard. Backend-free option: GitHub issue/JSON in repo? Needs server for trust — use a tiny Cloudflare Worker / Supabase table; submit `{name, mode, diff, sector, score, seed, kills, time}` on run end; verify payload schema, rate-limit; leaderboard panel on title + post-run rank. Offline queue in `localStorage`.
  2. **Multiplayer (XL):** co-op 2–4 player WebRTC or WebSocket relay; authoritative host simulation, guest input streaming; shared enemy set, split score; lobby via room code. Start with co-op shared-seed race (ghost runs) if real-time netcode slips.
- **Risk:** XL; schedule after P0/P1 stable and README has a roadmap note.

### W26 · Remaining housekeeping
- Move `scripts/_gentest.mjs` → `scripts/validate-gen.mjs` (or delete).
- README v3 section: procedural maps, VFX, new controls (F), boss rules, leaderboard.
- Delete stale screenshots, re-shoot 12 after W02/W18.
- Verify live URL after push via `publish3.ps1` + `livecheck.mjs`.

---

## What else to do (not in review list, worth doing)

1. **`docs/TUNING.md`** — single table of enemy HP, TTK, diff multipliers, drop rates. Every P1 change gets measured against it.
2. **Determinism replay** — `G.runSeed` already exists; log inputs per run so a buggy run can be replayed (huge for pathing regressions).
3. **Perf badge** — `?perf=1` overlay: fps, draw calls, enemy count, flow rebuilds/s. Needed once W17/W19 land.
4. **Audio pass** — flying monster whine, gate red/green cue, lockdown siren, boss phase stings; spatial pan by enemy direction (not just distance).
5. **Sector intros / death cards** — already have `intro` text; add 1-line boss warning when a sector has 2+ bosses.
6. **Input buffering** — queue jump/dash ~120 ms, feels tighter than raw.
7. **Save/profile** — best run per difficulty, pacts discovered, streaks; already have Hall of Ash, extend it to career stats.
8. **Accessibility** — colorblind-safe gate (red/green replaced with shape + label), FOV slider, head-bob toggle, crosshair color/size options.

---

## Suggested sequence

1. Verify + commit current v3 tree (gen + vfx + pickup fix) as base.
2. **P0 sweep:** W01, W02, W03, W04, W07, W06, W08 — one commit "v3.0.1 hotfix".
3. **Combat core:** W05 + W17 together (pathing/lanes), then W09 + W10 + W11 (boss rules), W16, W15, W13, W14 — "v3.1 combat".
4. **Enemies & maps:** W12 flying, W18 geometry, W19 shadows, W20 controller, W21 rebind — "v3.2".
5. **Guns & feel:** W22, W23, W24 — "v3.3".
6. **Platform:** W25 world scores first, multiplayer later — "v4".
7. W26 after every milestone.

