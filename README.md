<p align="center">
  <img src="docs/banner.png" alt="HELLGATE — a fast-paced retro browser FPS. Rip. Cleanse. Survive." width="100%">
</p>

<p align="center">
  <a href="https://trenzen.github.io/HELLGATE/"><img alt="Play in browser" src="https://img.shields.io/badge/PLAY_IN_BROWSER-live-ff3b1f?style=for-the-badge&labelColor=1a0806&logo=googlechrome&logoColor=ffb03a"></a>
  <img alt="Three.js" src="https://img.shields.io/badge/THREE.JS-0.188-ffb03a?style=for-the-badge&labelColor=1a0806&logo=threedotjs&logoColor=ffffff">
  <img alt="WebGL" src="https://img.shields.io/badge/WEBGL-2.0-e8962a?style=for-the-badge&labelColor=1a0806">
  <img alt="Art generated in code" src="https://img.shields.io/badge/ART-100%25_GENERATED-d9c2a3?style=for-the-badge&labelColor=1a0806">
</p>

<p align="center">
  <b>Seven sectors. Endless waves. Pacts. A daily seed. One gate that eats souls — and everything behind it wants you dead.</b><br>
  <sub>An original, old-school browser FPS. No engine, no art pack, no build pipeline beyond one esbuild command —<br>every texture, demon, gun painting, level and particle is made in code at runtime. Recorded guns, voices and metal. Installable, plays offline.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/hive-matron.jpg" alt="The Hive Matron, a horned spider gatekeeper swollen with glowing eggs, in the Toxic Pit arena" width="49%">
  <img src="docs/screenshots/toxic-murals.jpg" alt="A burning sigil, a demon face and candles painted into the walls of the Toxic Pit" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/bone-warden.jpg" alt="The Bone Warden lands and its shockwave rolls out across the Bone Cathedral" width="49%">
  <img src="docs/screenshots/high-ground.jpg" alt="Demons holding a raised balcony and tower in the Furnace Pits, Hellbouncer in hand" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/void-seraph.jpg" alt="The Void Seraph, a six-winged gatekeeper, fills a sealed arena with rings of violet orbs" width="49%">
  <img src="docs/screenshots/tyrant-gate.jpg" alt="An enraged Ash Tyrant spins out spiral arms of fire in the gate arena" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/bloodworks.png" alt="Sector 01 — Bloodworks: Ripper firing at a Hell Grunt, wounded imp flagged [F] RIP, chain ×6 live" width="49%">
  <img src="docs/screenshots/furnace-pits.png" alt="Sector 02 — Furnace Pits: Vulcan chewing through a Cinder Imp beside the lava channel, pressure hot, chain ×12" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/throne-of-ash.png" alt="Sector 03 — The Throne of Ash: Nova Lance hitting the Ash Tyrant" width="49%">
  <img src="docs/screenshots/title.png" alt="HELLGATE title screen — mode picker, difficulty picker and best run" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/bone-cathedral.png" alt="Sector 04 — Bone Cathedral: skull-niche walls, bone ribs overhead, ivory floor" width="49%">
  <img src="docs/screenshots/toxic-pit.png" alt="Sector 05 — The Toxic Pit: containment vats, acid channels, grated floor" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/gilded-vault.png" alt="Sector 06 — The Gilded Vault: gold-and-obsidian walls, star-vault ceiling, marble floor" width="49%">
  <img src="docs/screenshots/abyss.png" alt="Sector 07 — The Abyss: obsidian and flesh walls, glass floor over plasma, void ceiling" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/pact.png" alt="Pact choice — three cards between Ascendant waves in Endless" width="49%">
  <img src="docs/screenshots/endless.png" alt="Endless mode — wave counter in place of the tithe, packs closing in" width="49%">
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

Pick a mode (**CAMPAIGN**, **ENDLESS**, **DAILY**) and a difficulty, click **ENTER THE HELLGATE** — or just press <kbd>Enter</kbd>. The browser captures your mouse. Hold left button to shoot, keep moving, and feed the gate its tithe.

- **Install it** — the page ships a web manifest and a service worker, so Chrome/Edge/Brave offer *Install HELLGATE* and it runs fully offline after first load.
- **Always up to date** — every build carries its own version, so a new release loads on your next visit, even within the 10 minutes GitHub lets browsers reuse the old page. No need to clear cookies or cache; your scores and settings stay.
- **Share a run** — `?seed=anything` pins an Endless run to a reproducible seed; `?daily=YYYYMMDD` opens that day's Daily Descent.
- **Gamepad** — plug in a controller and it just works (see Controls).

> **Hosting note:** `dist/game.js` is checked in, so the repo root is also a ready-to-serve static site — drop it on GitHub Pages, Netlify, Vercel or any static host and it just runs.

---

## 🔥 What is HELLGATE?

HELLGATE is a love letter to 1993-era rip-and-tear shooters, rebuilt for the browser from scratch. Not a clone, not a wrapper — an original setting, original demons, original art direction, and seven sectors generated in the browser with WebGL. The sound is real: recorded firearms, creature voices, dark ambience and metal, all public domain.

