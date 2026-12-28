<p align="center">
  <img src="docs/banner.png" alt="HELLGATE — a fast-paced retro browser FPS. Rip. Cleanse. Survive." width="100%">
</p>

<p align="center">
  <a href="https://trenzen.github.io/HELLGATE/"><img alt="Play in browser" src="https://img.shields.io/badge/PLAY_IN_BROWSER-live-ff3b1f?style=for-the-badge&labelColor=1a0806&logo=googlechrome&logoColor=ffb03a"></a>
  <img alt="Three.js" src="https://img.shields.io/badge/THREE.JS-0.188-ffb03a?style=for-the-badge&labelColor=1a0806&logo=threedotjs&logoColor=ffffff">
  <img alt="WebGL" src="https://img.shields.io/badge/WEBGL-2.0-e8962a?style=for-the-badge&labelColor=1a0806">
  <img alt="Assets generated in code" src="https://img.shields.io/badge/ASSETS-100%25_GENERATED-d9c2a3?style=for-the-badge&labelColor=1a0806">
</p>

<p align="center">
  <b>Three sectors. One gate that eats souls. Everything behind it wants you dead.</b><br>
  <sub>An original, old-school browser FPS. No engine, no asset pack, no build pipeline beyond one esbuild command —<br>every texture, demon, gun painting, sound and riff is written in code at runtime.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/bloodworks.png" alt="Sector 01 — Bloodworks: Ripper firing at a Hell Grunt, wounded imp flagged [V] RIP, chain ×6 live" width="49%">
  <img src="docs/screenshots/furnace-pits.png" alt="Sector 02 — Furnace Pits: Vulcan chewing through a Cinder Imp beside the lava channel, pressure hot, chain ×12" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/throne-of-ash.png" alt="Sector 03 — The Throne of Ash: Nova Lance hitting the Ash Tyrant" width="49%">
  <img src="docs/screenshots/title.png" alt="HELLGATE title screen — difficulty picker and best run" width="49%">
</p>

---

## 🎮 Play it

**No install. No download. Just open the page.**

### ▶ [**Play HELLGATE in your browser →**](https://trenzen.github.io/HELLGATE/)

Or run it locally:

```bash
git clone https://github.com/Trenzen/HELLGATE.git
cd HELLGATE
npm install
npm run dev        # → http://localhost:5173
```

Pick a difficulty, click **ENTER THE HELLGATE**. The browser captures your mouse. Hold left button to shoot, keep moving, and feed the gate its tithe.

> **Hosting note:** `dist/game.js` is checked in, so the repo root is also a ready-to-serve static site — drop it on GitHub Pages, Netlify, Vercel or any static host and it just runs.

---

## 🔥 What is HELLGATE?

HELLGATE is a love letter to 1993-era rip-and-tear shooters, rebuilt for the browser from scratch. Not a clone, not a wrapper — an original setting, original demons, original art direction, and an original three-track metal soundtrack, all generated in the browser with WebGL and the Web Audio API.

- **Fast.** 11.6 m/s strafe-and-shoot movement, a two-charge demon-dash, instant weapon swaps, zero reloads, zero stamina bars. Demons sprint at you — kill fast or get swarmed.
- **Dual-wield minded.** You always carry a **primary** (left mouse) and a **secondary** (right mouse / `F`). They have independent fire clocks, so you can weave bullets and rockets in the same breath.
- **Brutal.** **RIP** the wounded to heal, refill your dash and keep the chain alive. **Chain kills** to climb score tiers and trigger **OVERCHARGE**. Stall, and **Hell Pressure** overflows into a **SURGE**.
- **Self-contained.** One HTML page, one bundled JS file, three local font files. **Zero image, audio or model files.** Pull the plug on the internet and it still runs.

<table>
<tr>
<td width="50%">

**Primary weapons**

