// Rolled guns. A gun is a base weapon plus a "mod": a rarity, one to three traits, and a name built from them.
// Pure data and maths: main.js decides when a trait fires.

export const RARITY = [
  { id: 'tempered', name: 'TEMPERED', color: '#7fd6ff', hex: 0x7fd6ff, traits: 1, dmg: 1.05, glow: 'cyan' },
  { id: 'hellforged', name: 'HELLFORGED', color: '#ff9a3a', hex: 0xff9a3a, traits: 2, dmg: 1.1, glow: 'orange' },
  { id: 'relic', name: 'RELIC', color: '#ff5ad8', hex: 0xff5ad8, traits: 3, dmg: 1.16, glow: 'red' },
];

// on: which fire modes can roll it. b = bullets, r = rockets and grenades, n = nova, f = flame, s = saws
export const TRAITS = {
  heavy: { name: 'HEAVY', on: 'brnfs', text: 'Hits 45% harder, fires 20% slower', not: 'rapid' },
  rapid: { name: 'RAPID', on: 'brnfs', text: 'Fires 30% faster, hits 10% softer', not: 'heavy' },
  twin: { name: 'TWIN', on: 'b', text: 'Fires an extra helping of lead, wider spread' },
  piercing: { name: 'PIERCING', on: 'b', text: 'Rounds go through 2 more demons' },
  burning: { name: 'BURNING', on: 'brns', text: 'Sets demons on fire' },
  shock: { name: 'STORM', on: 'brnfs', text: 'Hits can arc to a second demon' },
  blast: { name: 'BLASTING', on: 'b', text: 'Some rounds explode on impact' },
  ricochet: { name: 'SEEKING', on: 'b', text: 'Missed rounds bounce toward a demon' },
  vampire: { name: 'THIRSTING', on: 'brnfs', text: 'Damage heals you a little' },
  deadeye: { name: 'DEADEYE', on: 'b', text: 'Headshots hit much harder, lucky hits are twice as common' },
  cluster: { name: 'CLUSTER', on: 'r', text: 'Blasts throw three bomblets' },
  giant: { name: 'GIANT', on: 'rnfs', text: 'What it throws is 40% bigger' },
  frugal: { name: 'FRUGAL', on: 'brnf', text: 'One shot in three costs no ammo' },
};

const NOUNS = ['MERCY', 'WIDOW', 'PENANCE', 'GOSPEL', 'VERDICT', 'HYMN', 'SORROW', 'JUDGE', 'FURNACE', 'TITHE', 'SAINT', 'MARTYR', 'OATH', 'PSALM', 'WRATH', 'LULLABY'];

export const fire_kind = (w) => ({ nova: 'n', flame: 'f', saw: 's' }[w.fire] || (w.fire ? 'r' : 'b'));

// luck 0..1 pushes toward the rarer end
export function roll_mod(base, rnd, luck = 0) {
  const r = rnd() + luck * 0.45, tier = r > 0.93 ? 2 : r > 0.6 ? 1 : 0;
  const kind = fire_kind(base), pool = Object.keys(TRAITS).filter((t) => TRAITS[t].on.includes(kind) && !(t === 'rapid' && base.id === 'vulcan') && !((t === 'piercing' || t === 'twin') && base.charge));
  const traits = [];
  while (traits.length < RARITY[tier].traits && pool.length) {
    const t = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    traits.push(t);
    const no = TRAITS[t].not, i = no ? pool.indexOf(no) : -1;
    if (i >= 0) pool.splice(i, 1);
  }
  const noun = NOUNS[Math.floor(rnd() * NOUNS.length)];
  const name = tier === 0 ? TRAITS[traits[0]].name + ' ' + base.name : tier === 1 ? TRAITS[traits[0]].name + ' ' + noun : 'THE ' + TRAITS[traits[0]].name + ' ' + noun;
  return { gun: base.id, tier, traits, name };
}

export const mod_score = (m) => (m ? 1 + m.tier : 0);
export const mod_text = (m) => m.traits.map((t) => TRAITS[t].text).join(' · ');

// the weapon as it actually fires
export function apply_mod(base, m) {
  if (!m) return base;
  const w = { ...base, mod: m, name: m.name, dmgMul: (base.dmgMul || 1) * RARITY[m.tier].dmg }, has = (t) => m.traits.includes(t);
  if (has('heavy')) { w.dmgMul *= 1.45; w.rate *= 1.25; w.kick *= 1.3; }
  if (has('rapid')) { w.dmgMul *= 0.9; w.rate *= 0.77; w.kick *= 0.85; if (w.charge) w.charge *= 0.7; }
  if (has('twin')) {
    if (w.pellets > 2) { w.pellets += 4; w.dmgMul *= 0.92; w.spread *= 1.15; } else { w.volley = 2; w.dmgMul *= 0.66; w.spread = Math.max(0.014, w.spread * 1.25); }
  }
  if (has('piercing')) w.pierce = (w.pierce || 0) + 2;
  if (has('deadeye')) { w.crit = (w.crit || 1.5) + 0.7; w.luck = 0.16; }
  if (has('giant')) w.blastMul = 1.4;
  for (const t of ['burning', 'shock', 'blast', 'ricochet', 'vampire', 'cluster', 'frugal']) if (has(t)) w[t] = true;
  // the trait you can see: tracer and muzzle take the element's colour
  const hue = has('burning') ? 0xff7a2a : has('shock') ? 0x8ad8ff : has('vampire') ? 0xff4060 : has('blast') ? 0xffb030 : 0;
  if (hue) w.tracer = hue;
  return w;
}
