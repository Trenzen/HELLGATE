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
  <b>Three sectors. One gate. Everything behind it wants you dead.</b><br>
  <sub>An original, old-school browser FPS. No engine, no asset pack, no build pipeline beyond one esbuild command —<br>every texture, demon, gun painting, sound and riff is written in code at runtime.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/bloodworks.png" alt="Sector 01 — Bloodworks: Ripper firing at a Hell Grunt" width="49%">
  <img src="docs/screenshots/furnace-pits.png" alt="Sector 02 — Furnace Pits: Vulcan chewing through a Cinder Imp beside the lava channel" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/throne-of-ash.png" alt="Sector 03 — The Throne of Ash: Nova Lance hitting the Ash Tyrant" width="49%">
  <img src="docs/screenshots/title.png" alt="HELLGATE title screen" width="49%">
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

Click **ENTER THE HELLGATE**. The browser captures your mouse. Hold left button to shoot. Try not to die.

> **Hosting note:** `dist/game.js` is checked in, so the repo root is also a ready-to-serve static site — drop it on GitHub Pages, Netlify, Vercel or any static host and it just runs.

---

## 🔥 What is HELLGATE?

HELLGATE is a love letter to 1993-era rip-and-tear shooters, rebuilt for the browser from scratch. Not a clone, not a wrapper — an original setting, original demons, original art direction, and an original three-track metal soundtrack, all generated in the browser with WebGL and the Web Audio API.

- **Fast.** 11.6 m/s strafe-and-shoot movement, a 1.15 s demon-dash, instant weapon swaps, zero reloads, zero stamina bars.
- **Dual-wield minded.** You always carry a **primary** (left mouse) and a **secondary** (right mouse / `F`). They have independent fire clocks, so you can weave bullets and rockets in the same breath. Secondary shots pop up a second viewmodel over your primary, then tuck it away.
- **Readable.** Every demon telegraphs. Every pickup glows. The exit gate is red until the last demon falls, then it turns green. No quest markers needed.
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

## 🕹 Controls

| Input | Action |
|:---|:---|
| `W` `A` `S` `D` | Move |
| Mouse | Look (pointer-locked) |
| **Left mouse** | Fire **primary** — hold for full-auto on Ripper / Vulcan |
| **Right mouse** / `F` | Fire **secondary** |
| `1` `2` `3` | Equip primary: Ripper / Scattergun / Vulcan |
| `Q` or mouse wheel | Cycle owned secondary weapons |
| `Shift` | **Demon-dash** — short burst of speed, 1.15 s cooldown |
| `Space` | Jump |
| `M` | Mute / unmute all audio |
| `Esc` | Pause — release mouse, restart sector, settings, abandon run |

Sensitivity, music and SFX volume live on both the title screen and the pause menu and persist in `localStorage`.
Append `?nolock=1` to the URL to play without pointer lock (relative mouse-look; used for automated tests).

---

## 👹 Bestiary

| Demon | HP | What it does | Drops |
|:---|---:|:---|:---|
| **Hell Grunt** | 30 | Hitscan rifleman. Keeps its distance, strafes, fires bursts. | Bullets (30%) |
| **Cinder Imp** | 55 | Lobs slow, dodgeable fireballs that burst on impact. | Shells (32%) |
| **Blood Brute** | 95 | Fast melee charger with heavy knockback. | Rockets (42%) |
| **Ash Tyrant** | 320 | Boss. Fires a 3-fireball fan — a 5-fireball fan below 45% HP — and slams in melee. A health bar appears once it notices you. | Cells (always) |

Demons wake when they **see** you, **hear** your gunfire, or take damage. They path toward you on a live flow field, check line-of-sight before firing, avoid lava, and push each other apart so packs fan out. Corpses stay where they fall.

---

## 🏭 The three sectors

| # | Sector | Demons | Theme | New toy |
|:-:|:---|:---:|:---|:---|
| 01 | **BLOODWORKS** | 14 | Weathered brick and torchlit stone | **Scattergun** |
| 02 | **FURNACE PITS** | 17 | Tech-metal foundry, glowing lava channels, first **Ash Tyrant** | **Vulcan** |
| 03 | **THE THRONE OF ASH** | 19 | Rune-carved flesh cathedral over an ash lake, two Tyrants | **Nova Lance** |

**Rules of the gate**

- Each cell is 4 m of floor, lava or wall. Lava slows you and burns 20 HP/s.
- Armor eats 55% of incoming damage until it's gone. Pickups refuse to be collected if they'd be wasted.
- **The exit gate stays sealed until every demon in the sector is dead.** It burns red while locked — green when the last one drops.
- Health, armor, weapons and ammo carry into the next sector. Dying restarts the sector from its entry snapshot; your death count sticks for the run stats.
- Clearing Sector 03 closes the run with a stats card: kills, time, accuracy, deaths.