| # | Weapon | Role |
|---|---|---|
| `1` | **Ripper** | Workhorse auto rifle. 15 dmg hitscan, 0.092 s cycle. |
| `2` | **Scattergun** | 9-pellet blast, 11 dmg per pellet, range falloff. |
| `3` | **Vulcan** | Spins up 0.34 s, then 9 dmg every 0.048 s. |

</td>
<td width="50%">

**Secondary weapons**

| Key | Weapon | Role |
|---|---|---|
| `Q` | **Thumper** | Rocket launcher, 115 dmg splash, 4.3 m blast radius. Can hurt you. |
| `Q` | **Nova Lance** | Pinpoint 165 dmg piercing beam. Drills every demon in a line. |

</td>
</tr>
</table>

---

## 🩸 The gate hungers

The old game wanted every demon dead before the exit opened. Now the gate only asks for **tithe** — and rewards you for hunting it without breaking stride.

### Tithe

Every demon pays tithe when it dies: Grunt / Imp / Hellhound **1**, Brute **2**, Tyrant **5**, any hellbound elite **×2**. The exit gate opens the moment the sector's tithe bar fills (about 72% of the sector's total tithe) — the rest of the pack is still hunting you. The HUD shows `TITHE x / need` top-right; the gate burns red while sealed and turns green when paid. Leave early for safety, or stay in the meat grinder for score.

### Cull chain

Every kill opens a **2.4 s window**; each kill inside it extends the window and adds `+1` to the chain. The chain drives both a score multiplier and timed perks:

| Chain | Score multiplier | Hit |
|---:|---:|---|
| 3 | ×1.25 | – |
| 6 | ×1.50 | – |
| 10 | ×2.00 | – |
| 15 | ×2.50 | – |
| 25 | ×3.00 | – |

| Chain | Milestone (once per chain) |
|---:|---|
| **5** | **FEED** — +12 HP |
| **10** | **ARM** — +24 bullets, +6 shells, +3 rockets, +3 cells |
| **15** | **OVERCHARGE** — 6 s of ~1.5× primary fire rate, **free primary ammo**, +12% move speed, gold tracers, loose pickups drift toward you |
| **25** | **GATE'S FAVOR** — 8 s of Overcharge at ×3 score |

Kill bonuses stack on top of the tier multiplier (each shown as a floating tag):

| Bonus | Condition |
|---|---|
| **RIP +50%** | Killed with a rip execution |
| **DASH-KILL +30%** | Kill while dashing |
| **AERIAL +25%** | Kill while airborne |
| **MULTIKILL +50%** | 2+ kills within 0.45 s (stacks per kill) |
| **LONGSHOT +25%** | Gun kill past 22 m |
| **BARREL KILL +75%** | Killed by an explosive barrel |
| **LAVA KILL +75%** | Burned to death in lava |
| **VOLATILE +75%** | Caught in a volatile imp's death burst |
| **Hellbound +100%** | Elite demons pay double score and double tithe |

### RIP — `V` or middle mouse

A short lunge, 3.6 m reach, 0.9 s cooldown, 50° cone (point-blank always snaps).

- **Wounded target** (Grunt/Imp/Brute ≤ 30% HP, Tyrant ≤ 12%, Hound ≤ 34%) — **EXECUTE**: instant kill, heal +10 HP (+18 Brute, +24 Tyrant), guaranteed ammo drop, +1 chain (and a fresh 2.4 s window even from zero), both dash charges refilled, 0.3 s invulnerability, 0.11 s hitstop + 0.2 s slow-motion, `RIP +50%` score.
- **Healthy target** — **SHOVE**: 20 damage, 2.4 m knockback (Tyrant resists), cancels attack wind-ups, short cooldown lock. Shove a demon into lava or a barrel for bonus score. Shove-kills still count.
- A `[V] RIP` prompt pulses under the crosshair whenever a valid execution is in reach and off cooldown. RIP-killing a volatile imp **defuses** it.