- **Fast.** 11.6 m/s strafe-and-shoot movement, a two-charge demon-dash, instant weapon swaps, zero reloads, zero stamina bars. Demons sprint at you — kill fast or get swarmed.
- **Dual-wield minded.** You always carry a **primary** (left mouse) and a **secondary** (right mouse). They have independent fire clocks, so you can weave bullets and rockets in the same breath.
- **Brutal.** **RIP** the wounded to heal, refill your dash and keep the chain alive. **Chain kills** to climb score tiers and trigger **OVERCHARGE**. Stall, and **Hell Pressure** overflows into a **SURGE**.
- **Never over.** The campaign is seven sectors and a throne. Beyond it: **Endless** — one arena, escalating waves, a boss every fifth and a **Pact** on the far side of it. **Daily Descent** — the same seeded run for everyone, every day. And **DEFY THE GATE** once per Endless run: pay half your score and the wave restarts under a two-second ward.
- **Alive.** Every hit throws blood, every blast leaves a shockwave, scorch and smoke, every kill leaves a stain. Ambient embers, spores, gold dust or void motes drift through each sector, themed to its palette.
- **Self-contained.** One HTML page, one bundled JS file, three local font files, two generated icon PNGs, and about 15 MB of sound that streams in while you play. **Zero image or model files.** Pull the plug on the internet and it still runs: the service worker keeps what you have loaded, and any sound it does not have falls back to a built-in synth.

<table>
<tr>
<td width="50%">

**Primary weapons**

| # | Weapon | What makes it itself |
|---|---|---|
| `1` | **Ripper** | Every hit tears. Nine in a row and the wound bursts. |
| `2` | **Scattergun** | 12 pellets and a shove. Kills up close come apart. |
| `3` | **Vulcan** | Spins up, runs hot, jams if you never let go. |
| `4` | **Railgun** | Hold to charge. A full charge goes through walls. |
| `5` | **Pyre** | A flamethrower. Sets demons and the floor alight. |

</td>
<td width="50%">

**Secondary weapons**

| Key | Weapon | What makes it itself |
|---|---|---|
| `Q` | **Thumper** | Arcing shells that kick the ground. Can hurt you. |
| `Q` | **Nova Lance** | A lance that leaves chained, exploding stars. |
| `Q` | **Hellbouncer** | Gains power with every bounce. |
| `Q` | **Sawmill** | Throws a saw blade that comes back. Catch it and the next one burns. |

</td>
</tr>
</table>

---

## 🆕 v8 — nobody leaves

- **The v4 halls are back** — rectangular rooms, two-lane halls that always loop, corner balconies, lava and pillars. A new map every run.
- **The hunt** — demons know where you are from the first second. A director keeps about five to nine of them on you, from in front and behind, and holds back a little when you are nearly dead.
- **Rooms that shut** — bars drop behind you and two or three waves come out of the walls. Kill everything and the doors open on supplies and score.
- **Keepers are people you knew** — each one was somebody. They speak when they rise, when you are losing and when they die, and the Grimoire fills in their story as you kill them.
- **Acts and ordeals** — a keeper fight has three acts. Between them it cannot be hurt and the room attacks instead: find the cold stone, go through the gap, burst every egg, stand still, jump the light. Live through it and the keeper goes down staggered. The hall stays changed.
- **The deal** — die to a keeper and you can get straight back up in front of it for half your score, or abandon the run.
- **Less waiting** — the gate takes half a second, and there is one screen between sectors. Pick a pact and you are falling again. Every other sector also offers a wager.
- **Dark, and quiet about it** — plain stone and brick, lit by torches, lava and your own gun. It goes out when something wants it to.
- **Real sound** — recorded guns, demons with their own voices, footsteps that know the floor. Each sector has a quiet layer and a fight layer, and the music moves between them.
- **Rally** — what you just lost shows beside your vitals for a few seconds. Hurt something before it fades and you take it back, about three times faster up close.
- **Controllers fixed** — drifting sticks find their own centre, a CALIBRATE button measures them, each stick has its own deadzone with a live view, and aim assist never moves the view unless you do.
- **Echoes** — somebody came down here before you. They stand in every sector, and the Grimoire keeps what they said.

## v6 — the Grimoire, new keepers, sins

- **The Grimoire** (`B`, or the title, pause and death screens) — an illustrated book of every gun, trait, demon, keeper, risk, pact, pickup and rule, with your kill counts.
- **Two new keepers** — the **Hive Matron** lays eggs you must burst; the **Iron Judge** hides behind a shield, hooks you in and drops guillotines. All five now have a rule of their own: tombs that mend the Warden, eyes that protect the Seraph, a burning floor under the Tyrant.
- **Keepers scale** with the sector, the difficulty and the guns you carry. From sector 5 they have two aspects. After 80 seconds they lose their temper. Keep losing and the next fight starts with it wounded (not on Nightmare).
- **Sins** — seven handicaps on the title screen that raise your score. One of them is **the Collector**, who cannot be killed.
- **Altars, wagers, mimics** — bleed for a gun or for fury, bet on yourself for the next sector, stay after the gate opens for more loot, and do not trust every crate. Die and your remnant keeps what you dropped.
- **Five difficulties**, each with its own rules (see below).
- **Controller screen** — five layouts, full remapping, sensitivity per axis, deadzone, curve, trigger point, aim assist, vibration, Xbox or PlayStation prompts, and menus you can drive from the pad.
- **New score** — a song per sector and per keeper, with verses, breakdowns, choruses, a choir and bells. Keeper songs climb a step with every phase.

## v5 — gatekeepers, rolled guns, omens

### Every sector ends in a boss fight

1. **Feed the gate.** Fill the tithe bar. If you run out of demons first, the gate takes what it got.
2. **Enter the gate hall** when you are ready: a marker shows the way. The doors seal behind you.
3. **Kill the gatekeeper.** It has a name, three phases you cannot skip, and an aspect from sector 2 on (**Molten**, **Brooding**, **Swift**, **Ironbound**).
4. **Stand in the open gate** for a second to descend. Step out and it lets go, so you can loot first.

