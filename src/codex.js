// THE GRIMOIRE: what everything is, what it does to you, and what to do about it. Pictures are the game's own art.
import { RARITY, TRAITS, fire_kind } from './guns.js';
import { SINS, ALTARS, WAGERS } from './risk.js';

const DEMONS = {
  grunt: ['Dead marines who kept their rifles.', 'Fires in short bursts at range. Weak up close.', 'Headshots. One RIP and he is a medkit.'],
  imp: ['Thin, quick and always throwing something.', 'Lobs fireballs you can sidestep. Glowing ones explode when they die.', 'Shoot glowing imps while they stand near friends.'],
  brute: ['A wall of meat with horns.', 'Charges in a straight line and slams the ground.', 'Dash sideways, then use anything heavy. Bullets take a while.'],
  hound: ['Runs in packs. Bites ankles.', 'Weaves toward you, then leaps in a straight sprint.', 'The Scattergun was made for this.'],
  wisp: ['A lost soul with a grudge.', 'Floats over cover and spits at you from above.', 'Hitscan it. Rockets are too slow.'],
};
const KEEP = {
  tyrant: ['The first keeper most souls meet, and the last.', 'Heats the hall floor in rows. Charges along the red line. Meteors fall where you are going.', 'Stand on the dark floor. Bait the charge into a wall: the crash fills its stagger bar.'],
  warden: ['It buries everyone it kills, and it is very tidy.', 'Raises tombs. Each one standing takes a fifth off your damage and mends it. Leaps, quakes, and cages you in bone.', 'Break the tombs first. Jump the shockwaves.'],
  matron: ['Mother of the hounds.', 'Lays eggs that hatch in six seconds. Spits standing acid. Burrows and comes up under you.', 'Burst the eggs. When she dives, keep moving and do not stop on the ring.'],
  judge: ['It weighs you, and the scale is broken.', 'Its shield stops shots from the front. Hooks you on a chain. Drops blades in rows.', 'It turns slowly: run around it. Blasts and fire ignore the shield.'],
  seraph: ['What waits at the bottom.', 'Cannot be hurt while its eyes are open. Sweeps a beam at waist height.', 'Shoot out the eyes, then unload. Jump or dash through the beam.'],
};
const ORDEAL = {
  tyrant: 'The whole floor burns except a few cold blue stones. Get to one before the glow turns white.', warden: 'Rows of the dead cross the hall. Every row has one gap. Go through it.', matron: 'She goes under and leaves a hall full of eggs. Burst them all before they hatch.',
  judge: 'Blades fall while it is quiet. When the bell rings, stop dead until it lets go.', seraph: 'The lights go out and its gaze turns round the hall like a lighthouse, then turns back. Jump it.',
};
const GUNS = {
  ripper: ['Tears a little with every hit. Nine tears in a row and the wound bursts.', 'Stay on one target. Switching resets the tears.'],
  scattergun: ['Twelve burning pellets and a shove. Bodies fly.', 'Get close. In the air, the kick throws you the other way: shoot the floor to jump higher.'],
  vulcan: ['Starts slow, ends as a solid line of lead. Overheats after five seconds.', 'Above two thirds heat its rounds set demons alight. Let go before it cooks.'],
  railgun: ['Hold to charge, release to fire. A tap does a third of the damage.', 'A full charge goes through every demon and up to two walls.'],
  pyre: ['A wall of fire eleven metres long. The floor keeps burning.', 'Ignores shields. Sweep it across a doorway and let them walk in.'],
  thumper: ['A heavy shell in a high arc. The ground jumps where it lands.', 'Aim above far targets. Everything it lifts is helpless for half a second.'],
  nova: ['A beam that pierces the room, then the line it drew explodes star by star.', 'Fire down a corridor, along the crowd instead of across it.'],
  bouncer: ['A grinning coal that hits harder with every bounce, and skips from demon to demon.', 'Throw it at a wall first.'],
  sawmill: ['A saw that cuts through bodies, skips off walls and flies home.', 'Catch it and the next throw burns for 60% more. Miss it for long and it drops: go and get it.'],
};
const PICK = [['medkit', 'MEDKIT', '+25 vitals.'], ['medkit_big', 'VITAL CACHE', '+50 vitals.'], ['armor', 'ARMOR', '+50 armor. Takes about half of every hit.'], ['ammo', 'RIP ROUNDS', 'Feeds the Ripper.'], ['shells', 'SHELLS', 'Feeds the Scattergun.'], ['belt', 'BELT', 'Feeds the Vulcan.'], ['slugs', 'SLUGS', 'Feeds the Railgun.'], ['fuel', 'FUEL', 'Feeds the Pyre.'], ['rockets', 'ROCKETS', 'Feeds the Thumper and the Hellbouncer.'], ['cells', 'CELLS', 'Feeds the Nova Lance.'], ['saws', 'SAWS', 'Feeds the Sawmill. You can carry four.']];
const RULES = [
  ['RALLY', 'When something hurts you, most of what you lost shows beside your vitals for a few seconds. Hurt anything back before it fades and you take it back, three times faster at close range. Running away is what kills you.'],
  ['THE DARK', 'Lift a gun off the floor and they hear you rack it. Do it when you are ready for company.'],
  ['THE GATE', 'Every kill pays tithe. Fill the tithe bar and the gatekeeper can be called: walk into the gate hall. When it dies the gate opens. Stand in the light to descend.'],
  ['RIP', 'A demon that is badly hurt can be RIPPED. It heals you, refills a dash and makes you untouchable for a moment. It is your main way to heal.'],
  ['STAGGER', 'The yellow bar under a keeper is its balance. Fill it with damage and it falls: it takes 60% more damage and can be RIPPED for a big chunk.'],
  ['CHAIN AND OVERCHARGE', 'Kills close together build a chain and multiply score. Long chains trigger OVERCHARGE: faster fire, no ammo use.'],
  ['HELL PRESSURE', 'It climbs while you dawdle and falls when you kill. When it fills, a SURGE of demons comes for you.'],
  ['FLAWLESS', 'Every six kills without being hit add 10% score, up to 50%. One hit and it is gone.'],
  ['GREED', 'Once the gate is open every eight seconds adds 5% to the sector score, up to 60%. After twenty seconds the Collector comes for you.'],
  ['THE COLLECTOR', 'It walks through walls, it cannot be killed, and it speeds up. Its touch takes half your vitals and a tenth of your sector score. Dash through it if you must.'],
  ['YOUR REMNANT', 'When you die, part of your score stays where you fell. Reach it on the retry to get it back. Die again first and it is gone for good.'],
  ['MIMICS', 'Some guns on the floor have teeth. Real guns do not blink. Kill the mimic and it coughs up a real one.'],
  ['ROOMS THAT SHUT', 'Some rooms drop the bars behind you and empty the walls. Kill everything and they open again, with a reward on the floor.'],
  ['THE HUNT', 'Nothing here waits for you. They know where you are from the first second, and what comes next depends on how you are doing: stand still and hounds come from behind, tear through them and it sends more, and when you are nearly dead it lets you breathe. A little.'],
  ['THE ORDEAL', 'Between acts a keeper cannot be hurt and the hall itself tries to kill you. Live through it and the keeper falls, staggered, in front of you.'],
  ['THE DEAL', 'Die to a gatekeeper and it offers to put you back at its door for half your score. Every time. Or you can walk away.'],
  ['ENVIRONMENT', 'Barrels explode. Vents spawn demons until you break them. Lava hurts them too. Jump pads throw you onto the high ground.'],
];
const esc = (s) => String(s).replace(/</g, '&lt;');
const fact = (k, v) => '<div class="cx-fact"><i>' + k + '</i><b>' + v + '</b></div>';