### Dash

Two charges (pips in the status bar), 1.5 s recharge each, starting full. The dash lasts 0.16 s with **invulnerability frames** and a FOV kick. Kills shave 0.4 s off the recharge; a RIP refills both charges.

### Hell pressure

A 0–100 gauge that climbs at 1.6/s (scaled by difficulty). Kills vent it — Grunt / Imp / Hellhound −7, Brute −12, Tyrant −25, Hell vent −10. At 100 it **SURGES**: a horn, pressure resets to 50, and a pack of 4–6 demons (grunts, imps, hellhounds, often a hellbound elite) tears in out of sight. Stay aggressive and it stays low; camp and it buries you.

### Difficulty

Picked on the title screen. **NIGHTMARE unlocks after your first cleared run** (any difficulty).

| Difficulty | Demon damage | Demon speed | Attack cooldown | Pressure rate | Elite chance | Pickup yield | Score |
|---|---:|---:|---:|---:|---:|---:|---:|
| **GRUNT** | ×0.65 | ×0.90 | ×1.15 | ×0.75 | 10% | ×1.25 | ×0.8 |
| **SLAYER** | ×1.00 | ×1.00 | ×1.00 | ×1.00 | 22% | ×1.00 | ×1.0 |
| **NIGHTMARE** | ×1.40 | ×1.08 | ×0.80 | ×1.40 | 40% | ×0.75 | ×2.0 |

### Score & rank

Score per kill = base (`Grunt 100`, `Imp 120`, `Hellhound 200`, `Brute 300`, `Tyrant 800`, elites ×2) × chain tier × (1 + bonuses) × difficulty. Sector clears show score against par and a rank badge; the end-of-run card does the same across all three sectors. Best score and rank for each difficulty are saved in `localStorage` and shown on the title screen.

| Rank | % of par |
|---|---:|
| **S** | 100%+ |
| **A** | 78%+ |
| **B** | 58%+ |
| **C** | 40%+ |
| **D** | below 40% |

Par: Sector 01 — **5,200** · Sector 02 — **6,800** · Sector 03 — **8,600** · Run — **20,600**.

---

## 🕹 Controls

| Input | Action |
|:---|:---|
| `W` `A` `S` `D` | Move |
| Mouse | Look (pointer-locked) |
| **Left mouse** | Fire **primary** — hold for full-auto on Ripper / Vulcan |
| **Right mouse** / `F` | Fire **secondary** |
| `1` `2` `3` | Equip primary: Ripper / Scattergun / Vulcan |
| `Q` or mouse wheel | Cycle owned secondary weapons |
| **`V`** (or `E`) / **middle mouse** | **RIP** — execute the wounded, shove the rest |
| `Shift` | **Demon-dash** — two charges, dodges damage while dashing |
| `Space` | Jump |
| `M` | Mute / unmute all audio |
| `Esc` | Pause — release mouse, restart sector, settings, abandon run |

Sensitivity, music and SFX volume live on both the title screen and the pause menu and persist in `localStorage`.
Append `?nolock=1` to the URL to play without pointer lock (relative mouse-look; used for automated tests).

---

## 👹 Bestiary

| Demon | HP | Tithe | Score | What it does | Drops |
|:---|---:|---:|---:|:---|:---|
| **Hell Grunt** | 30 | 1 | 100 | Hitscan rifleman. Keeps its distance, strafes, fires bursts. | Bullets (30%) |
| **Cinder Imp** | 55 | 1 | 120 | Lobs dodgeable fireballs that burst on impact. | Shells (32%) |
| **Hellhound** | 38 | 1 | 200 | Zig-zag flanker. Weaves in, then commits to a straight 12 m/s sprint and bites. | Bullets (18%) |
| **Blood Brute** | 95 | 2 | 300 | Fast melee charger with heavy knockback. Lunges harder if you backpedal through a dash. | Rockets (42%) |
| **Ash Tyrant** | 320 | 5 | 800 | Boss. Fires a 3-fireball fan — a 5-fireball fan below 45% HP — and slams in melee. A health bar appears once it notices you. | Cells + big medkit |