- **Stagger** — damage fills the yellow bar under its health. When it is full the boss drops for 3 seconds and takes ×1.6 damage. RIP it then for a large hit and +30 HP. Bait its charge into a wall to fill a third of the bar.
- **Three of the five keepers** — **Ash Tyrant** (volleys, slams, charges, spirals), **Bone Warden** (leaps, quakes, bone cages, closing rings) and the flying **Void Seraph** (orb rings, a sweeping beam, blinks). Never the same one twice in a row; sector 7 is always the Seraph.
- **Marked ground** — a ring on the floor is where something is about to land.
- **Died in there?** You come back at the gate with the sector already paid, against the same boss.
- The arena resupplies ammo when you run low.

### Guns are rolled

- Every shot rolls ±18% damage, about 7% are **lucky** (×1.7), and automatics lose bite past 24 m. Damage numbers count up over each demon (can be turned off).
- Gatekeepers always drop a gun. Elites, breeds, lockdown caches and sector gun spots can too. **Tempered** guns have one trait, **Hellforged** two, **Relics** three, out of 13: burning, arcing, exploding, ricocheting, piercing, life-stealing, cluster rockets and more.
- Your first rolled version of a gun is picked up by walking over it. After that, press `R` (D-pad up) at a gun to swap.

### No two descents alike

- **Four floor plans** (halls, warren, galleries, chambers), shaped rooms, alcoves, and new wall and lava colours each run.
- **Sector themes** — The Horde, The Pack, Choir of Cinders, The Butchers, Storm Front.
- **Omens** from sector 2 — Blood Moon, Blackout, Weightless, Powder Keg, Swarm, Golden Hour, Falling Sky. Each bends one rule.
- **Breeds** — Marksman (red aiming line), Scrapper, Triad Imp, Mortar Imp, Leaper Brute, Cinder Hound, Tempest Wisp. Every demon also varies in size, health and speed.
- **Pacts in the campaign** — one after each gatekeeper. Four new: Executioner, Kindling, Plated, Scavenger.
- **Jump pads** throw you onto the high ground.
- **Glow and screen effects** (can be turned off), bullet holes, heated barrels, and guns lit by their own fire.

## v3 — procedural descent

- **Procedural sectors** — every campaign sector is regenerated from the run seed: rectangular halls joined by L-corridors and loops, quadrant lava pools, wall pillars, accent walls, and props placed by role. Same seed, same map; a new run rolls new maps.
- **Spawns from every angle** — enemies are seeded round-robin across rooms; packs follow three lane flow fields (direct / left flank / right flank) instead of one conga line, and separate instead of stacking.
- **Flying Storm Wisps** — from sector 2 on, hover at ~2.75 m, orbit at range, strafe and fire cyan bolts. They cannot be reached by ground-level spray.
- **Bosses** — every sector has its gatekeeper; sectors 5, 6 and 7 add 1, 2 and 3 lesser bosses roaming the halls.
- **Tighter combat loop** — bigger demon HP pools (+ sector scaling 6%/sector), user-configured F RIP finisher (bar threshold nearly doubled), vents birth faster and in batches (capped), the lockdown seal fires up to twice per sector, and drop pity guarantees ammo after 6 dry kills and health after 9 when hurt.
- **Per-gun ammo** — Ripper rounds, Vulcan belts, shells, rockets and cells are separate pools with their own pickups (belt crates, orange).
- **HUD legibility** — the weapon sits low-right and smaller, the reticle is a thin dot with four short ticks, and the exit gate is red while sealed and green when open. Endless never shows a descend button.
- **Controls** — `F` is RIP; RMB is secondary only; settings add gamepad look sensitivity, radial deadzone and Y-invert (mouse + pad).

### High ground and gun feel

- **Raised ground** — halls grow corner balconies, half steps and towers. Walk up a half step, jump or dash onto a ledge, jump from a ledge onto a tower. Demons vault up after you; shots, blasts and shockwaves respect the height.
- **Headshots** — single-shot guns deal ×1.5 to the head (Railgun ×2). Yellow mark = headshot, red cross = kill.
- **Aim** — recoil moves your aim in a fixed pattern you can learn, and the crosshair opens as held fire spreads. Tap for accuracy.
- **Placed sound** — demons, blasts and shots pan left and right, and are muffled when behind you.
- **Fair starts** — you enter every sector with at least 50 HP, and retry with at least 75 HP and some ammo. Demons hit softer in sectors 1 (×0.75) and 2 (×0.88).

## 🩸 The gate hungers

The old game wanted every demon dead before the exit opened. Now the gate only asks for **tithe** — and rewards you for hunting it without breaking stride.

### Tithe

