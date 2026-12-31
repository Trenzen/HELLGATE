// Balance bot. Dev only, never loaded by the game.
// Open the game with ?nolock, run in the console:
//   await import('/scripts/bot.js'); await bot({ diff: 'slayer', runs: 2 })
// It plays the campaign with imperfect aim, dodges some shots, and reports time, damage and deaths per sector.
// Read it as a comparison between sectors and difficulties, not as a prediction of how a person will do.
window.bot = async function bot({ diff = 'slayer', runs = 1, skill = 0.5, maxDeaths = 6, sectors = 7, limit = 420, mode = 'campaign' } = {}) {
  const g = window.__game, G = g.G, P = G.player;
  const saved = { ...localStorage }, settings = { mode: G.modePick, diff: G.diffKey };
  const rows = [], errs = [];
  const clear_keys = () => { g.keys.clear(); g.set_mouse(false, false); };

  function path_dir(W, tx, tz) {
    const a = W.cell_of(P.x, P.z), b = W.cell_of(tx, tz), sx = a.cx, sz = a.cz, ex = b.cx, ez = b.cz;
    const n = W.w * W.h, cost = new Float32Array(n).fill(Infinity), q = [[ex, ez]]; cost[W.idx(ex, ez)] = 0;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < q.length; i++) {
      const [x, z] = q[i];
      for (const [dx, dz] of dirs) {
        const X = x + dx, Z = z + dz;
        if (!W.in_bounds(X, Z) || W.is_solid(X, Z) || W.is_lava_cell(X, Z) || W.hgt[W.idx(x, z)] - W.hgt[W.idx(X, Z)] > 1.15) continue;
        const c = cost[W.idx(x, z)] + 1; if (c < cost[W.idx(X, Z)]) { cost[W.idx(X, Z)] = c; q.push([X, Z]); }
      }
    }
    let best = cost[W.idx(sx, sz)], to = null;
    for (const [dx, dz] of dirs) { const X = sx + dx, Z = sz + dz; if (W.in_bounds(X, Z) && cost[W.idx(X, Z)] < best) { best = cost[W.idx(X, Z)]; to = [X, Z]; } }
    if (!to) return [tx - P.x, tz - P.z, false];
    const c = W.cell_center(to[0], to[1]);
    return [c.x - P.x, c.z - P.z, W.hgt[W.idx(to[0], to[1])] - P.y > 0.65];
  }

  for (let run = 0; run < runs; run++) {
    G.modePick = mode; G.diffKey = diff; g.start_run();
    let deaths = 0, row = null, errY = 0, errP = 0, strafe = 1, aimT = 0, seen = null, tick = 0, prevHp = 100;
    const fresh = () => ({ run, sector: G.levelIndex + 1, time: 0, dmg: 0, deaths: 0, lowest: 100, shots: 0, hits: 0, killers: {} });
    row = fresh();
    while (G.levelIndex < sectors) {
      if (G.state !== 'playing') {
        clear_keys();
        if (G.state === 'dead') { deaths++; row.deaths++; if (G.keeper) { row.gateDeaths = (row.gateDeaths || 0) + 1; row.left = (row.left || '') + ' ' + Math.round(G.keeper.hp / G.keeper.maxHp * 100) + '%'; } if (row.deaths >= maxDeaths) { row.quit = true; rows.push(row); break; } g.retry_flow(); prevHp = P.hp; continue; }
        if (G.state === 'clear') { rows.push({ ...row, end: Math.round(P.hp) }); if (G.levelIndex + 1 >= sectors) break; g.next_level(); row = fresh(); prevHp = P.hp; continue; }
        if (G.state === 'pact') { if (row.time > 0 && mode === 'campaign') rows.push({ ...row, end: Math.round(P.hp) }); g.next_pact(); row = fresh(); prevHp = P.hp; continue; }
        if (G.state === 'victory') { rows.push({ ...row, end: Math.round(P.hp) }); break; }
        g.step(1); if (G.state === 'paused') g.resume_game();
        await new Promise((r) => setTimeout(r, 20)); continue; // the clear screen arrives on a real timer
      }
      const W = G.world, eyeY = P.y + 2.02;
      if (tick++ % 6 === 0) {
        clear_keys();
        let foe = null, fd = 38;
        for (const e of G.enemies) if (e.alive) { const d = Math.hypot(e.x - P.x, e.z - P.z); if (d < fd && W.los3(P.x, eyeY, P.z, e.x, e.y + e.height * 0.6, e.z)) { fd = d; foe = e; } }
        const vent = !foe && G.vents.find((v) => v.alive && Math.hypot(v.x - P.x, v.z - P.z) < 26 && W.los(P.x, P.z, v.x, v.z));
        const tgt = foe || vent;
        if (tgt !== seen) { seen = tgt; aimT = 0; errY = (Math.random() - 0.5) * 0.3; errP = (Math.random() - 0.5) * 0.12; }
        aimT += 0.1;
        errY = errY * 0.72 + (Math.random() - 0.5) * 0.09 * (1.5 - skill); errP = errP * 0.72 + (Math.random() - 0.5) * 0.05 * (1.5 - skill);
        // where to go
        const dist = (o) => Math.hypot(o.x - P.x, o.z - P.z);
        const near = (test) => G.pickups.filter((p) => !p.taken && test(p.type) && (!g.BOSS.sealed || g.BOSS.in_rect(G.level.arena, p.x, p.z))).sort((a, b) => dist(a) - dist(b))[0];
        let goal = null;
        const owned = G.weapons.owned, A = G.ammo;
        if (P.hp < 55) goal = near((t) => /health|med|stim|soul|mega/i.test(t));
        if (!goal) goal = near((t) => g.WEAPONS[t] && !owned[t]);
        if (!goal && A.ripper + A.shells * 4 + A.vulcan < 80) goal = near((t) => /ammo|clip|shell|belt|bullet|slug/i.test(t));
        if (!goal) goal = G.sector.stage === 'open' || G.sector.stage === 'summon' ? W.exit : foe || G.enemies.filter((e) => e.alive && (!g.DIRECTOR.shut || e.trap)).sort((a, b) => dist(a) - dist(b))[0] || G.vents.find((v) => v.alive) || W.exit;
        let [dx, dz, up] = path_dir(W, goal.x, goal.z), l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        if (foe) {
          // hold a fighting distance and circle
          const ex = (foe.x - P.x) / fd, ez = (foe.z - P.z) / fd, want = foe.def.boss ? 13 : 8;
          if (Math.random() < 0.09) strafe *= -1;
          const push = goal === foe ? (fd > want + 3 ? 0.9 : fd < want - 2 ? -1 : 0) : 0;
          const mx = -ez * strafe + ex * push + (goal !== foe ? dx * 1.4 : 0), mz = ex * strafe + ez * push + (goal !== foe ? dz * 1.4 : 0);
          const ml = Math.hypot(mx, mz) || 1, ax = P.x + mx / ml * 2.4, az = P.z + mz / ml * 2.4;
          if (W.is_solid_at(ax, az) || W.is_lava_cell(W.cell_of(ax, az).cx, W.cell_of(ax, az).cz)) strafe *= -1; else { dx = mx / ml; dz = mz / ml; }
        }
        const K = G.keeper, hint = K && K.hint; if (hint && hint !== 'still') { const hx = hint.x ?? P.x, hz = hint.z ?? P.z, hl = Math.hypot(hx - P.x, hz - P.z); if (hl > 1) { dx = (hx - P.x) / hl; dz = (hz - P.z) / hl; if (hl > 7 && Math.random() < skill * 0.3) g.do_dash(); } else dx = dz = 0; }
        // step out of marked ground
        const m = g.BOSS.meteors.find((q) => Math.hypot(q.x - P.x, q.z - P.z) < q.r + 0.8);
        if (m && Math.random() < 0.35 + skill * 0.6) { const l2 = Math.hypot(P.x - m.x, P.z - m.z) || 1; dx = (P.x - m.x) / l2 || 1; dz = (P.z - m.z) / l2; if (m.delay - m.t < 0.4 && Math.random() < skill) g.do_dash(); }
        // aim
        let yaw = Math.atan2(-dx, -dz), pitch = 0;
        if (tgt) { const d = dist(tgt); yaw = Math.atan2(-(tgt.x - P.x), -(tgt.z - P.z)) + errY; pitch = Math.atan2((tgt.y || 0) + (tgt.height || 2) * 0.62 - eyeY, d) + errP; }
        let turn = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)); turn = Math.max(-0.75, Math.min(0.75, turn));
        g.set_look(P.yaw + turn, P.pitch + Math.max(-0.4, Math.min(0.4, pitch - P.pitch)));
        const s = Math.sin(P.yaw), c = Math.cos(P.yaw), f = -dx * s - dz * c, r = dx * c - dz * s;
        if (f > 0.35) g.set_key('KeyW', true); if (f < -0.35) g.set_key('KeyS', true);
        if (r > 0.35) g.set_key('KeyD', true); if (r < -0.35) g.set_key('KeyA', true);
        if (up && !foe) g.do_jump(); if (hint === 'still' && Math.random() < 0.55 + skill * 0.4) clear_keys();
        // guns, after a reaction delay
        if (tgt) {
          const best = fd < 6.5 && A.fuel > 0 && owned.pyre ? 'pyre' : fd < 9 && A.shells > 0 && owned.scattergun ? 'scattergun' : foe && (foe.def.boss || foe.type === 'brute') && A.slugs > 0 && owned.railgun ? 'railgun' : A.vulcan > 0 && owned.vulcan ? 'vulcan' : A.ripper > 0 ? 'ripper' : A.shells > 0 && owned.scattergun ? 'scattergun' : 'ripper';
          if (G.weapons.primary !== best && Math.random() < 0.3) g.select_primary(best);
          if (aimT > 0.45 - skill * 0.3 && Math.abs(turn) < 0.2) { g.set_mouse(tick % 12 === 1 || g.WEAPONS[G.weapons.primary].auto, foe && fd > 7 && (foe.def.boss || foe.type === 'brute') && Math.random() < 0.25); }
        }
        if (foe && g.find_rip_target && g.find_rip_target() && Math.random() < 0.5) g.try_rip();
        // dodges it sometimes misses
        const danger = G.projectiles.some((p) => { const d = Math.hypot(p.x - P.x, p.z - P.z); return d < 5 && (p.vx * (P.x - p.x) + p.vz * (P.z - p.z)) > 0; }) || (foe && fd < 3.6);
        if (danger && hint !== 'still' && Math.random() < 0.2 + skill * 0.3) g.do_dash();
        if (G.waves.some((w) => w.delay <= 0 && Math.abs(Math.hypot(P.x - w.x, P.z - w.z) - w.r) < 3.5) && Math.random() < 0.3 + skill * 0.4) g.do_jump();
      }
      try { g.step(1); } catch (e) { errs.push(String(e.stack).slice(0, 300)); if (errs.length > 5) break; }
      if (G.keeper) { row.keeper = G.keeper.type + '/' + (G.keeper.aspect || '-'); row.fight = (row.fight || 0) + 1 / 60; row.stag = (row.stag || 0) + (G.keeper.stagT > 0 && !row.was ? 1 : 0); row.was = G.keeper.stagT > 0; }
      row.time += 1 / 60; row.lowest = Math.min(row.lowest, Math.round(P.hp));
      if (P.hp < prevHp) {
        row.dmg += prevHp - P.hp;
        const k = G.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
        const n = G.lavaT > 0 ? 'lava' : k ? k.type : 'none'; row.killers[n] = Math.round((row.killers[n] || 0) + prevHp - P.hp);
      }
      prevHp = P.hp;
      if (row.time > limit) { row.stuck = [Math.round(P.x), Math.round(P.z), G.sector.tithe + '/' + G.sector.need, G.sector.stage]; rows.push(row); break; }
      if (tick % 600 === 0) await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); // timers crawl in a hidden tab, messages do not
    }
    clear_keys();
  }
  // leave the player's records exactly as they were
  localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
  G.modePick = settings.mode; G.diffKey = settings.diff; g.enter_title();
  return { diff, errs, rows: rows.map((r) => `r${r.run} s${r.sector} ${Math.round(r.time)}s dmg ${Math.round(r.dmg)} deaths ${r.deaths} | keeper ${r.keeper || '-'} ${Math.round(r.fight || 0)}s stag ${r.stag || 0} died ${r.gateDeaths || 0}${r.left || ''} | low ${r.lowest} end ${r.end ?? '-'} near ${JSON.stringify(r.killers)}${r.stuck ? ' STUCK ' + r.stuck : ''}${r.quit ? ' QUIT' : ''}`) };
};