**Variants**

- **Hellbound elite** — any non-Tyrant rolled per sector (chance set by difficulty): 1.55× HP, 1.18× speed, a pulsing gold-red aura, 2× tithe, 2× score, extra drops. Worth hunting; hurts if ignored.
- **Volatile imp** — about 15% of imps. A burning ember core, a faster fireball lobber. On death it leaves a 0.36 s fuse and bursts for 44 damage in 3.3 m (hurts you too). RIP it to defuse, or kill it at range and let it soften the pack. Volatile kills earn `+75%`.

Demons wake when they **see** you, **hear** your gunfire, or take damage. They path toward you on a live flow field, check line-of-sight before firing, avoid lava, and push each other apart so packs fan out. Corpses stay where they fall — **and demons that get knocked into lava burn at 30 HP/s**.

---

## 🏭 The three sectors

| # | Sector | Demons | Barrels | Vents | Theme | New toy | Par |
|:-:|:---|:---:|:---:|:---:|:---|:---|---:|
| 01 | **BLOODWORKS** | 14 | 9 | 3 | Weathered brick and torchlit stone | **Scattergun** | 5,200 |
| 02 | **FURNACE PITS** | 17 | 10 | 3 | Tech-metal foundry, glowing lava channels, first **Ash Tyrant** | **Vulcan** | 6,800 |
| 03 | **THE THRONE OF ASH** | 19 | 12 | 3 | Rune-carved flesh cathedral over an ash lake, two Tyrants | **Nova Lance** | 8,600 |

Every sector also hides one **lockdown seal** (`Z` on the map): step on it and the sector seals for a three-wave ambush (about 20 s of fighting). Pressure is paused during lockdown; survive all three waves and the seal breaks, releasing a ring of supplies and **+750 score**.

**Field props**

- **Explosive barrels** — 16 HP, 4.0 m blast, 90 damage to demons (30 to you), 0.1 s chain reaction between neighbors. Shoot, shove demons into them, or RIP a barrel-adjacent demon to avoid the blast.
- **Hell vents** — organic spawners, 100 HP. Birth a Grunt or Imp every 4.2 s (up to 3 alive from that vent). Destroying one pays 2 tithe, vents pressure, drops a guaranteed ammo crate and **+300 score**. Lava cooks them too.

**Rules of the gate**

- Each cell is 4 m of floor, lava or wall. Lava slows you and burns 20 HP/s; demons burn at 30 HP/s in it.
- Armor eats 55% of incoming damage until it's gone. Pickups refuse to be collected if they'd be wasted. Pickup amounts scale with difficulty.
- **The exit gate opens when the sector's tithe is paid** — not when the last demon falls. Remaining demons keep hunting; the gate stays green once open.
- Health, armor, weapons and ammo carry into the next sector. Dying restarts the sector from its entry snapshot (with 1.5 s of grace); your death count sticks for the run stats.
- Clearing Sector 03 closes the run with a score, rank, chain, RIP count and the rest of the stat sheet.

<p align="center">
  <img src="docs/screenshots/sector-cleared.png" alt="Sector clear card — rank S, score vs par, best chain, RIP kills" width="49%">
  <img src="docs/screenshots/victory.png" alt="HELLGATE Silenced — end-of-run score, rank and best-run screen" width="49%">
</p>

---

## ⚙️ How it's built

Everything is a handful of hand-written ES modules bundled by esbuild into a single classic script.

