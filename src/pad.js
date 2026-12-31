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
export const PAD_DEFAULTS = { sx: 1, sy: 0.75, deadL: 0.15, deadR: 0.1, outer: 0.04, curve: 1.8, ramp: 0.45, invert: 0, rumble: 0.8, assist: 0.45, swap: 0, trig: 0.3 };
const SLIDERS = [['sx', 'Look speed, sideways', 0.3, 2.5, 0.05], ['sy', 'Look speed, up and down', 0.3, 2.5, 0.05], ['deadR', 'Look stick deadzone', 0, 0.35, 0.01], ['deadL', 'Move stick deadzone', 0, 0.4, 0.01], ['outer', 'Full tilt comes early by', 0, 0.25, 0.01], ['curve', 'Aim curve (1 = straight, higher = finer)', 1, 3, 0.1], ['ramp', 'Speed up on a held full turn', 0, 1.2, 0.05], ['trig', 'Trigger pull to fire', 0.05, 0.9, 0.05], ['assist', 'Aim assist', 0, 1, 0.05], ['rumble', 'Vibration', 0, 1, 0.05]];

export function create_pad(api) {
  const { G, audio } = api, $ = (id) => document.getElementById(id), pad = G.pad;
  let binds = { ...PRESETS.default.b }, preset = 'default', S = { ...PAD_DEFAULTS }, listen = null, ps = false, lastShots = 0, lastShake = 0, lastHp = 100, navT = 0, focus = null, name = '', rumbleT = 0, rests = {}, seen = {}, lastPad = -1, turnT = 0, cal = null, calMsg = '';
  try { const q = JSON.parse(localStorage.getItem('hellgate_pad')); if (q) { binds = { ...binds, ...q.binds }; preset = q.preset || 'custom'; S = { ...S, ...q.S }; if (q.S && q.S.dead !== undefined && q.S.deadL === undefined) S.deadL = S.deadR = q.S.dead; delete S.dead; rests = q.rests || {}; } } catch (e) { /* defaults */ }
  const save = () => { try { localStorage.setItem('hellgate_pad', JSON.stringify({ binds, preset, S, rests })); } catch (e) { /* ignore */ } };
  const glyph = (i) => (i === undefined || i < 0 ? '—' : (ps ? PS : XB)[i] || 'B' + i), label = (a) => glyph(binds[a]);
  function set_preset(k) { preset = k; binds = { ...PRESETS[k].b }; S.swap = PRESETS[k].swap || 0; save(); render(); api.sync_labels(); }
  function set_bind(a, i) { const other = Object.keys(binds).find((k) => k !== a && binds[k] === i); if (other) binds[other] = binds[a]; binds[a] = i; preset = 'custom'; for (const k in PRESETS) if (PAD_ACTIONS.every(([x]) => PRESETS[k].b[x] === binds[x]) && !!PRESETS[k].swap === !!S.swap) preset = k; save(); render(); api.sync_labels(); }

  function rumble(strong, weak, ms) {
    if (!S.rumble || performance.now() < rumbleT) return; const gp = current(), v = gp && gp.vibrationActuator; if (!v || !v.playEffect) return;
    rumbleT = performance.now() + ms * 0.6; const p = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong * S.rumble, 0, 1), weakMagnitude: clamp(weak * S.rumble, 0, 1) }); if (p && p.catch) p.catch(() => {});
  }
  // the pad somebody is actually holding: whichever last had a button pressed or a stick properly moved
  function current() {
    const l = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((q) => q && q.connected && q.buttons && q.buttons.length >= 10 && q.axes.length >= 4); if (!l.length) return null;
    for (const q of l) { const s = seen[q.index] || (seen[q.index] = { ax: [...q.axes] }), used = q.buttons.some((k) => k.pressed) || q.axes.some((v, i) => i < 6 && Math.abs(v - s.ax[i]) > 0.35); if (used) { lastPad = q.index; s.ax = [...q.axes]; } }
    return l.find((q) => q.index === lastPad) || l[0];
  }
  // Browsers that do not know a pad hand over its raw layout: triggers sit on axes 2 and 5, resting at -1, with the look stick between them
  function layout(gp) {
    if (gp.mapping === 'standard' || gp.axes.length < 6) return { ax: [0, 1, 2, 3] };
    const s = seen[gp.index] || (seen[gp.index] = { ax: [...gp.axes] }); if (s.raw === undefined && (gp.axes[2] < -0.9 || gp.axes[5] < -0.9)) s.raw = true;
    return s.raw ? { ax: [0, 1, 3, 4], lt: 2, rt: 5 } : { ax: [0, 1, 2, 3] };
  }
  // Worn sticks do not come back to zero. Where this one really rests is learned whenever it is held dead still near the
  // middle, which a thumb never manages, and that is what counts as centre
  const still = [null, null];
  function centre(gp, k, x, y, rdt) {
    const r = rests[gp.id] || (rests[gp.id] = [[0, 0], [0, 0]]), q = still[k];
    if (!q || Math.hypot(x - q.x, y - q.y) > 0.012 || Math.hypot(x, y) > 0.28) still[k] = { x, y, t: 0 };
    else if ((q.t += rdt) > 1.2 && !cal) { r[k][0] += (x - r[k][0]) * Math.min(1, rdt * 3); r[k][1] += (y - r[k][1]) * Math.min(1, rdt * 3); }
    return [x - r[k][0], y - r[k][1]];
  }
  const stick = (x, y, dead) => { const l = Math.hypot(x, y); if (l <= dead || l === 0) return [0, 0]; const k = Math.min(1, (l - dead) / Math.max(0.1, 1 - S.outer - dead)) / l; return [x * k, y * k]; };
  function calibrate(gp, raw, rdt) { // two seconds hands off: the middle, and how much it shivers around it
    cal.t += rdt; if (cal.t < 0.5) return; cal.s.push(raw.flat()); if (cal.t < 2.2) return;
    const n = cal.s.length, av = [0, 1, 2, 3].map((i) => cal.s.reduce((a, q) => a + q[i], 0) / n), nz = [0, 1].map((k) => Math.max(...cal.s.map((q) => Math.hypot(q[k * 2] - av[k * 2], q[k * 2 + 1] - av[k * 2 + 1])))); cal = null;
    if (Math.hypot(av[0], av[1]) > 0.5 || Math.hypot(av[2], av[3]) > 0.5 || Math.max(...nz) > 0.25) { calMsg = 'A stick was moving. Let go of both and try again.'; return; }
    rests[gp.id] = [[av[0], av[1]], [av[2], av[3]]]; S.deadL = clamp(Math.ceil((nz[0] * 1.6 + 0.06) * 100) / 100, 0.08, 0.35); S.deadR = clamp(Math.ceil((nz[1] * 1.6 + 0.05) * 100) / 100, 0.06, 0.35);
    const off = Math.max(Math.hypot(av[0], av[1]), Math.hypot(av[2], av[3])); calMsg = 'Done. ' + (off > 0.03 ? 'Your sticks rest ' + Math.round(off * 100) + '% off centre. That is corrected now.' : 'Your sticks rest dead centre.'); save(); render(); audio.play('arm', 0.6, 1.2);
  }

  // slows the stick as the sight crosses a demon, and leans after it a little. Only while you are steering: hands off, the view stays put
  function assist(rdt, look) {
    if (!S.assist) return 1; const P = G.player; let best = null, bs = 0.16;
    for (const e of G.enemies) { if (!e.alive || e.hidden) continue; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d < 1 || d > 42) continue; let a = Math.atan2(-dx, -dz) - P.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const half = Math.atan2(e.radius * 1.3, d), off = Math.max(0, Math.abs(a) - half); if (off < bs && G.world.los3(P.x, P.y + 1.5, P.z, e.x, e.y + e.height * 0.6, e.z)) { bs = off; best = { a, half, d, e }; } }
    if (!best) return 1; const k = 1 - bs / 0.16;
    if (look > 0.05) { const pull = clamp(best.a, -1, 1) * k * S.assist * 1.7 * Math.min(1, look * 1.6) * rdt; P.yaw += pull; const py = Math.atan2(best.e.y + best.e.height * 0.6 - (P.y + 1.6), best.d); P.pitch += clamp(py - P.pitch, -0.4, 0.4) * k * S.assist * 0.6 * Math.min(1, look * 1.6) * rdt; }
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
    const Y = layout(gp), trig = (i) => { const a = i === 6 ? Y.lt : i === 7 ? Y.rt : undefined; return a === undefined ? 0 : (gp.axes[a] + 1) / 2; };
    pad.active = true; const old = { ...pad.prev }, btn = (i) => trig(i) > S.trig || !!(gp.buttons[i] && (i === 6 || i === 7 ? gp.buttons[i].value > S.trig || (gp.buttons[i].pressed && gp.buttons[i].value === 0) : gp.buttons[i].pressed || gp.buttons[i].value > 0.4)), edge = (i) => i >= 0 && btn(i) && !old[i];
    let any = false; for (let i = 0; i < gp.buttons.length; i++) { pad.prev[i] = btn(i); any = any || (pad.prev[i] && !old[i]); }
    const at = (i) => gp.axes[Y.ax[i]] || 0, raw2 = [[at(0), at(1)], [at(2), at(3)]]; if (cal) { calibrate(gp, raw2, rdt); if (is_open()) live(raw2, btn); return; }
    const C = [centre(gp, 0, at(0), at(1), rdt), centre(gp, 1, at(2), at(3), rdt)], mv = S.swap ? C[1] : C[0], lk = S.swap ? C[0] : C[1], L = stick(mv[0], mv[1], S.deadL), R = stick(lk[0], lk[1], S.deadR);
    if ((any || Math.hypot(...L) + Math.hypot(...R) > 0.4) && !pad.recent) { pad.recent = true; api.sync_labels(); }
    if (is_open()) live(C, btn);
    if (listen) { for (let i = 0; i < gp.buttons.length; i++) if (edge(i) && i !== 9) { const a = listen; listen = null; set_bind(a, i); audio.play('arm', 0.6, 1.2); return; } if (edge(9)) { listen = null; render(); } return; }
    if (G.state !== 'playing') { pad.fire = pad.sec = false; pad.mx = pad.my = 0; const raw = stick(C[0][0], C[0][1], S.deadL), rs = stick(C[1][0], C[1][1], S.deadR); menu(edge, [raw[0], raw[1], 0, rs[1]], rdt); return; }
    set_focus(null); pad.fire = btn(binds.fire); pad.sec = btn(binds.altfire);
    if (edge(9)) { api.pause(); return; } if (edge(binds.codex)) { api.pause(); api.codex.open(); return; }
    const m = Math.hypot(...R), c = m > 0 ? Math.pow(Math.min(1, m), S.curve) / m : 0; pad.mx = L[0]; pad.my = -L[1];
    // fine near the middle, fast at the edge, and faster still if you hold it there: a half turn without losing the small corrections
    turnT = m > 0.94 && Math.abs(R[0]) > 0.7 ? turnT + rdt : 0; const boost = 1 + S.ramp * clamp((turnT - 0.12) / 0.3, 0, 1);
    const k = assist(rdt, m), P = G.player, dy = -R[0] * c * 3.3 * S.sx * k * boost * rdt, dp = -R[1] * c * 2.4 * S.sy * k * rdt * (S.invert ? -1 : 1), y0 = P.yaw, p0 = P.pitch; P.yaw += dy; P.pitch = clamp(P.pitch + dp, -1.28, 1.28);
    G.swayX = clamp(G.swayX + (P.yaw - y0) * 0.16, -0.04, 0.04); G.swayY = clamp(G.swayY - (P.pitch - p0) * 0.12, -0.04, 0.04); // the gun trails the view, same as with a mouse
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
  function live(C, btn) {
    for (const i in SPOT) { const e = $('pb' + i); if (e) e.classList.toggle('down', btn(+i)); }
    ['pl', 'pr'].forEach((id, k) => { const e = $(id); if (e) { e.setAttribute('cx', (k ? 186 : 78) + C[k][0] * 14); e.setAttribute('cy', (k ? 122 : 78) + C[k][1] * 14); } });
    // what the game sees: grey is the deadzone, the cross is where the stick is, and it lights up when it counts
    ['pt-l', 'pt-r'].forEach((id, k) => { const g = $(id).getContext('2d'), dead = (k ^ S.swap) ? S.deadR : S.deadL, [x, y] = C[k], hot = Math.hypot(x, y) > dead; g.clearRect(0, 0, 96, 96); g.fillStyle = '#2c1a16'; g.beginPath(); g.arc(48, 48, 44 * dead, 0, 7); g.fill(); g.strokeStyle = '#3a221a'; g.beginPath(); g.moveTo(4, 48); g.lineTo(92, 48); g.moveTo(48, 4); g.lineTo(48, 92); g.stroke(); g.fillStyle = hot ? '#ffb040' : '#8a7468'; g.beginPath(); g.arc(48 + x * 44, 48 + y * 44, 4.5, 0, 7); g.fill(); });
    const drift = [0, 1].some((k) => Math.hypot(...C[k]) > ((k ^ S.swap) ? S.deadR : S.deadL) && still[k] && still[k].t > 0.8);
    $('pt-text').textContent = cal ? 'Hands off both sticks…' : drift ? 'A stick is pushing by itself. Let go of it and press CALIBRATE.' : calMsg || 'Let go of both sticks. If a dot sits outside the dark circle, that stick drifts: press CALIBRATE.';
  }
  function open() { $('padscreen').classList.remove('hidden'); render(); if (!current()) $('pt-text').textContent = 'Press any button on the controller to wake it.'; } function close() { listen = null; $('padscreen').classList.add('hidden'); }
  $('pad-presets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) set_preset(b.dataset.p); });
  $('pad-binds').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { listen = listen === b.dataset.a ? null : b.dataset.a; render(); } });
  $('pad-sliders').addEventListener('input', (e) => { const t = e.target; if (t.dataset.s) { S[t.dataset.s] = +t.value; t.nextElementSibling.textContent = (+t.value).toFixed(2); if (t.dataset.s === 'rumble') rumble(1, 1, 180); } else if (t.dataset.c) S[t.dataset.c] = t.checked ? 1 : 0; save(); });
  $('pad-cal').addEventListener('click', () => { cal = { t: 0, s: [] }; calMsg = ''; setTimeout(() => { if (cal && !cal.s.length) { cal = null; calMsg = ''; $('pt-text').textContent = 'No controller found. Press a button on it first.'; } }, 1500); });
  $('pad-reset').addEventListener('click', () => { rests = {}; calMsg = ''; S = { ...PAD_DEFAULTS }; set_preset('default'); }); $('pad-close').addEventListener('click', close);
  window.addEventListener('keydown', (e) => { if (is_open()) { e.stopImmediatePropagation(); if (e.code === 'Escape') { if (listen) { listen = null; render(); } else close(); } } else if (pad.recent && !e.repeat) { pad.recent = false; api.sync_labels(); } }, true);
  window.addEventListener('mousedown', () => { if (pad.recent) { pad.recent = false; api.sync_labels(); } }, true);
  return { poll, label, open, close, is_open, rumble, set_preset, set_bind, get binds() { return binds; }, get S() { return S; }, get preset() { return preset; } };
}