import { ECHOES, KEEPER_LORE } from './lore.js';
export function create_codex(api) {
  const { G, WEAPONS, ENEMY_DEFS, BREEDS, OMENS, PACTS, BOSS, enemyArt, weaponArt, pickupArt, audio, bind_label } = api, $ = (id) => document.getElementById(id);
  let tab = 0, sel = 0, slain = {}, el = null;
  try { slain = JSON.parse(localStorage.getItem('hellgate_slain')) || {}; } catch (e) { slain = {}; }
  const count = (k) => slain[k] || 0;
  function on_kill(e) { const k = e.breed || e.type; slain[k] = (slain[k] || 0) + 1; if (e.breed) slain[e.type] = (slain[e.type] || 0) + 1; }
  function store() { try { localStorage.setItem('hellgate_slain', JSON.stringify(slain)); } catch (e) { /* ignore */ } }
  const img = (t) => t && t.tex ? t.tex.image : null;
  const tip = (h, body) => '<p><b class="cx-h">' + h + '</b>' + body + '</p>';

  const TABS = [
    ['GUNS', () => Object.values(WEAPONS).map((w) => {
      const own = G.weapons && G.weapons.owned[w.id], mod = own && G.weapons.mods[w.id], g = GUNS[w.id];
      const dps = w.id === 'pyre' ? 97 : w.charge ? Math.round(w.dmg / (w.charge + w.rate)) : Math.round(w.dmg * (w.pellets || 1) / w.rate);
      return { name: w.name, tag: w.cat, art: weaponArt[w.id].canvas, icon: img(pickupArt[w.id]), html: '<p>' + g[0] + '</p>' + tip('HOW TO USE IT', g[1]) + '<div class="cx-facts">' + fact('DAMAGE', w.pellets > 1 ? w.dmg + ' × ' + w.pellets : w.dmg) + fact('PER SECOND', '~' + dps) + fact('AMMO', w.label) + fact('CARRIED', api.AMMO_CAP[w.ammo] + ' MAX') + fact('KEY', w.cat === 'primary' ? bind_label('fire') : bind_label('altfire')) + '</div>' + tip('CAN ROLL', Object.values(TRAITS).filter((t) => t.on.includes(fire_kind(w))).map((t) => t.name).join(', ')) + (mod ? tip('YOU CARRY', '<span style="color:' + RARITY[mod.tier].color + '">' + esc(mod.name) + '</span>') : '') };
    })],
    ['TRAITS', () => RARITY.map((r) => ({ name: r.name, tag: 'rarity', color: r.color, html: '<p>A gun of this rarity has <b>' + r.traits + '</b> trait' + (r.traits > 1 ? 's' : '') + ' and hits ' + Math.round((r.dmg - 1) * 100) + '% harder.</p>' + tip('WHERE FROM', 'Keepers, elites, altars, won wagers and mimics. Deeper sectors roll better.') })).concat(Object.values(TRAITS).map((t) => ({ name: t.name, tag: 'trait', html: '<p>' + t.text + '.</p>' + tip('FOUND ON', Object.values(WEAPONS).filter((w) => t.on.includes(fire_kind(w))).map((w) => w.name).join(', ')) })))],
    ['DEMONS', () => Object.keys(DEMONS).flatMap((k) => { const d = ENEMY_DEFS[k], T = DEMONS[k], art = enemyArt[k].frames.walkA.image; return [{ name: d.label, tag: 'demon', art, html: '<p>' + T[0] + '</p>' + tip('WHAT IT DOES', T[1]) + tip('HOW TO KILL IT', T[2]) + '<div class="cx-facts">' + fact('VITALS', d.hp) + fact('SPEED', d.speed) + fact('YOU HAVE SLAIN', count(k)) + '</div>' }].concat((BREEDS[k] || []).map((b) => ({ name: b.label, tag: 'breed', art, tint: b.tint, html: '<p>' + (api.BREED_TEXT[b.id] || 'A stranger sort of ' + d.label.toLowerCase() + '.') + '</p><div class="cx-facts">' + fact('VITALS', Math.round(d.hp * b.hp)) + fact('SPEED', b.def.speed || d.speed) + fact('YOU HAVE SLAIN', count(b.id)) + '</div>' }))); }).concat([
      { name: 'IRONHIDE', tag: 'elite', color: '#a8c4d8', html: '<p>A gold-lit elite that shrugs off half of every bullet.</p>' + tip('HOW TO KILL IT', 'Blasts, beams, fire or a RIP.') }, { name: 'BLINKING', tag: 'elite', color: '#b060ff', html: '<p>Side-steps through space when hit.</p>' + tip('HOW TO KILL IT', 'Burst it. The Scattergun gives it no second chance.') }, { name: 'FRENZIED', tag: 'elite', color: '#ff3018', html: '<p>Speeds up below half vitals.</p>' + tip('HOW TO KILL IT', 'Do not leave it half dead.') }])],
    ['KEEPERS', () => Object.keys(KEEP).map((k) => { const d = ENEMY_DEFS[k], T = KEEP[k]; return { name: d.label, tag: 'keeper', art: enemyArt[k].frames.attack.image, color: '#' + BOSS.KEEPERS[k].hex.toString(16).padStart(6, '0'), html: '<p>' + T[0] + '</p>' + KEEPER_LORE[k].story.map((s, i) => (count(k) > [0, 1, 3][i] ? '<p style="font-style:italic">' + s + '</p>' : '<p class="cx-dim">' + (i && count(k) <= [0, 1, 3][i - 1] ? '— — —' : 'PUT IT TO REST ' + ([1, 2, 4][i] - count(k)) + ' MORE TIME' + ([1, 2, 4][i] - count(k) > 1 ? 'S' : '') + ' TO HEAR ' + (i ? 'WHAT CAME NEXT' : 'WHO IT WAS')) + '</p>')).join('') + tip('WHAT IT DOES', T[1]) + tip('THE ORDEAL', ORDEAL[k]) + tip('HOW TO BEAT IT', T[2]) + '<div class="cx-facts">' + fact('VITALS, SECTOR 1', Math.round(BOSS.KEEPERS[k].hp * 1.1)) + fact('VITALS, SECTOR 7', Math.round(BOSS.KEEPERS[k].hp * 3)) + fact('YOU HAVE SLAIN', count(k)) + '</div><p class="cx-dim">Keepers grow with the sector, the difficulty and the guns you carry. After 80 seconds they lose patience.</p>' }; }).concat(Object.values(BOSS.ASPECTS).map((a) => ({ name: a.name, tag: 'aspect', html: '<p>' + a.text[0] + a.text.slice(1).toLowerCase() + '.</p>' + tip('WHEN', 'From sector 2 a keeper carries one aspect. From sector 5, two.') })))],
    ['RISKS', () => Object.entries(ALTARS).map(([k, a]) => ({ name: a.name, tag: 'altar', art: api.riskArt.altar[k].image, html: '<p>' + a.text + '.</p><div class="cx-facts">' + fact('COST', a.cost ? a.cost + ' VITALS' : 'NONE') + fact('USE', bind_label('swap')) + '</div>' })).concat([{ name: 'THE COLLECTOR', tag: 'hunter', art: api.riskArt.collector[1].image, html: '<p>' + RULES[7][1] + '</p>' }], WAGERS.map((w) => ({ name: w.name, tag: 'wager', html: '<p>' + (typeof w.text === 'function' ? w.text(0) : w.text) + '</p>' + tip('STAKES', 'You put about a third of your score down before a sector. Win: double back and a gun. Lose or die: gone.') })), Object.values(SINS).map((s) => ({ name: s.name, tag: 'sin', color: '#ff7a5a', html: '<p>' + s.text + '</p><div class="cx-facts">' + fact('SCORE', '+' + Math.round(s.pay * 100) + '%') + '</div><p class="cx-dim">Chosen on the title screen. They add up.</p>' })))],
    ['PACTS', () => PACTS.map((p) => ({ name: p.name, tag: 'pact', color: p.risk ? '#ff8a5a' : '#9df0b4', html: '<p>' + p.text + '</p><p class="cx-dim">Offered after every keeper, and after every fifth endless wave.</p>' })).concat(Object.values(OMENS).map((o) => ({ name: o.name, tag: 'omen', color: '#c8a0ff', html: '<p>' + o.text + '</p><p class="cx-dim">An omen can hang over any sector after the first.</p>' })))],
    ['SUPPLIES', () => PICK.map(([k, n, t]) => ({ name: n, tag: 'pickup', art: img(pickupArt[k]), icon: img(pickupArt[k]), html: '<p>' + t + '</p>' }))],
    ['ECHOES', () => { let got = []; try { got = JSON.parse(localStorage.getItem('hellgate_echoes')) || []; } catch (e) { /* none */ } return ECHOES.flatMap((s, i) => s.map((q, j) => { const on = got.includes(i * 3 + j); return { name: on ? q[0] + ' ' + 'I'.repeat(j + 1) : '— — —', tag: 'sector ' + (i + 1), color: on ? '#a8c4c8' : '#5a4a44', html: on ? '<p style="font-style:italic;font-size:1.15em">' + q[1] + '</p>' : '<p class="cx-dim">Somebody stood here. You have not found where.</p>' }; })); }],
    ['THE RULES', () => RULES.map(([n, t]) => ({ name: n, tag: 'rule', html: '<p>' + t + '</p>' }))],
  ];

  function paint(cv, src, tint) {
    const g = cv.getContext('2d'), k = Math.min(cv.width / src.width, cv.height / src.height) * 0.94, w = src.width * k, h = src.height * k; g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(src, (cv.width - w) / 2, cv.height - h - 2, w, h); if (!tint) return;
    g.globalCompositeOperation = 'source-atop'; const m = Math.max(...tint); g.globalAlpha = 0.42; g.fillStyle = 'rgb(' + tint.map((t) => Math.round(t / m * 255)).join(',') + ')'; g.fillRect(0, 0, cv.width, cv.height); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function render() {
    const list = TABS[tab][1](); sel = Math.min(sel, list.length - 1); const it = list[sel];
    $('cx-tabs').innerHTML = TABS.map((t, i) => '<button data-t="' + i + '" class="' + (i === tab ? 'on' : '') + '">' + t[0] + '</button>').join('');
    $('cx-list').innerHTML = list.map((x, i) => '<button data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '"' + (x.color ? ' style="--c:' + x.color + '"' : '') + '><span>' + x.name + '</span><small>' + x.tag + '</small></button>').join('');
    const cv = $('cx-art'); cv.classList.toggle('hidden', !it.art); if (it.art) paint(cv, it.art, it.tint);
    $('cx-name').textContent = it.name; $('cx-name').style.color = it.color || ''; $('cx-kind').textContent = it.tag; $('cx-body').innerHTML = it.html;
    $('cx-list').querySelector('.on').scrollIntoView({ block: 'nearest' }); $('cx-page').scrollTop = 0;
  }
  const go = (t, i) => { tab = (t + TABS.length) % TABS.length; sel = i; audio.play('menu_click', 0.35, 1.2); render(); };
  function open(t) { api.ensure_audio(); el = $('codex'); if (t !== undefined) { tab = t; sel = 0; } el.classList.remove('hidden'); audio.play('page', 0.8, 1); render(); }
  function close() { $('codex').classList.add('hidden'); audio.play('page', 0.5, 0.8); }
  const is_open = () => !$('codex').classList.contains('hidden');
  $('cx-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(+b.dataset.t, 0); });
  $('cx-list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(tab, +b.dataset.i); });
  $('cx-close').addEventListener('click', close);
  window.addEventListener('keydown', (e) => {
    if (!is_open()) return; e.stopImmediatePropagation(); const n = $('cx-list').children.length;
    if (e.code === 'Escape' || e.code === 'KeyB' || e.code === 'Backspace') close();
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') go(tab, (sel + 1) % n); else if (e.code === 'ArrowUp' || e.code === 'KeyW') go(tab, (sel + n - 1) % n);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Tab') go(tab + 1, 0); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') go(tab - 1, 0); else return;
    e.preventDefault();
  }, true);
  return { open, close, is_open, on_kill, store, tab: (d) => go(tab + d, 0), count_tabs: () => TABS.map((t) => [t[0], t[1]().length]) };
}