| Layer | What's inside |
|:---|:---|
| **Renderer** | Three.js `0.188`, WebGL, YXZ-look camera, fog per sector, capped pixel ratio and nearest-filtered textures for the chunky retro read. |
| **World** | ASCII maps → merged wall geometry with per-face UVs; floor/ceiling/lava planes; circle-vs-grid collision; a DDA grid raycaster for hitscan and line-of-sight; a Dijkstra flow field toward the player rebuilt ~4× a second and on cell change; animated lava + exit pad with pooled point lights. Maps also carry barrel (`o`), vent (`H`) and lockdown (`Z`) spawns. |
| **Textures** | 64×64 procedural pixel-art canvases (`textures.js`): brick, stone, tech panels, rune walls, flesh walls, floors, ceilings, animated lava, radial glows and shadows — all `THREE.CanvasTexture`, no image downloads. |
| **Sprites** | Every demon has `walkA`, `walkB`, `attack` frames and a flattened corpse, painted on small canvases (`sprites.js`) and drawn as camera-facing billboards with soft blob shadows — including the four-legged hellhound. Barrels and hell vents are painted at runtime the same way. Pickups are 32×32 pixel icons with a hover-bob and a floor glow. |
| **Viewmodels** | Five 240×150 hand-coded gun paintings (`weaponart.js`) upscaled 3× to a 720×450 overlay canvas: idle bob, look-sway, recoil kick, raise animation, and per-weapon radial muzzle flashes. |
| **Audio** | A tiny synth engine (`audio.js`): **45 sound effects** built from oscillators, filtered noise and envelopes, plus a look-ahead **step sequencer** at 174–180 BPM playing distorted power-chord chugs, sub-bass stabs, kick, snare and hats. One pattern per sector; the music filter and gain track combat **heat** (chain length + pressure + Overcharge). Unlocks on first click. |
| **FX** | Additive beam pool for tracers and the Nova Lance, a round-sprite particle pool for sparks / blood / embers / rocket smoke, a jagged blast-star sprite for explosions, screen shake, hurt vignette, lava wash, pickup flash, hitstop and execution slow-mo, floating score popups, gold Overcharge edge glow, low-vitality heartbeat vignette. Lights are pooled at startup — zero shader recompiles mid-fight. |
| **UI** | Pure DOM/CSS overlay: DOOM-style status bar with primary slots `[1][2][3]`, secondary `[Q]`, vitals, armor, dash pips and big ammo counter; tithe bar, Hell Pressure gauge, score, chain readout with drain timer, RIP prompt, Overcharge badge, boss bar, kill feed, banner, title difficulty picker with saved bests, pause / clear / dead / victory screens, responsive down to 1024 px. |

<details>
<summary><b>Project layout</b></summary>

```
HELLGATE/
├─ index.html              Page shell, HUD, menus
├─ styles.css              Status bar, screens, responsive rules
├─ server.mjs              Zero-dependency static server (port 5173)
├─ src/
│  ├─ main.js              Engine: input, player, weapons, AI, props, scoring, FX, HUD, flow, loop
│  ├─ world.js             Maps → geometry, collision, raycast DDA, flow field, prop spawns
│  ├─ levels.js            Three ASCII maps + per-sector metadata and par
│  ├─ textures.js          Procedural wall / floor / ceiling / lava / glow art
│  ├─ sprites.js           Procedural demon frames (incl. hellhound), corpses, pickup icons
│  ├─ weaponart.js         Procedural first-person weapon viewmodels
│  └─ audio.js             Synth SFX + look-ahead music sequencer
├─ scripts/
│  ├─ build.mjs            esbuild bundle → dist/game.js
│  └─ validate-levels.mjs  Map rectangularity + reachability checks
├─ assets/fonts/           Anton, Black Ops One, Press Start 2P (OFL)
├─ docs/                   Banner + real in-engine screenshots
└─ dist/game.js            Built bundle
```

</details>

<details>
<summary><b>Tuning tables</b></summary>

**Weapons**

