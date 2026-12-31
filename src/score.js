// The score. Every sector and every keeper has its own song: a riff, a chord walk, a tune and a form
// (build, verse, chorus, breakdown, rise). The sequencer in audio.js reads it one sixteenth at a time.
const MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYG = [0, 1, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11], DOM = [0, 1, 4, 5, 7, 8, 10], LOCR = [0, 1, 3, 5, 6, 8, 10];
const N = null, every = (n, o = 0) => [...Array(32)].map((_, i) => i).filter((i) => i % n === o);
// bass and stab are semitones over low E. prog is one scale step per two bars. tune is [sixteenth, scale step, length]
export const SONGS = [
  { // 0 BLOODWORKS: the march in
    bpm: 174, scale: MINOR, prog: [0, 0, 5, 6], voice: 'lead', kick: [...every(2), 3, 11, 19, 27], snare: [4, 12, 20, 28, 31],
    bass: [0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 5, 3, 2, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 7, 5, 3, 0], stab: { 0: 0, 16: 0, 24: 5 },
    tune: [[0, 4, 6], [6, 3, 2], [8, 2, 6], [14, 1, 2], [16, 2, 4], [20, 4, 4], [24, 7, 8]] },
  { // 1 FURNACE PITS: machines
    bpm: 180, scale: PHRYG, prog: [0, 1, 0, 3], voice: 'lead', clang: [2, 7, 10, 18, 23, 26, 30], kick: [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 14, 16, 17, 18, 19, 20, 22, 24, 25, 26, 27, 28, 30], snare: [4, 12, 20, 28],
    bass: [0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 0, 5, 3, 2, 0, 1, 0, 0, 1, 0, 0, 0, 6, 0, 0, 0, 5, 3, 0, 2, 1, 0], stab: { 0: 0, 8: 1, 16: 0, 24: 3 },
    tune: [[0, 0, 3], [3, 1, 3], [6, 2, 2], [8, 4, 8], [16, 5, 3], [19, 4, 3], [22, 2, 2], [24, 1, 8]] },
  { // 2 THRONE OF ASH
    bpm: 186, scale: HARM, prog: [0, 5, 3, 4], voice: 'lead', kick: every(1).filter((i) => i < 16 || i > 23 || i % 2 === 0), snare: [4, 12, 20, 28],
    bass: [0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 6, 5, 3, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 7, 5, 0, 0, 6, 0], stab: { 0: 0, 12: 0, 16: 0, 20: 6, 28: 7 },
    tune: [[0, 7, 4], [4, 6, 4], [8, 7, 4], [12, 4, 4], [16, 5, 4], [20, 4, 4], [24, 2, 4], [28, 1, 4]] },
  { // 3 BONE CATHEDRAL: a mass, with drums
    bpm: 158, scale: HARM, prog: [0, 3, 5, 4], voice: 'organ', kick: [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30], snare: [8, 24], bell: [0],
    bass: [0, N, N, 0, N, N, 3, N, 0, N, N, 0, N, 5, N, 3, 0, N, N, 0, N, N, 3, N, 0, N, 7, N, 6, 5, 3, N], stab: { 0: 0, 8: 3, 16: 0, 24: 5 },
    tune: [[0, 4, 3], [3, 5, 3], [6, 4, 2], [8, 7, 6], [14, 6, 2], [16, 5, 3], [19, 4, 3], [22, 3, 2], [24, 4, 8]] },
  { // 4 GILDED VAULT: a stomp for a rich king
    bpm: 168, scale: DOM, prog: [0, 1, 0, 6], voice: 'brass', kick: [0, 2, 4, 7, 8, 10, 12, 15, 16, 18, 20, 23, 24, 26, 28, 30, 31], snare: [4, 12, 20, 28],
    bass: [0, 0, 12, 0, 0, 3, 0, 0, 0, 0, 12, 0, 5, 3, 2, 0, 0, 0, 12, 0, 0, 3, 0, 6, 0, 0, 12, 5, 7, 6, 5, 3], stab: { 0: 0, 8: 7, 16: 0, 24: 10 },
    tune: [[0, 0, 2], [2, 1, 2], [4, 2, 4], [8, 4, 6], [14, 3, 2], [16, 2, 2], [18, 3, 2], [20, 2, 2], [22, 1, 2], [24, 0, 8]] },
  { // 5 THE ABYSS: falling
    bpm: 194, scale: LOCR, prog: [0, 6, 5, 4], voice: 'lead', kick: every(1), snare: [...every(4, 2), 4, 12, 20, 28],
    bass: [12, 0, 11, 0, 10, 0, 9, 0, 8, 0, 7, 0, 6, 5, 4, 3, 12, 0, 11, 0, 10, 0, 9, 0, 8, 7, 6, 5, 4, 3, 2, 1], stab: { 0: 12, 8: 8, 16: 12, 24: 0 },
    tune: [[0, 7, 8], [8, 6, 8], [16, 4, 6], [22, 5, 2], [24, 3, 8]] },
  { // 6 the tyrant: boots
    bpm: 150, scale: PHRYG, prog: [0, 0, 1, 6], voice: 'brass', boss: true, kick: [0, 2, 3, 6, 8, 10, 11, 14, 16, 18, 19, 22, 24, 26, 27, 28, 30], snare: [4, 12, 20, 28],
    bass: [0, N, 0, 0, N, 0, 0, N, 0, N, 0, 0, 1, N, 0, N, 0, N, 0, 0, N, 0, 0, N, 3, N, 3, 3, 1, N, 1, N], stab: { 0: 0, 8: 0, 16: 0, 24: 1 },
    tune: [[0, 0, 4], [4, 0, 2], [6, 1, 2], [8, 4, 8], [16, 3, 4], [20, 2, 2], [22, 1, 2], [24, 0, 8]] },
  { // 7 the warden: a funeral that got up
    bpm: 164, scale: HARM, prog: [0, 5, 3, 4], voice: 'organ', boss: true, bell: [0, 16], kick: [0, 3, 6, 8, 9, 10, 14, 16, 19, 22, 24, 25, 26, 28, 30], snare: [8, 24, 30],
    bass: [0, 0, N, 0, 0, N, 0, N, 0, 0, 0, 0, 3, 2, 0, N, 0, 0, N, 0, 0, N, 0, N, 5, 5, 3, 3, 2, 2, -1, N], stab: { 0: 0, 16: 0 },
    tune: [[0, 7, 3], [3, 6, 3], [6, 7, 2], [8, 4, 8], [16, 5, 2], [18, 4, 2], [20, 3, 2], [22, 2, 2], [24, 1, 4], [28, 4, 4]] },
  { // 8 the matron: something under the floor
    bpm: 176, scale: LOCR, prog: [0, 1, 0, 4], voice: 'bell', boss: true, kick: every(2).concat([1, 5, 9, 17, 21, 25, 29, 31]), snare: [6, 12, 22, 28],
    bass: [0, 1, 0, N, 0, 1, 0, N, 0, 1, 3, 1, 0, N, 6, N, 0, 1, 0, N, 0, 1, 0, N, 6, 5, 3, 1, 0, N, 1, N], stab: { 0: 0, 14: 6, 30: 1 },
    tune: [[0, 0, 1], [1, 1, 1], [2, 2, 1], [3, 1, 1], [6, 4, 2], [8, 0, 1], [9, 1, 1], [10, 2, 1], [11, 4, 1], [14, 5, 2], [16, 7, 1], [17, 5, 1], [18, 4, 1], [19, 2, 1], [22, 1, 2], [24, 0, 6]] },
  { // 9 the judge: the hammer falls on one
    bpm: 140, scale: MINOR, prog: [0, 5, 2, 6], voice: 'brass', boss: true, clang: [0, 16], bell: [0], kick: [0, 1, 6, 7, 8, 14, 16, 17, 22, 23, 24, 26, 28, 29, 30, 31], snare: [8, 24],
    bass: [0, 0, 0, N, 0, 0, 0, 0, N, 0, 0, N, 3, N, 2, N, 0, 0, 0, N, 0, 0, 0, 0, N, 0, 5, N, 3, 3, 2, 2], stab: { 0: 0, 8: 0, 16: 0, 24: 0 },
    tune: [[0, 0, 6], [6, 2, 2], [8, 4, 8], [16, 5, 6], [22, 4, 2], [24, 2, 4], [28, 1, 4]] },
  { // 10 the seraph: heaven, on fire
    bpm: 200, scale: HARM, prog: [0, 3, 5, 4], voice: 'lead', boss: true, bell: [0, 8, 16, 24], kick: [0, 1, 2, 3, 6, 7, 8, 10, 11, 14, 16, 17, 18, 19, 22, 23, 24, 26, 28, 29, 30, 31], snare: [8, 24, 31],
    bass: [0, 0, 0, 0, N, 0, 0, 1, 0, 0, N, 0, 6, 5, 1, 0, 0, 0, 0, 0, N, 0, 0, 1, 0, 0, N, 3, 8, 7, 6, 1], stab: { 0: 12, 12: 12, 16: 12, 28: 18 },
    tune: [[0, 7, 4], [4, 9, 4], [8, 11, 6], [14, 9, 2], [16, 8, 4], [20, 6, 4], [24, 7, 8]] },
];
// the title, the pause and the grave: no drums but a heart
export const DIRGE = { bpm: 84, scale: HARM, prog: [0, 5, 3, 4], voice: 'bell', dirge: true, kick: [], snare: [], bass: [], stab: {}, tune: [[0, 4, 4], [6, 3, 2], [8, 2, 6], [16, 1, 4], [22, 2, 2], [24, 0, 8]] };
// one letter is four bars. Keepers skip the slow walk in, and never let go for long
export const FORM = 'IVVCCBRCC', BOSS_FORM = 'VCCVBRCC';