Every demon pays tithe when it dies: Grunt / Imp / Hellhound **1**, Brute **2**, Tyrant / Warden **5**, any hellbound elite **×2**. When the bar fills (about 72% of the sector's total tithe) the gatekeeper can be called, and the rest of the pack is still hunting you. The HUD shows `TITHE x / need` top-right; the gate burns red while sealed, gold when paid, and green once its keeper is dead.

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
| **10** | **ARM** — +24 Ripper rounds, +30 Vulcan belt, +6 shells, +3 rockets, +3 cells |
| **15** | **OVERCHARGE** — 6 s of ~1.5× primary fire rate, **free primary ammo**, +12% move speed, gold tracers, loose pickups drift toward you |
| **25** | **GATE'S FAVOR** — 8 s of Overcharge at ×3 score |

Kill bonuses stack on top of the tier multiplier (each shown as a floating tag):

| Bonus | Condition |
|---|---|
| **RIP +50%** | Killed with a rip execution |
| **DASH-KILL +30%** | Kill while dashing |
| **AERIAL +25%** | Kill while airborne |
| **HEADSHOT +25%** | Killing hit to the head |
| **MULTIKILL +50%** | 2+ kills within 0.45 s (stacks per kill) |
| **LONGSHOT +25%** | Gun kill past 22 m |
| **BARREL KILL +75%** | Killed by an explosive barrel |
| **LAVA KILL +75%** | Burned to death in lava |
| **VOLATILE +75%** | Caught in a volatile imp's death burst |
| **Hellbound +100%** | Elite demons pay double score and double tithe |

### RIP — `F` or middle mouse

A short lunge, 3.6 m reach, 0.7 s cooldown, 50° cone (point-blank always snaps).

- **Wounded target** (Grunt/Imp ≤ 48% HP, Brute ≤ 44%, Tyrant / Warden ≤ 24%, Hound ≤ 52%, Wisp ≤ 50%) — **EXECUTE**: instant kill, heal +10 HP (+18 Brute, +24 Tyrant), guaranteed ammo drop, +1 chain (and a fresh 2.4 s window even from zero), both dash charges refilled, 0.3 s invulnerability, 0.11 s hitstop + 0.2 s slow-motion, `RIP +50%` score.
- **Healthy target** — **SHOVE**: 20 damage, 2.4 m knockback (Tyrant resists), cancels attack wind-ups, short cooldown lock. Shove a demon into lava or a barrel for bonus score. Shove-kills still count.
- A `[F] RIP` prompt pulses under the crosshair whenever a valid execution is in reach and off cooldown. RIP-killing a volatile imp **defuses** it.

### Dash

Two charges (pips in the status bar), 1.5 s recharge each, starting full. The dash lasts 0.16 s with **invulnerability frames** and a FOV kick. Kills shave 0.4 s off the recharge; a RIP refills both charges.

### Hell pressure

A 0–100 gauge that climbs at 1.6/s (scaled by difficulty). Kills vent it — Grunt / Imp −7, Wisp −6, Hellhound −4, Brute −12, Tyrant / Warden −25, Hell vent −10. At 100 it **SURGES**: a horn, pressure resets to 50, and a pack of 4–6 demons (grunts, imps, hellhounds, often a hellbound elite) tears in out of sight. Stay aggressive and it stays low; camp and it buries you.

### Difficulty

Picked on the title screen. **NIGHTMARE unlocks after your first cleared run** (any difficulty).

| Difficulty | Demon damage | Demon speed | Attack cooldown | Pressure rate | Elite chance | Pickup yield | Score |
|---|---:|---:|---:|---:|---:|---:|---:|
| **GRUNT** | ×0.65 | ×0.90 | ×1.15 | ×0.75 | 10% | ×1.25 | ×0.8 |
| **SLAYER** | ×1.12 | ×1.04 | ×0.94 | ×1.12 | 28% | ×1.00 | ×1.0 |
| **BERSERK** | ×2.10 | ×1.14 | ×0.85 | ×1.30 | 25% | ×0.60 | ×1.4 |
| **IRON SOUL** | ×1.12 | ×1.04 | ×0.94 | ×1.12 | 28% | ×1.00 | ×1.8 |
| **NIGHTMARE** | ×1.40 | ×1.08 | ×0.80 | ×1.40 | 40% | ×0.75 | ×2.0 |

**Berserk**: you deal 70% more, and every kill returns 4 vitals. **Iron Soul**: Slayer with one life. **Nightmare**: keepers have 35% more health and some demons get back up. Keepers have 35% less health on Grunt.

### Score & rank

Score per kill = base (`Grunt 100`, `Imp 120`, `Hellhound 200`, `Brute 300`, `Tyrant 800`, `Warden 850`, elites ×2) × chain tier × (1 + bonuses) × difficulty. Sector clears show score against par and a rank badge; the end-of-run card does the same across all seven sectors. Best score and rank for each difficulty are saved in `localStorage` and shown on the title screen.

| Rank | % of par |
|---|---:|
| **S** | 100%+ |
| **A** | 78%+ |
| **B** | 58%+ |
| **C** | 40%+ |
| **D** | below 40% |

Par: Sector 01 — **5,200** · Sector 02 — **6,800** · Sector 03 — **8,600** · Sector 04 — **10,400** · Sector 05 — **11,800** · Sector 06 — **13,200** · Sector 07 — **14,600** · Run — **70,600**.

---

## ♾️ The gate never closes

### Endless

No exit, no tithe, no descend button. One procedural arena per seed, waves that never stop coming. The HUD swaps the tithe readout for `WAVE n` and `SLAIN k/total` counts the current wave.

- **Wave size** — `6 + 1.4·(n−1)` demons, clamped 6–22. A 2.5 s breather separates waves; spawns land 9–22 m away, out of sight where the map allows.
- **Composition** — wave 1 is Grunts, waking one by one and coming to you. Wave 2+ adds **Hellhounds** (~25%) and **Storm Wisps** (~10%, flyers), wave 3+ adds **Brutes** (~1/8) and ~20% **volatile imps**.
- **Ascendant waves** — every 5th wave: 1 boss for wave 5 (the first is a named keeper; all five take turns), +1 boss every 5 waves after (wave 10 = 2, 15 = 3, 20+ = 4), with Imps and Brutes as escorts, plus Grunts/Hounds/Wisps to fill. Breaking an Ascendant opens the **Pact** choice.
- **Scaling** — demon HP `×min(1 + 0.04·(n−1), 2.4)`, speed `×min(1 + 0.012·(n−1), 1.15)`, damage `×min(1 + 0.018·(n−1), 1.35)`. Elite chance `diff.elite + 0.015·(n−1)`, capped 55%; at least one elite from wave 6.
- **Score** — kill score `× (1 + 0.12·(n−1)) × chain × bonuses × difficulty`; each cleared wave pays `+40·n`.
- **Drops** — an ammo crate at your feet after every wave; every 4th wave also drops armour and a big medkit. **Scattergun** drops after wave 2, **Hellbouncer** after wave 3, **Vulcan** after wave 4, **Nova Lance** after wave 6, **Railgun** after wave 8. You start with Ripper + Thumper.
- **Rank** — by waves cleared: **S** 20+ · **A** 14+ · **B** 9+ · **C** 5+ · **D** otherwise.
- **DEFY THE GATE** — once per run, on death: pay half your score to restart the current wave with full vitals, 2 s invulnerability and the wave reset. The button disappears after use.
- **Personal best toast** — passing your Hall-of-Ash Endless best mid-run announces it.

### Pacts

After every Ascendant wave the game pauses on three cards; pick one with a click or `1` / `2` / `3`. Pacts stack for the rest of the run and never repeat. The campaign offers one after each gatekeeper. Fourteen in the pool:

| Pact | Effect |
|:---|:---|
| **HOT BLOOD** | +25% primary fire rate. Armor absorbs 40% instead of 55%. |
| **BUTCHER** | RIP range +1.4 m, cooldown −35%, execution heal +50%. |
| **GLASS** | +35% damage dealt. +30% damage taken. |
| **GREED** | Score ×1.35. Pickups give 25% less. |
| **HELLFIRE** | Barrel and volatile bursts: +60% damage, +30% radius. |
| **TRIPLE STEP** | +1 dash charge (a third pip appears). Dash recharge −20%. |
| **LEECH** | 4% of gun damage heals you, capped at 3 HP/s. |
| **SECOND WIND** | First lethal hit each sector or wave leaves you at 1 HP with 1 s invulnerability. |
| **SWARM** | Ripper and Vulcan rounds pierce one extra demon. |
| **EXECUTIONER** | +35% damage to staggered bosses and to demons below a third of their health. |
| **KINDLING** | Headshot kills burst into flame and set nearby demons alight. |
| **PLATED** | Start every sector or wave with at least 40 armor. Bosses hit 15% softer. |
| **SCAVENGER** | Demons drop guns twice as often, and a new gun fills its ammo. |
| **COOL HEAD** | Overcharge lasts +2.5 s. Chain window +0.4 s. |

### Daily Descent

Endless, seeded by the UTC date (`YYYYMMDD`, mulberry32), fixed to **SLAYER**, one scored attempt banked per day. The title screen shows today's seed, your streak, and whether today is already banked. The death screen offers **COPY RESULT**, which copies a single line:

```
HELLGATE DAILY 2026-12-29 · Wave 7 · 18450 pts · C · seed 20261229
```

The same code with `?seed=anything` gives a shareable Endless seed; `?daily=YYYYMMDD` opens any day's run.

### Hall of Ash

Local top-5 leaderboards per mode (Campaign, Endless, Daily) live in `localStorage` and are shown in the title screen's **HALL OF ASH** panel, with a WIPE button. Campaign entries are saved on victory; Endless and Daily on death or abandon.

### Anytime flow

- <kbd>Enter</kbd> starts the selected mode from the title, descends on sector clear, retries on death, restarts on victory.
- <kbd>R</kbd> on the death screen retries immediately.
- Endless retry starts a fresh run; campaign retry restores the sector entry snapshot, or puts you back at the gate if its keeper killed you.

---

## 🕹 Controls

| Input | Action |
|:---|:---|
| `W` `A` `S` `D` | Move |
| Mouse | Look (pointer-locked) |
| **Left mouse** | Fire **primary** — hold for full-auto on Ripper / Vulcan |
| **Right mouse** | Fire **secondary** |
| `1` – `5` | Equip primary: Ripper / Scattergun / Vulcan / Railgun / Pyre |
| `B` | Open the Grimoire |
| `Q` or mouse wheel | Cycle owned secondary weapons |
| **`F`** (or `E`) / **middle mouse** | **RIP** — execute the wounded, shove the rest |
| `Shift` | **Demon-dash** — two charges, dodges damage while dashing |
| `Space` | Jump |
| `M` | Mute / unmute all audio |
| `Esc` | Pause — release mouse, restart sector, settings, abandon run |
| `Enter` | Start from title · next sector on clear · retry on death · restart on victory |
| `R` | Take the rolled gun you are standing at · retry from the death screen |
| `1` `2` `3` (Pact screen) | Pick a Pact card |

**Gamepad** — default layout. Four more (Bumper Jumper, Tactical, Old Hellgate, Southpaw) and full remapping are under **CONTROLLER**:

| Pad (Xbox / PlayStation) | Action |
|:---|:---|
| Left stick / right stick | Move / look |
| RT / R2 | Fire primary |
| LT / L2 | Fire secondary |
| A / Cross | Jump · confirm in menus |
| B / Circle | Dash · back in menus |
| X / Square | RIP |
| Y / Triangle | Next secondary |
| LB, RB / L1, R1 | Previous / next primary |
| D-pad up | Take a gun · use an altar |
| View / Share | Grimoire |
| Menu / Options | Pause |

Sensitivity, music and SFX volume, **screen shake** (0–150%) and **field of view** (65–110°) live on both the title screen and the pause menu and persist in `localStorage`. Every keyboard and mouse action above can be rebound in the same panel; on-screen prompts follow your bindings.
Append `?nolock=1` to the URL to play without pointer lock (relative mouse-look; used for automated tests).

`?perf=1` shows frame rate, script time and draw calls. `scripts/bot.js` is a balance bot; its header says how to run it. The offline service worker is off on localhost so edits always show; add `?sw` to test it.

---

## 👹 Bestiary

| Demon | HP | Tithe | Score | What it does | Drops |
|:---|---:|---:|---:|:---|:---|
| **Hell Grunt** | 42 | 1 | 100 | Hitscan rifleman. Keeps its distance, strafes, fires bursts. | Bullets (30%) |
| **Cinder Imp** | 68 | 1 | 120 | Lobs dodgeable fireballs that burst on impact. | Shells (32%) |
| **Hellhound** | 46 | 1 | 200 | Zig-zag flanker. Weaves in, then commits to a straight 12 m/s sprint and bites. | Bullets (18%) |
| **Blood Brute** | 112 | 2 | 300 | Fast melee charger with heavy knockback. Lunges harder if you backpedal through a dash. | Rockets (42%) |
| **Ash Tyrant** | 360 | 5 | 800 | Boss. Fires a 3-fireball fan — a 5-fireball fan below 45% HP — and slams in melee. A health bar appears once it notices you. | Cells + big medkit |
| **Bone Warden** | 330 | 5 | 850 | Boss. Leaps at where you are heading, then the landing sends out a ground shockwave: jump it, dash through it or fight from high ground. Also throws a low fan of bone shards. Leaps twice in a row when enraged. | Cells + big medkit |
| **Hive Matron** | – | – | 900 | Gatekeeper only. Spits acid, burrows, and lays eggs that hatch hounds. | Cells + big medkit |
| **Iron Judge** | – | – | 950 | Gatekeeper only. Shielded from the front. Hooks, guillotines, verdicts. | Cells + big medkit |
| **Void Seraph** | – | – | 900 | Gatekeeper only. Flies, throws rings of orbs, sweeps a waist-high beam and blinks around you. | Cells + big medkit |

Gatekeepers have far more health than the lesser bosses above: roughly 1,300 to 1,550 in sector 1, and more with every sector and every gun you own.

**Variants**

- **Hellbound elite** — any non-boss rolled per sector (chance set by difficulty): 1.55× HP, 1.18× speed, a pulsing gold-red aura, 2× tithe, 2× score, extra drops. Worth hunting; hurts if ignored.
- **Cursed elite** — from sector 3 (Endless wave 6), about 40% of elites carry one trait. **Ironhide** halves bullet damage: use blasts or RIP. **Blinking** side-steps when hit. **Frenzied** speeds up below half health. Worth ×1.5 score.
- **Volatile imp** — about 15% of imps. A burning ember core, a faster fireball lobber. On death it leaves a 0.36 s fuse and bursts for 44 damage in 3.3 m (hurts you too). RIP it to defuse, or kill it at range and let it soften the pack. Volatile kills earn `+75%`.

Demons wake when they **see** you, **hear** your gunfire, or take damage. They path toward you on a live flow field, check line-of-sight before firing, avoid lava, and push each other apart so packs fan out. Corpses stay where they fall — **and demons that get knocked into lava burn at 30 HP/s**.

---

## 🏭 The seven sectors

| # | Sector | Demons | Barrels | Vents | Theme | Mood | New toy | Par |
|:-:|:---|:---:|:---:|:---:|:---|:---|:---|---:|
| 01 | **BLOODWORKS** | 14 | 9 | 4 | Weathered brick and torchlit stone | ember | **Scattergun**, **Nova Lance** | 5,200 |
| 02 | **FURNACE PITS** | 17 | 10 | 4 | Tech-metal foundry, glowing lava channels, one boss | ember | **Vulcan** | 6,800 |
| 03 | **THE THRONE OF ASH** | 19 | 12 | 4 | Rune-carved flesh cathedral over an ash lake, one boss | ash | — | 8,600 |
| 04 | **BONE CATHEDRAL** | 16 | 7 | 5 | Skull-niche walls, bone-rib vaults, ivory floor, acid fonts, the **Bone Warden** | dust | **Railgun** | 10,400 |
| 05 | **THE TOXIC PIT** | 19 | 7 | 5 | Containment vats, acid channels, grated catwalks, spore haze, two bosses | spore | **Hellbouncer** | 11,800 |
| 06 | **THE GILDED VAULT** | 19 | 9 | 5 | Gold-and-obsidian walls, star-vault ceiling, marble floor, three bosses | gold | — | 13,200 |
| 07 | **THE ABYSS** | 20 | 8 | 6 | Obsidian and flesh, glass floor over plasma, void ceiling, four bosses | void | — | 14,600 |

Each sector carries its own palette: wall, floor and ceiling textures, fog and light colours, animated lava variant (classic lava on 01–03, acid on 04–05, blue-white plasma on 06–07), ambient particle mood and its own music track.

Every sector has a **room that shuts** (two from sector 2 on). Walk in and bars drop over every door until you have killed two or three waves. Clear it for supplies and score.

**Field props**

- **Explosive barrels** — 16 HP, 4.0 m blast, 90 damage to demons (30 to you), 0.1 s chain reaction between neighbors. Walls stop the blast. Shoot, shove demons into them, or RIP a barrel-adjacent demon to avoid the blast.
- **Hell vents** — organic spawners, 100 HP. Birth a Grunt or Imp about every 2.7 s, up to 5 alive from that vent. After its first 6 births a vent runs four times slower. Destroying one pays 2 tithe, vents pressure, drops a guaranteed ammo crate and **+300 score**. Lava cooks them too.

**Rules of the gate**

- Each cell is 4 m of floor, lava or wall. Lava slows you and burns 20 HP/s; demons burn at 30 HP/s in it.
- Armor eats 55% of incoming damage until it's gone. Pickups refuse to be collected if they'd be wasted. Pickup amounts scale with difficulty.
- **The exit gate opens when the sector's tithe is paid** — not when the last demon falls. Remaining demons keep hunting; the gate stays green once open.
- Health, armor, weapons and ammo carry into the next sector. Dying restarts the sector from its entry snapshot (with 1.5 s of grace); your death count sticks for the run stats.
- Clearing Sector 07 closes the run with a score, rank, chain, RIP count and the rest of the stat sheet — and files it in the Hall of Ash.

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
| **Textures** | 64×64 procedural pixel-art canvases (`textures.js`): brick, stone, tech panels, rune walls, flesh walls, bone, toxic, gold, obsidian, floors (ivory, grate, marble, glass), ceilings (ribs, toxic, star, void), three animated lava variants (lava, acid, plasma), radial glows and shadows — all `THREE.CanvasTexture`, no image downloads. |
| **Sprites** | Every demon has `walkA`, `walkB`, `attack` frames and a flattened corpse, painted on small canvases (`sprites.js`) and drawn as camera-facing billboards with soft blob shadows — including the four-legged hellhound. Barrels and hell vents are painted at runtime the same way. Pickups are 32×32 pixel icons with a hover-bob and a floor glow. |
| **Viewmodels** | Seven 240×150 hand-coded gun paintings (`weaponart.js`) upscaled 3× to a 720×450 overlay canvas: idle bob, look-sway, recoil kick, raise animation, and per-weapon radial muzzle flashes. |
| **Audio** | Recordings first (`samples.js`): about 150 short sounds in one file, plus ambience, fight and keeper loops crossfaded by how tense the moment is, with an echo sized to the level. Under them sits a synth engine (`audio.js`): **45+ sound effects** built from oscillators, filtered noise and envelopes, plus a look-ahead **step sequencer** playing distorted power-chord chugs, sub-bass stabs, kick, snare and hats across **six sector tracks** (174–194 BPM). The music filter and gain track combat **heat** (chain length + pressure + Overcharge). Unlocks on first click. |
| **FX** | `vfx.js`: additive and smoke GPU point pools for embers, blood sprays, sparks, debris and dust; shock rings on dash, explosions, RIP and wave spawns; hit flashes on demons; floor decals for blood, scorch and cracks; per-sector ambient motes (ember / dust / ash / spore / gold / void). On top of the original additive beam pool (tracers, Nova Lance), blast-star sprite, screen shake, hurt vignette, lava wash, pickup flash, hitstop, execution slow-mo, floating score popups, Overcharge edge glow and heartbeat vignette. Lights are pooled at startup — zero shader recompiles mid-fight. |
| **Packs & modes** | `rng.js`: mulberry32 seeded streams, daily date seeds. Title mode picker (Campaign / Endless / Daily), wave director, Pact cards, Hall of Ash leaderboards, gamepad polling, `manifest.webmanifest` + `sw.js` service worker (network-first, cache named after the build version), generated PNG icons. |
| **UI** | Pure DOM/CSS overlay: DOOM-style status bar with primary slots `[1][2][3][4]`, secondary `[Q]`, vitals, armor, dash pips and big ammo counter; tithe bar, Hell Pressure gauge, score, chain readout with drain timer, RIP prompt, Overcharge badge, boss bar, kill feed, banner, title difficulty picker with saved bests, pause / clear / dead / victory screens, responsive down to 1024 px. |

<details>
<summary><b>Project layout</b></summary>

```
HELLGATE/
├─ index.html              Page shell, HUD, menus, mode picker, Pact + Hall panels
├─ styles.css              Status bar, screens, responsive rules
├─ server.mjs              Zero-dependency static server (port 5173)
├─ manifest.webmanifest    Installable PWA manifest
├─ sw.js                   Service worker (offline play, version stamped by the build)
├─ src/
│  ├─ main.js              Engine: input, player, weapons, AI, props, scoring, modes, HUD, flow, loop
│  ├─ vfx.js               Particle pools, shock rings, hit flashes, decals, ambient motes
│  ├─ rng.js               Seeded RNG + daily date seeds
│  ├─ world.js             Maps → geometry, collision, raycast DDA, flow field, palettes, prop spawns
│  ├─ gen.js               Seeded sector generator: raised ground, lava, gate, demons, prop placement
│  ├─ director.js          The hunt: who comes next, how many, from where. Also the rooms that shut
│  ├─ boss.js              Keepers: intros, acts, ordeals, attacks
│  ├─ lore.js              Who the keepers were, echoes, last words, sector intros, the ending
│  ├─ levels.js            Seven ASCII maps + per-sector metadata, mood, music, par
│  ├─ textures.js          Procedural wall / floor / ceiling / lava / glow art
│  ├─ sprites.js           Procedural demon frames (incl. hellhound), corpses, pickup icons
│  ├─ weaponart.js         Procedural first-person weapon viewmodels
│  ├─ samples.js, bank.js  Recorded sounds and music, and where each one sits in the pack
│  └─ audio.js, score.js   Synth voices and songs, used when a recording is missing
├─ scripts/
│  ├─ build.mjs            esbuild bundle → dist/game.js, stamps the version
│  ├─ make-icons.mjs       Renders icon SVG → 192 / 512 PNG (pure Node, no deps)
│  ├─ validate-gen.mjs     Checks thousands of generated maps
│  ├─ bot.js               Balance bot (dev only)
│  └─ validate-levels.mjs  Map rectangularity + reachability checks
├─ assets/audio/           Recorded sounds and music (CC0), with CREDITS.md
├─ assets/fonts/           Anton, Black Ops One, Press Start 2P (OFL)
├─ assets/icons/           icon.svg + generated icon-192.png / icon-512.png
├─ docs/                   Banner + real in-engine screenshots
└─ dist/game.js            Built bundle
```

</details>

<details>
<summary><b>Tuning tables</b></summary>

**Weapons**

| Weapon | Type | Damage | Cycle | Ammo | Cap | Notes |
|:---|:---|---:|---:|:---|---:|:---|
| Ripper | Primary | 15 | 0.092 s | Rip rounds | 180 | Full-auto hitscan, headshot ×1.5 |
| Scattergun | Primary | 9 × 11 | 0.8 s | Shells | 80 | Semi-auto, 0.105 rad spread, 35–100% range falloff |
| Vulcan | Primary | 9 | 0.048 s | Vulcan belt | 300 | Full-auto after 0.34 s spin-up, headshot ×1.5 |
| Railgun | Primary | 90 | 1.0 s | Slugs | 30 | Semi-auto, pierces up to 7 demons, headshot ×2, 90 m range |
| Thumper | Secondary | 115 | 0.9 s | Rockets | 40 | Semi-auto rocket, 4.3 m radius, 42% self-damage |
| Nova Lance | Secondary | 165 | 1.12 s | Cells | 120 | Semi-auto piercing hitscan, 60 m range (rakes barrels and vents along the path) |
| Hellbouncer | Secondary | 95 | 0.62 s | Rockets | 40 | Bouncing grenade, 4.0 m radius, 1.6 s fuse or on contact |

Start of run: Ripper + 90 rounds, Thumper + 8 rockets.

**Movement & defense**

| Stat | Value |
|:---|---:|
| Run speed | 11.6 m/s (×0.7 in lava, ×1.12 during Overcharge) |
| Dash | 34 m/s for 0.16 s, 2 charges, 1.5 s recharge, 0.16 s invulnerability, +8° FOV kick |
| Kill recharge shave | −0.4 s |
| RIP | 3.6 m range, 50° cone, 0.7 s cooldown, 0.22–0.30 s invulnerability, +10 HP execution heal (Brute +18, Tyrant +24) |
| Player vitals / armor | 100 / 100, armor absorbs 55% |
| Overcharge | 6 s (8 s for Gate's Favor), ×0.65 primary cycle (~1.5× fire rate), free primary ammo, +12% speed |

**Props & hazards**

| Thing | Value |
|:---|---:|
| Explosive barrel | 16 HP, 4.0 m radius, 90 demon damage, 30 player damage, 0.1 s chain fuse |
| Hell vent | 100 HP, births Grunt/Imp every 4 s (slower once it is spent), max 3 alive from that vent, and none while enough demons are on you, 2 tithe + ammo crate + 300 score on destruction |
| Rooms that shut | 2 waves in sector 1, 3 after that. The doors open by themselves after 60 s |
| Volatile imp burst | 44 damage, 3.3 m radius, 0.36 s fuse |
| Lava | 20 HP/s to player, 30 HP/s to demons, barrels, vents |

</details>

<details>
<summary><b>Dev & debug hook</b></summary>

```bash
npm run build      # bundle src/main.js → dist/game.js and stamp the version (run before every push)
npm run watch      # rebuild on change
npm run dev        # build + serve on http://localhost:5173
npm start          # serve only
npm run validate   # sanity-check all seven maps
npm run icons      # regenerate assets/icons/icon-192.png + icon-512.png from the SVG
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
__game.set_mode('endless')      // switch title mode: campaign | endless | daily
__game.begin_wave(5)            // start an Endless wave directly
__game.choose_pact(0)           // take the first offered Pact
__game.defy_gate()              // pay half score and restart the wave
__game.share_line()             // the shareable result string
__game.load_hall()              // Hall of Ash contents
__game.vfx                      // the particle / decal system
```

</details>

---

## 📜 Credits & license

- **Design, code, art** — built as an original project. HELLGATE is not affiliated with or endorsed by id Software; it just wears its love of classic fast-paced shooters on its sleeve.
- **Sound and music** — public domain (CC0) recordings from OpenGameArt. Every work and author is listed in [assets/audio/CREDITS.md](assets/audio/CREDITS.md).
- **Runtime** — [Three.js](https://threejs.org/) (MIT), bundled with [esbuild](https://esbuild.github.io/) (MIT).
- **Fonts** — Anton, Black Ops One and Press Start 2P, self-hosted under the SIL Open Font License.
- **Screenshots** in `docs/screenshots/` are real frames captured from the game.

<p align="center"><sub>Rip. Cleanse. Survive. — <b>HELLGATE</b></sub></p>