<p align="center">
  <img src="docs/screenshots/victory.png" alt="HELLGATE Silenced — end-of-run stats screen" width="72%">
</p>

---

## ⚙️ How it's built

Everything is a handful of hand-written ES modules bundled by esbuild into a single classic script.

| Layer | What's inside |
|:---|:---|
| **Renderer** | Three.js `0.188`, WebGL, YXZ-look camera, fog per sector, capped pixel ratio and nearest-filtered textures for the chunky retro read. |
| **World** | ASCII maps → merged wall geometry with per-face UVs; floor/ceiling/lava planes; circle-vs-grid collision; a DDA grid raycaster for hitscan and line-of-sight; a Dijkstra flow field toward the player rebuilt ~4× a second and on cell change; animated lava + exit pad with pooled point lights. |
| **Textures** | 64×64 procedural pixel-art canvases (`textures.js`): brick, stone, tech panels, rune walls, flesh walls, floors, ceilings, animated lava, radial glows and shadows — all `THREE.CanvasTexture`, no image downloads. |
| **Sprites** | Every demon has `walkA`, `walkB`, `attack` frames and a flattened corpse, painted on small canvases (`sprites.js`) and drawn as camera-facing billboards with soft blob shadows. Pickups are 32×32 pixel icons with a hover-bob and a floor glow. |
| **Viewmodels** | Five 240×150 hand-coded gun paintings (`weaponart.js`) upscaled 3× to a 720×450 overlay canvas: idle bob, look-sway, recoil kick, raise animation, and per-weapon radial muzzle flashes. |
| **Audio** | A tiny synth engine (`audio.js`): **31 sound effects** built from oscillators, filtered noise and envelopes, plus a look-ahead **step sequencer** at 174–180 BPM playing distorted power-chord chugs, sub-bass stabs, kick, snare and hats. One pattern per sector; title/pause drop the filter and fade the gain. Unlocks on first click. |
| **FX** | Additive beam pool for tracers and the Nova Lance, a round-sprite particle pool for sparks / blood / embers / rocket smoke, a jagged blast-star sprite for explosions, screen shake, hurt vignette, lava wash, pickup flash. Lights are pooled at startup — zero shader recompiles mid-fight. |
| **UI** | Pure DOM/CSS overlay: DOOM-style status bar with primary slots `[1][2][3]` and secondary `[Q]`, big ammo counter, boss bar, kill feed, banner, pause / clear / dead / victory screens, responsive down to 1024 px. |

<details>
<summary><b>Project layout</b></summary>

```
HELLGATE/
├─ index.html              Page shell, HUD, menus
├─ styles.css              Status bar, screens, responsive rules
├─ server.mjs              Zero-dependency static server (port 5173)
├─ src/
│  ├─ main.js              Engine: input, player, weapons, AI, FX, HUD, flow, loop
│  ├─ world.js             Maps → geometry, collision, raycast DDA, flow field
│  ├─ levels.js            Three ASCII maps + per-sector metadata
│  ├─ textures.js          Procedural wall / floor / ceiling / lava / glow art
│  ├─ sprites.js           Procedural demon frames, corpses, pickup icons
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
<summary><b>Weapon tuning table</b></summary>

| Weapon | Type | Damage | Cycle | Ammo | Cap | Notes |
|:---|:---|---:|---:|:---|---:|:---|
| Ripper | Primary | 15 | 0.092 s | Bullets | 300 | Full-auto hitscan |
| Scattergun | Primary | 9 × 11 | 0.8 s | Shells | 80 | Semi-auto, 0.11 rad spread, 35–100% range falloff |
| Vulcan | Primary | 9 | 0.048 s | Bullets | 300 | Full-auto after 0.34 s spin-up |
| Thumper | Secondary | 115 | 0.9 s | Rockets | 40 | Semi-auto rocket, 4.3 m radius, 42% self-damage |
| Nova Lance | Secondary | 165 | 1.12 s | Cells | 120 | Semi-auto piercing hitscan, 60 m range |

Start of run: Ripper + 90 bullets, Thumper + 8 rockets.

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
__game.G                        // full game state (player, weapons, enemies, ammo…)
__game.fire_now('secondary')    // fire the secondary right now
__game.teleport(x, z)           // put the player somewhere
__game.set_look(yaw, pitch)     // aim
__game.alert_enemy(e)           // wake a demon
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