export const SCORE = {
  _song() { return this.intensity > 0 ? SONGS[this.track] : DIRGE; },
  _sched(tr, step, t, d) {
    const s = step % 32, inBar = step % 16, form = tr.dirge ? 'D' : tr.boss ? BOSS_FORM : FORM, sec = form[Math.floor(step / 64) % form.length], at = step % 64;
    const deg = tr.prog[Math.floor(step / 32) % 4], lift = tr.boss ? this.phase * 1 : 0, sc = tr.scale, hot = this.heat > 0.55;
    const note = (k) => 40 + lift + sc[((k % 7) + 7) % 7] + 12 * Math.floor(k / 7), hz = (m) => 440 * Math.pow(2, (m - 69) / 12), move = sc[deg] > 6 ? sc[deg] - 12 : sc[deg];
    if (sec === 'D') {
      if (s % 16 === 0) { this._kick(t, 0.35); this._kick(t + d * 1.6, 0.22); }
      if (s === 0) { this._choir(t, [0, 2, 4].map((k) => hz(note(deg + k) + 12)), d * 34, 0.1); this._sub(t, hz(note(deg) - 12), d * 32, 0.3); }
      if (Math.floor(step / 128) % 2) for (const n of tr.tune) if (n[0] === s) this._bell(t, hz(note(n[1]) + 24), 0.08);
      return;
    }
    const full = sec === 'C', slow = sec === 'B', rise = sec === 'R', intro = sec === 'I';
    if (at === 0 && !intro) { this._crash(t, full ? 0.5 : 0.3); if (full) this._boom(t, 0.8); }
    if (at === 0 || inBar === 0 || inBar === 8) this._mark(t, at === 0 && full ? 1.5 : full ? 1 : 0.65);
    // drums
    if (slow) { if (s === 0 || s === 22) this._kick(t, 0.9); if (s === 16) { this._snare(t, 0.7); this._boom(t, 0.4); } if ([6, 10, 12, 14, 26, 28, 30].includes(s)) this._tom(t, 150 - (s % 16) * 5, 0.45); }
    else if (rise) { if (at % (at < 32 ? 4 : at < 48 ? 2 : 1) === 0) { this._snare(t, 0.2 + 0.5 * at / 64); this._kick(t, 0.5); } if (at === 0) this._riser(t, d * 64, 0.34); }
    else {
      if (intro ? s % 4 === 0 : tr.kick.includes(s)) this._kick(t, 0.8);
      if (!intro && tr.snare.includes(s)) this._snare(t, full ? 0.66 : 0.56);
      if (s % 2 === 0) this._hat(t, s % 4 === 2 ? 0.2 : 0.11, full ? s % 4 === 0 : s % 8 === 6);
      if (at >= 58 && at % 2 === 0) this._tom(t, 210 - (at - 58) * 16, 0.55); // the fill that walks you into the next part
    }
    if (tr.clang && tr.clang.includes(s) && !slow) this._clang(t, 0.12);
    if (tr.bell && tr.bell.includes(s) && (full || slow)) this._bell(t, hz(note(deg) + 24), 0.09);
    // guitars
    const b = tr.bass[s];
    if (b !== null && !slow && !(rise && at >= 60)) this._chug(t, hz(40 + lift + b + move), 0.105, (s % 4 === 0 ? 0.25 : 0.19) * (full ? 0.85 : 1), s % 4 === 0);
    if (tr.stab[s] !== undefined && (full || sec === 'V')) this._stab(t, hz(40 + lift + tr.stab[s] + move), 0.42, 0.13);
    // the big part
    if (s === 0 && (full || slow || rise || hot)) this._choir(t, [0, 2, 4].map((k) => hz(note(deg + k) + 12)), d * 31, full ? 0.2 : slow ? 0.12 : 0.09);
    if (s === 0 && slow) this._sub(t, hz(note(deg) - 12), d * 30, 0.17);
    if (full || slow || (hot && sec === 'V' && at >= 32)) for (const n of tr.tune) if (n[0] === s) {
      const f = hz(note(n[1] + deg) + 24), len = d * n[2] * 0.96;
      this['_' + tr.voice](t, f, tr.voice === 'bell' ? 0.17 : tr.voice === 'organ' ? 0.14 : 0.16, len);
      if (full && Math.floor(step / 64) % form.length === form.length - 1 && tr.voice !== 'organ') this['_' + tr.voice](t, hz(note(n[1] + deg + 2) + 24), 0.07, len); // last chorus: a second voice a third above
    }
  },
  // light that follows the drums: 0 at rest, up to 1.5 on the hit that opens a chorus
  _mark(t, k) { this._marks = (this._marks || []).filter((m) => m.t > t - 1.2); this._marks.push({ t, k }); },
  pulse() { if (this._want && !this.noMusic) return this.loudness(); if (!this.ctx || !this._marks || !(this.intensity > 0)) return 0; let v = 0; const now = this.ctx.currentTime; for (const m of this._marks) if (m.t <= now) v = Math.max(v, m.k * Math.exp((m.t - now) * 7)); return v; },
  // ---- voices
  _osc(type, f, t, end, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.start(t); o.stop(end); return o; },
  _amp(t, a, vol, hold, rel, wet = 0) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, hold)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, hold) + rel); g.connect(this.musicBus); if (wet && this.hall) { const w = this.ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.hall); } return g; },
  _filt(type, f, q) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; },
  _lead(t, f, vol, len) {
    const end = t + len + 0.2, sh = this.ctx.createWaveShaper(), pre = this.ctx.createGain(), lp = this._filt('lowpass', 3600, 1.2), g = this._amp(t, 0.012, vol, len, 0.14, 0.5); sh.curve = this._dist; pre.gain.value = 0.35;
    const vib = this._osc('sine', 5.6, t, end), vg = this.ctx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(len > 0.3 ? 14 : 0, t + Math.min(0.4, len)); vib.connect(vg);
    for (const det of [-8, 8]) { const o = this._osc('sawtooth', f, t, end, det); vg.connect(o.detune); o.connect(pre); } pre.connect(sh); sh.connect(lp); lp.connect(g);
  },
  _brass(t, f, vol, len) { const end = t + len + 0.25, lp = this._filt('lowpass', 500, 1), g = this._amp(t, 0.03, vol * 1.25, len, 0.18, 0.6); lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(3200, t + 0.07); lp.frequency.linearRampToValueAtTime(1500, t + 0.07 + len); for (const [m, det] of [[0.5, -5], [0.5, 6], [1, 0], [0.25, 0]]) this._osc('sawtooth', f * m, t, end, det).connect(lp); lp.connect(g); },
  _organ(t, f, vol, len) { const g = this._amp(t, 0.02, vol, len, 0.12, 0.8), end = t + len + 0.2; for (const [m, v] of [[0.5, 0.8], [1, 1], [2, 0.6], [3, 0.3], [4, 0.28]]) { const k = this.ctx.createGain(); k.gain.value = v; this._osc(m > 2 ? 'sine' : 'triangle', f * m, t, end, m * 2).connect(k); k.connect(g); } },
  _bell(t, f, vol) { for (const [m, v, r] of [[1, 1, 1.8], [2.01, 0.6, 1.2], [2.76, 0.45, 0.8], [5.4, 0.2, 0.4]]) this._osc('sine', f * m, t, t + r + 0.1).connect(this._amp(t, 0.003, vol * v, 0.003, r, 0.7)); },
  // men in a stone room: detuned saws through the shape of an open mouth
  _choir(t, notes, len, vol) {
    const end = t + len + 0.7, g = this._amp(t, Math.min(0.35, len * 0.2), vol, len, 0.5, 0.9), src = this.ctx.createGain(); src.gain.value = 0.6;
    for (const f of notes) for (const det of [-11, 9]) this._osc('sawtooth', f, t, end, det + (Math.random() - 0.5) * 6).connect(src); this._osc('sawtooth', notes[0] / 2, t, end, 4).connect(src);
    for (const [fr, q, v] of [[620, 5, 1.5], [1080, 7, 0.9], [2500, 9, 0.35]]) { const b = this._filt('bandpass', fr, q), k = this.ctx.createGain(); k.gain.value = v; src.connect(b); b.connect(k); k.connect(g); }
  },
  _sub(t, f, len, vol) { this._osc('sine', f, t, t + len + 0.4).connect(this._amp(t, 0.1, vol, len, 0.3)); },
  _tom(t, f, vol) { const o = this._osc('sine', f * 1.6, t, t + 0.4); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.2); o.connect(this._amp(t, 0.003, vol, 0.01, 0.3, 0.35)); this._noise_hit(0.05, vol * 0.3, { t, f0: 700, q: 0.8, dest: this.musicBus }); },
  _boom(t, vol) { const o = this._osc('sine', 90, t, t + 1.3); o.frequency.exponentialRampToValueAtTime(26, t + 0.7); o.connect(this._amp(t, 0.004, vol, 0.05, 1.1, 0.4)); },
  _crash(t, vol) { this._noise_hit(1.5, vol * 0.5, { t, f0: 5200, type: 'highpass', q: 0.4, dest: this.musicBus }); this._noise_hit(0.5, vol * 0.4, { t, f0: 3000, q: 0.5, dest: this.hall || this.musicBus }); },
  _clang(t, vol) { for (const m of [1, 1.48, 2.21]) this._osc('square', 520 * m, t, t + 0.3).connect(this._amp(t, 0.002, vol / m * 0.6, 0.004, 0.22, 0.5)); },
  _riser(t, len, vol) { this._noise_hit(0.1, vol, { t: t + len - 0.12, f0: 7000, type: 'highpass', dest: this.musicBus }); const f = this._filt('bandpass', 300, 1.4), s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this._noise; s.loop = true; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6500, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * 0.97); g.gain.linearRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t); s.stop(t + len + 0.05); },
};