| Weapon | Type | Damage | Cycle | Ammo | Cap | Notes |
|:---|:---|---:|---:|:---|---:|:---|
| Ripper | Primary | 15 | 0.092 s | Bullets | 300 | Full-auto hitscan |
| Scattergun | Primary | 9 × 11 | 0.8 s | Shells | 80 | Semi-auto, 0.11 rad spread, 35–100% range falloff |
| Vulcan | Primary | 9 | 0.048 s | Bullets | 300 | Full-auto after 0.34 s spin-up |
| Thumper | Secondary | 115 | 0.9 s | Rockets | 40 | Semi-auto rocket, 4.3 m radius, 42% self-damage |
| Nova Lance | Secondary | 165 | 1.12 s | Cells | 120 | Semi-auto piercing hitscan, 60 m range (rakes barrels and vents along the path) |

Start of run: Ripper + 90 bullets, Thumper + 8 rockets.

**Movement & defense**

| Stat | Value |
|:---|---:|
| Run speed | 11.6 m/s (×0.7 in lava, ×1.12 during Overcharge) |
| Dash | 34 m/s for 0.16 s, 2 charges, 1.5 s recharge, 0.16 s invulnerability, +8° FOV kick |
| Kill recharge shave | −0.4 s |
| RIP | 3.6 m range, 50° cone, 0.9 s cooldown, 0.22–0.30 s invulnerability, +10 HP execution heal (Brute +18, Tyrant +24) |
| Player vitals / armor | 100 / 100, armor absorbs 55% |
| Overcharge | 6 s (8 s for Gate's Favor), ×0.65 primary cycle (~1.5× fire rate), free primary ammo, +12% speed |

**Props & hazards**

| Thing | Value |
|:---|---:|
| Explosive barrel | 16 HP, 4.0 m radius, 90 demon damage, 30 player damage, 0.1 s chain fuse |
| Hell vent | 100 HP, births Grunt/Imp every 4.2 s, max 3 alive from that vent, 2 tithe + ammo crate + 300 score on destruction |
| Lockdown seal | 5 m trigger radius, 3 waves (4 / 5 / 6 demons + elites), 750 score + supply ring |
| Volatile imp burst | 44 damage, 3.3 m radius, 0.36 s fuse |
| Lava | 20 HP/s to player, 30 HP/s to demons, barrels, vents |

</details>

<details>
<summary><b>Dev & debug hook</b></summary>

```bash
npm run build      # bundle src/main.js → dist/game.js
npm run watch      # rebuild on change
npm run dev        # build + serve on http://localhost:5173
npm start          # serve only
npm run validate   # sanity-check all three maps
```

`window.__game` exposes the live state for DevTools tinkering:

```js
__game.G                        // full game state (player, weapons, enemies, sector, chain…)
__game.fire_now('secondary')    // fire the secondary right now
__game.try_rip()                // attempt a RIP
__game.set_diff('nightmare')    // switch difficulty (after unlock)
__game.teleport(x, z)           // put the player somewhere
__game.set_look(yaw, pitch)     // aim
__game.alert_enemy(e)           // wake a demon
__game.spawn_enemy('hound', x, z, { elite: true, aware: true })
__game.damage_barrel(b, 50)     // light a barrel's fuse
__game.step(60, 1 / 60)         // advance one simulated second deterministically
__game.explode_at(x, y, z, 4.3, 115, true)
```

</details>

---

## 📜 Credits & license

- **Design, code, art, sound** — built as an original project. HELLGATE is not affiliated with or endorsed by id Software; it just wears its love of classic fast-paced shooters on its sleeve.
- **Runtime** — [Three.js](https://threejs.org/) (MIT), bundled with [esbuild](https://esbuild.github.io/) (MIT).
- **Fonts** — Anton, Black Ops One and Press Start 2P, self-hosted under the SIL Open Font License.
- **Screenshots** in `docs/screenshots/` are real frames captured from the game.

<p align="center"><sub>Rip. Cleanse. Survive. — <b>HELLGATE</b></sub></p>
