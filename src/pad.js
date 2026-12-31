// Gamepads: layouts people already know from other shooters, a full remap, stick tuning, aim assist, rumble, and menus you can drive from the couch.
// Button numbers are the W3C "standard" mapping, so Xbox, PlayStation and most others land in the same place.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const PAD_ACTIONS = [['fire', 'Fire primary'], ['altfire', 'Fire secondary'], ['jump', 'Jump'], ['dash', 'Dash'], ['rip', 'Rip'], ['swap', 'Take gun / use altar'], ['next', 'Next primary'], ['prev', 'Previous primary'], ['cycle', 'Next secondary'], ['codex', 'Grimoire']];
export const PRESETS = {
  default: { name: 'DEFAULT', text: 'What most shooters use: triggers fire, A jumps, B dashes, bumpers swap.', b: { fire: 7, altfire: 6, jump: 0, dash: 1, rip: 2, swap: 12, next: 5, prev: 4, cycle: 3, codex: 8 } },
  bumper: { name: 'BUMPER JUMPER', text: 'Jump and dash on the bumpers, so your thumb never leaves the aim stick.', b: { fire: 7, altfire: 6, jump: 4, dash: 5, rip: 11, swap: 2, next: 3, prev: 12, cycle: 1, codex: 8 } },
  tactical: { name: 'TACTICAL', text: 'Rip on the right stick like a melee, dash on the left bumper.', b: { fire: 7, altfire: 6, jump: 0, dash: 4, rip: 11, swap: 2, next: 3, prev: 12, cycle: 5, codex: 8 } },
  classic: { name: 'OLD HELLGATE', text: 'The layout this game shipped with: A dashes, Y jumps.', b: { fire: 7, altfire: 6, jump: 3, dash: 0, rip: 2, swap: 12, next: 5, prev: 4, cycle: 1, codex: 8 } },
  lefty: { name: 'SOUTHPAW', text: 'Triggers and sticks change sides.', swap: 1, b: { fire: 6, altfire: 7, jump: 0, dash: 1, rip: 2, swap: 12, next: 4, prev: 5, cycle: 3, codex: 8 } },
};
const XB = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', 'D-UP', 'D-DOWN', 'D-LEFT', 'D-RIGHT', 'HOME'], PS = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS', 'L3', 'R3', 'D-UP', 'D-DOWN', 'D-LEFT', 'D-RIGHT', 'PS'];
export const PAD_DEFAULTS = { sx: 1, sy: 0.8, dead: 0.14, curve: 1.6, invert: 0, rumble: 0.8, assist: 0.6, swap: 0, trig: 0.3 };
const SLIDERS = [['sx', 'Look speed, sideways', 0.3, 2.5, 0.05], ['sy', 'Look speed, up and down', 0.3, 2.5, 0.05], ['dead', 'Stick deadzone', 0.02, 0.35, 0.01], ['curve', 'Aim curve (1 = straight, higher = finer)', 1, 3, 0.1], ['trig', 'Trigger pull to fire', 0.05, 0.9, 0.05], ['assist', 'Aim assist', 0, 1, 0.05], ['rumble', 'Vibration', 0, 1, 0.05]];

export function create_pad(api) {
  const { G, audio } = api, $ = (id) => document.getElementById(id), pad = G.pad;
  let binds = { ...PRESETS.default.b }, preset = 'default', S = { ...PAD_DEFAULTS }, listen = null, ps = false, lastShots = 0, lastShake = 0, lastHp = 100, navT = 0, focus = null, name = '', rumbleT = 0;
  try { const q = JSON.parse(localStorage.getItem('hellgate_pad')); if (q) { binds = { ...binds, ...q.binds }; preset = q.preset || 'custom'; S = { ...S, ...q.S }; } } catch (e) { /* defaults */ }
  const save = () => { try { localStorage.setItem('hellgate_pad', JSON.stringify({ binds, preset, S })); } catch (e) { /* ignore */ } };
  const glyph = (i) => (i === undefined || i < 0 ? '—' : (ps ? PS : XB)[i] || 'B' + i), label = (a) => glyph(binds[a]);
  function set_preset(k) { preset = k; binds = { ...PRESETS[k].b }; S.swap = PRESETS[k].swap || 0; save(); render(); api.sync_labels(); }
  function set_bind(a, i) { const other = Object.keys(binds).find((k) => k !== a && binds[k] === i); if (other) binds[other] = binds[a]; binds[a] = i; preset = 'custom'; for (const k in PRESETS) if (PAD_ACTIONS.every(([x]) => PRESETS[k].b[x] === binds[x]) && !!PRESETS[k].swap === !!S.swap) preset = k; save(); render(); api.sync_labels(); }

  function rumble(strong, weak, ms) {
    if (!S.rumble || performance.now() < rumbleT) return; const gp = current(), v = gp && gp.vibrationActuator; if (!v || !v.playEffect) return;
    rumbleT = performance.now() + ms * 0.6; const p = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong * S.rumble, 0, 1), weakMagnitude: clamp(weak * S.rumble, 0, 1) }); if (p && p.catch) p.catch(() => {});
  }
  const current = () => { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of l) if (p && p.connected && p.buttons && p.buttons.length >= 10) return p; return null; };
  const stick = (x, y) => { const m = Math.hypot(x, y); if (m < S.dead) return [0, 0]; const k = Math.min(1, (m - S.dead) / (1 - S.dead)) / m; return [x * k, y * k]; };

  // slows the stick as the sight crosses a demon, and leans after it a little while you are moving
  function assist(rdt, look) {
    if (!S.assist) return 1; const P = G.player; let best = null, bs = 0.16;
    for (const e of G.enemies) { if (!e.alive || e.hidden) continue; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d < 1 || d > 42) continue; let a = Math.atan2(-dx, -dz) - P.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const half = Math.atan2(e.radius * 1.3, d), off = Math.max(0, Math.abs(a) - half); if (off < bs && G.world.los3(P.x, P.y + 1.5, P.z, e.x, e.y + e.height * 0.6, e.z)) { bs = off; best = { a, half, d, e }; } }
    if (!best) return 1; const k = 1 - bs / 0.16;
    if (look > 0.05 || Math.hypot(pad.mx, pad.my) > 0.2) { const pull = clamp(best.a, -1, 1) * k * S.assist * 2.1 * rdt; P.yaw += pull; const py = Math.atan2(best.e.y + best.e.height * 0.6 - (P.y + 1.6), best.d); P.pitch += clamp(py - P.pitch, -0.4, 0.4) * k * S.assist * 0.9 * rdt; }
    return 1 - 0.5 * S.assist * k;
  }

  // ---- menus: move a highlight between whatever is on screen
  function root() { for (const id of ['padscreen', 'codex', 'pact', 'dead', 'victory', 'clear', 'pause', 'menu']) { const e = $(id); if (e && !e.classList.contains('hidden')) return e; } return null; }
  function set_focus(e) { if (focus) focus.classList.remove('padfocus'); focus = e; if (e) { e.classList.add('padfocus'); e.scrollIntoView({ block: 'nearest' }); } }
  function nav(dx, dy) {
    const r = root(); if (!r) return; const all = [...r.querySelectorAll('button, input')].filter((e) => e.offsetParent && !e.disabled); if (!all.length) return;
    if (!focus || !all.includes(focus)) { set_focus(r.querySelector('.btn-primary:not(.hidden)') || all[0]); return; }
    if (focus.type === 'range' && dx) { focus.value = +focus.value + dx * (+focus.step || 0.05); focus.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const a = focus.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
    for (const e of all) { if (e === focus) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay, f = x * dx + y * dy, s = Math.abs(x * dy) + Math.abs(y * dx); if (f < 4) continue; const sc = f + s * 2.2; if (sc < bs) { bs = sc; best = e; } }
    if (best) { set_focus(best); audio.play('menu_click', 0.25, 1.4); }
  }
  function menu(edge, ax, rdt) {
    navT -= rdt; const dx = edge(14) ? -1 : edge(15) ? 1 : 0, dy = edge(12) ? -1 : edge(13) ? 1 : 0; let mx = dx, my = dy;
    if (!mx && !my && navT <= 0) { if (Math.abs(ax[0]) > 0.6) mx = Math.sign(ax[0]); else if (Math.abs(ax[1]) > 0.6) my = Math.sign(ax[1]); if (mx || my) navT = 0.19; }
    if (mx || my) nav(mx, my);
    const open = api.codex.is_open(); if (open) { if (edge(4)) api.codex.tab(-1); if (edge(5)) api.codex.tab(1); if (edge(1) || edge(8)) { api.codex.close(); set_focus(null); } if (Math.abs(ax[3]) > 0.3) $('cx-page').scrollTop += ax[3] * 700 * rdt; }
    if (edge(0)) { const r = root(); if (focus && r && r.contains(focus) && focus.offsetParent) focus.click(); else if (!open && !is_open()) { if (G.state === 'pact') api.choose(0); else { nav(0, 1); if (focus) focus.click(); } } return; }
    if (is_open()) { if (edge(1)) { close(); set_focus(null); } return; }
    if (open) return;
    if (G.state === 'paused' && (edge(9) || edge(1))) { api.resume(); set_focus(null); } else if (edge(9)) api.confirm();
    if (G.state === 'title' && edge(8)) api.codex.open();
  }

  function poll(rdt) {
    const gp = current(); if (!gp) { pad.active = pad.fire = pad.sec = false; pad.mx = pad.my = 0; return; }
    if (gp.id !== name) { name = gp.id; ps = /playstation|dualsense|dualshock|054c|wireless controller/i.test(gp.id); if (is_open()) render(); api.sync_labels(); }
    pad.active = true; const old = { ...pad.prev }, btn = (i) => !!(gp.buttons[i] && (i === 6 || i === 7 ? gp.buttons[i].value > S.trig || (gp.buttons[i].pressed && gp.buttons[i].value === 0) : gp.buttons[i].pressed || gp.buttons[i].value > 0.4)), edge = (i) => i >= 0 && btn(i) && !old[i];
    let any = false; for (let i = 0; i < gp.buttons.length; i++) { pad.prev[i] = btn(i); any = any || (pad.prev[i] && !old[i]); }
    const A = S.swap ? [2, 3, 0, 1] : [0, 1, 2, 3], L = stick(gp.axes[A[0]] || 0, gp.axes[A[1]] || 0), R = stick(gp.axes[A[2]] || 0, gp.axes[A[3]] || 0);
    if ((any || Math.hypot(...L) + Math.hypot(...R) > 0.4) && !pad.recent) { pad.recent = true; api.sync_labels(); }
    if (is_open()) live(gp, btn);
    if (listen) { for (let i = 0; i < gp.buttons.length; i++) if (edge(i) && i !== 9) { const a = listen; listen = null; set_bind(a, i); audio.play('arm', 0.6, 1.2); return; } if (edge(9)) { listen = null; render(); } return; }
    if (G.state !== 'playing') { pad.fire = pad.sec = false; pad.mx = pad.my = 0; const raw = stick(gp.axes[0] || 0, gp.axes[1] || 0); menu(edge, [raw[0], raw[1], 0, gp.axes[3] || 0], rdt); return; }
    set_focus(null); pad.fire = btn(binds.fire); pad.sec = btn(binds.altfire);
    if (edge(9)) { api.pause(); return; } if (edge(binds.codex)) { api.pause(); api.codex.open(); return; }
    const m = Math.hypot(...R), c = m > 0 ? Math.pow(Math.min(1, m), S.curve) / m : 0; pad.mx = L[0]; pad.my = -L[1];
    const k = assist(rdt, m), P = G.player; P.yaw -= R[0] * c * 3.3 * S.sx * k * rdt; P.pitch = clamp(P.pitch - R[1] * c * 2.6 * S.sy * k * rdt * (S.invert ? -1 : 1), -1.28, 1.28);
    if (edge(binds.dash)) api.act.dash(); if (edge(binds.rip)) api.act.rip(); if (edge(binds.jump)) api.act.jump(); if (edge(binds.swap)) api.act.swap(); if (edge(binds.next)) api.act.next(1); if (edge(binds.prev)) api.act.next(-1); if (edge(binds.cycle)) api.act.cycle();
    // rumble follows what the screen already feels
    if (G.lv.shots !== lastShots) { const q = api.kick(); if (G.lv.shots > lastShots) rumble(q * 7, q * 9 + 0.1, q > 0.04 ? 130 : 55); lastShots = G.lv.shots; }
    if (G.shake > lastShake + 0.12) rumble(G.shake, G.shake * 0.7, 160 + G.shake * 200); lastShake = G.shake; if (P.hp < lastHp - 1) rumble(clamp((lastHp - P.hp) / 25, 0.3, 1), 0.6, 220); lastHp = P.hp;
  }

  // ---- the settings page
  const is_open = () => !$('padscreen').classList.contains('hidden');
  const SPOT = { 6: [66, 16], 7: [234, 16], 4: [66, 36], 5: [234, 36], 8: [130, 74], 9: [170, 74], 3: [222, 60], 2: [204, 78], 1: [240, 78], 0: [222, 96], 10: [78, 78], 11: [186, 122], 12: [114, 106], 13: [114, 134], 14: [100, 120], 15: [128, 120] };
  function diagram() {
    const used = {}; for (const [a, n] of PAD_ACTIONS) if (binds[a] >= 0) used[binds[a]] = n; used[9] = 'Pause';
    return '<svg viewBox="0 0 300 200"><path d="M62 46 Q150 34 238 46 Q276 58 288 142 Q290 188 256 178 Q236 168 212 146 L88 146 Q64 168 44 178 Q10 188 12 142 Q24 58 62 46Z" fill="#1c1010" stroke="#7a3a22" stroke-width="3"/><circle cx="78" cy="78" r="19" fill="#120a0a" stroke="#5a2c1c" stroke-width="2"/><circle cx="186" cy="122" r="19" fill="#120a0a" stroke="#5a2c1c" stroke-width="2"/>' +
      Object.entries(SPOT).map(([i, [x, y]]) => '<g id="pb' + i + '" class="pb' + (used[i] ? ' used' : '') + '"><circle cx="' + x + '" cy="' + y + '" r="' + (i < 4 ? 9 : i > 11 ? 7 : 10) + '"/><text x="' + x + '" y="' + (y + 3) + '">' + (i > 11 ? '▲▼◀▶'[i - 12] : i === '8' ? '⧉' : i === '9' ? '≡' : glyph(+i)) + '</text></g>').join('') + '<circle id="pl" cx="78" cy="78" r="4" fill="#ff8a3a"/><circle id="pr" cx="186" cy="122" r="4" fill="#ff8a3a"/></svg>';
  }
  function render() {
    $('pad-status').textContent = name ? (ps ? 'PLAYSTATION' : 'XBOX / GENERIC') + ' PAD CONNECTED' : 'NO PAD FOUND — PLUG ONE IN AND PRESS A BUTTON';
    $('pad-presets').innerHTML = Object.entries(PRESETS).map(([k, p]) => '<button data-p="' + k + '" class="' + (k === preset ? 'on' : '') + '">' + p.name + '</button>').join(''); $('pad-text').textContent = preset === 'custom' ? 'Your own layout.' : PRESETS[preset].text;
    $('pad-diagram').innerHTML = diagram();
    $('pad-binds').innerHTML = PAD_ACTIONS.map(([a, n]) => '<div class="bind-row' + (listen === a ? ' listening' : '') + '"><span>' + n + '</span><button class="bind-key" data-a="' + a + '">' + (listen === a ? 'PRESS A BUTTON' : glyph(binds[a])) + '</button></div>').join('');
    $('pad-sliders').innerHTML = SLIDERS.map(([k, n, a, b, s]) => '<label>' + n + '<input type="range" data-s="' + k + '" min="' + a + '" max="' + b + '" step="' + s + '" value="' + S[k] + '"><output>' + S[k].toFixed(2) + '</output></label>').join('') + '<label>Invert look <input type="checkbox" data-c="invert"' + (S.invert ? ' checked' : '') + '></label><label>Swap sticks <input type="checkbox" data-c="swap"' + (S.swap ? ' checked' : '') + '></label>';
  }
  function live(gp, btn) { for (const i in SPOT) { const e = $('pb' + i); if (e) e.classList.toggle('down', btn(+i)); } const l = $('pl'), r = $('pr'); if (l) { l.setAttribute('cx', 78 + (gp.axes[0] || 0) * 14); l.setAttribute('cy', 78 + (gp.axes[1] || 0) * 14); r.setAttribute('cx', 186 + (gp.axes[2] || 0) * 14); r.setAttribute('cy', 122 + (gp.axes[3] || 0) * 14); } }
  function open() { $('padscreen').classList.remove('hidden'); render(); } function close() { listen = null; $('padscreen').classList.add('hidden'); }
  $('pad-presets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) set_preset(b.dataset.p); });
  $('pad-binds').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { listen = listen === b.dataset.a ? null : b.dataset.a; render(); } });
  $('pad-sliders').addEventListener('input', (e) => { const t = e.target; if (t.dataset.s) { S[t.dataset.s] = +t.value; t.nextElementSibling.textContent = (+t.value).toFixed(2); if (t.dataset.s === 'rumble') rumble(1, 1, 180); } else if (t.dataset.c) S[t.dataset.c] = t.checked ? 1 : 0; save(); });
  $('pad-reset').addEventListener('click', () => { S = { ...PAD_DEFAULTS }; set_preset('default'); }); $('pad-close').addEventListener('click', close);
  window.addEventListener('keydown', (e) => { if (is_open()) { e.stopImmediatePropagation(); if (e.code === 'Escape') { if (listen) { listen = null; render(); } else close(); } } else if (pad.recent && !e.repeat) { pad.recent = false; api.sync_labels(); } }, true);
  window.addEventListener('mousedown', () => { if (pad.recent) { pad.recent = false; api.sync_labels(); } }, true);
  return { poll, label, open, close, is_open, rumble, set_preset, set_bind, get binds() { return binds; }, get S() { return S; }, get preset() { return preset; } };
}
