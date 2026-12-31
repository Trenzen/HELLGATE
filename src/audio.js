// HELLGATE audio. Recordings (samples.js) come first; under and behind them sits a full synth: one voice for every
// sound, and a step sequencer that can play the whole score by itself if the music files are missing.

import { SCORE, SONGS } from './score.js';
import { SAMPLES } from './samples.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.muted = false;
    this.musicVolume = 0.6;
    this.sfxVolume = 0.9;
    this.track = 0;
    this.intensity = 1; // 0 = menu/idle, 1 = combat
    this.heat = 0; // 0..1, drives music filter and gain with chain + pressure
    this.phase = 0; // a keeper's phase: the song climbs with it
    this._timer = null;
    this._step = 0;
    this._next = 0;
    this._noise = null;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    try { this.ctx = new AC(); } catch (e) { this.enabled = false; return; }
    const ctx = this.ctx;
    // master chain
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 18; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.18;
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 1;
    this.comp.connect(this.master); this.master.connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.sfxVolume; this.sfxBus.connect(this.comp);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0;     this.musicFilter = ctx.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 18000;
    this.musicBus.connect(this.musicFilter); this.musicFilter.connect(this.comp);
    // a stone hall for the choir, the bells and the tunes to stand in
    const rl = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, rl, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < rl; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.45; q[i] = lp * Math.pow(1 - i / rl, 2.6); } }
    this.hall = ctx.createConvolver(); this.hall.buffer = ir; const hg = ctx.createGain(); hg.gain.value = 0.5; this.hall.connect(hg); hg.connect(this.musicBus);
    // noise buffer (1.5 s white noise)
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._noise = buf;
    // distortion curve
    const n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 5.5); }
    this._dist = curve;
    this._next = ctx.currentTime + 0.08;
    this._boot_samples();
    this._apply_music_gain();
    this._timer = setInterval(() => this._tick(), 25);
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }

  set_muted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03); }
  set_music_volume(v) { this.musicVolume = v; this._apply_music_gain(); }
  set_sfx_volume(v) { this.sfxVolume = v; if (this.sfxBus) this.sfxBus.gain.value = v; }

  _apply_music_gain() {
    if (!this.ctx) return;
    const heat = this.heat || 0;
    const target = (this.muted ? 0 : 1) * this.musicVolume * (this.intensity > 0 ? 0.42 + 0.12 * heat : 0.22);
    this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }
  set_intensity(v) { this.intensity = v; this._apply_music_gain(); if (this.musicFilter) this.musicFilter.frequency.setTargetAtTime(v > 0 ? 9000 + 9000 * (this.heat || 0) : 5000, this.ctx.currentTime, 0.2); }
  set_heat(h) {
    this.heat = h < 0 ? 0 : h > 1 ? 1 : h;
    if (!this.ctx) return;
    this._apply_music_gain();
    if (this.musicFilter) this.musicFilter.frequency.setTargetAtTime(this.intensity > 0 ? 9000 + 9000 * this.heat : 5000, this.ctx.currentTime, 0.25);
  }
  set_track(i) { this.track = i % SONGS.length; this.phase = 0; this._step = 0; this._apply_music_gain(); }

  // ------------------------------------------------------------ low-level voices
  _env(g, t, a, peak, d, dest) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(dest || this.sfxBus);
  }
  _tone(type, f0, f1, dur, vol, opts = {}) {
    const ctx = this.ctx, t = (opts.t ?? ctx.currentTime) + (opts.delay || 0);
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur * (opts.glide || 1));
    const g = ctx.createGain();
    o.connect(g);
    let out = g;
    if (opts.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lp; g.connect(f); out = f; }
    this._env(g, t, opts.a ?? 0.004, vol, dur, out);
    o.start(t); o.stop(t + dur + 0.08);
    return o;
  }
  _noise_hit(dur, vol, opts = {}) {
    const ctx = this.ctx, t = (opts.t ?? ctx.currentTime) + (opts.delay || 0);
    const s = ctx.createBufferSource(); s.buffer = this._noise; s.loop = true;
    s.playbackRate.value = opts.rate || 1;
    const f = ctx.createBiquadFilter(); f.type = opts.type || 'bandpass';
    f.frequency.setValueAtTime(Math.max(20, opts.f0 || 1200), t);
    if (opts.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + dur * (opts.sweep || 1));
    f.Q.value = opts.q ?? 0.9;
    const g = ctx.createGain();
    s.connect(f); f.connect(g);
    this._env(g, t, opts.a ?? 0.003, vol, dur, opts.dest || this.sfxBus);
    s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.1);
    return s;
  }

  // ------------------------------------------------------------ SFX
  play(name, vol = 1, pitch = 1) {
    if (!this.enabled || !this.ctx || this.muted) return;
    this.resume(); const under = this._sample(name, vol, pitch), fn = SFX[name];
    if (fn && under !== 0) fn(this, under < 0 ? vol : vol * under, pitch);
  }

  // same voice, placed: pan -1 (left) .. 1 (right); sounds from behind are muffled so you know to turn
  play_at(name, vol, pitch, pan = 0, behind = false) {
    if (!this.enabled || !this.ctx || this.muted) return;
    const bus = this.sfxBus;
    this.sfxBus = this._placed(Math.round(pan * 4), behind);
    try { this.play(name, vol, pitch); } finally { this.sfxBus = bus; }
  }
  _placed(slot, behind) {
    if (!this.ctx.createStereoPanner) return this.sfxBus;
    const k = slot + (behind ? 'b' : 'f');
    this._spots = this._spots || {};
    if (!this._spots[k]) {
      const pan = this.ctx.createStereoPanner(); pan.pan.value = slot / 4 * 0.85; pan.connect(this.sfxBus);
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = behind ? 1700 : 20000; f.connect(pan);
      this._spots[k] = f;
    }
    return this._spots[k];
  }

  // a held sound (a spinning barrel, a charging coil, a flame). Call it every tick; stop calling and it fades.
  loop(name, vol, pitch = 1) {
    if (!this.enabled || !this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime; this._loops = this._loops || {}; let L = this._loops[name];
    if (!L) {
      const D = { spin: ['sawtooth', 92, 700], charge: ['triangle', 320, 4000], flame: [null, 420, 0], saw: ['sawtooth', 210, 1500] }[name]; if (!D) return;
      const g = ctx.createGain(), f = ctx.createBiquadFilter(); g.gain.value = 0; f.type = D[0] ? 'lowpass' : 'bandpass'; f.Q.value = D[0] ? 1 : 0.6; f.frequency.value = D[2] || D[1];
      const src = D[0] ? ctx.createOscillator() : ctx.createBufferSource(); if (D[0]) src.type = D[0]; else { src.buffer = this._noise; src.loop = true; }
      src.connect(f); f.connect(g); g.connect(this.sfxBus); src.start(); L = this._loops[name] = { g, f, src, D };
    }
    L.last = t; L.g.gain.setTargetAtTime(vol * 0.22 * (L.D[0] ? 1 : 3), t, 0.03);
    if (L.D[0]) L.src.frequency.setTargetAtTime(L.D[1] * pitch, t, 0.03); else L.f.frequency.setTargetAtTime(L.D[1] * pitch * (0.85 + Math.random() * 0.4), t, 0.05);
  }
  _fade_loops() { for (const k in this._loops || {}) { const L = this._loops[k]; if (L.last && this.ctx.currentTime - L.last > 0.09) { L.last = 0; L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); } } }

  // ------------------------------------------------------------ music
  _tick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._fade_loops();
    if (this._mix()) { this._next = this.ctx.currentTime + 0.05; return; }
    const tr = this._song();
    if (tr !== this._was) { this._was = tr; const s = this._held || 0; this._held = tr.dirge ? this._step : 0; this._step = tr.dirge ? 0 : this._step && s ? s - s % 64 : 0; } // the fight picks up where the pause left it
    const stepDur = 60 / tr.bpm / 4;
    while (this._next < this.ctx.currentTime + (document.hidden ? 1.4 : 0.14)) {
      if (this._next < this.ctx.currentTime - 0.25) this._next = this.ctx.currentTime + 0.03; // recover after tab sleep
      this._sched(tr, this._step, this._next, stepDur);
      this._step++;
      this._next += stepDur;
    }
  }

  _kick(t, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.085);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.2);
    this._noise_hit(0.02, vol * 0.25, { t, f0: 2400, q: 0.7, dest: this.musicBus });
  }
  _snare(t, vol) {
    this._noise_hit(0.15, vol, { t, f0: 1900, type: 'bandpass', q: 0.7, dest: this.musicBus });
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.07);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol * 0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.12);
  }
  _hat(t, vol, open) {
    this._noise_hit(open ? 0.14 : 0.032, vol, { t, f0: 7800, type: 'highpass', q: 0.5, dest: this.musicBus });
  }
  _chug(t, freq, dur, vol, accent) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    const shaper = ctx.createWaveShaper(); shaper.curve = this._dist; shaper.oversample = '2x';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(accent ? 2200 : 1300, t); lp.frequency.exponentialRampToValueAtTime(accent ? 900 : 520, t + dur);
    lp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pre = ctx.createGain(); pre.gain.value = 0.55;
    for (const [mul, det, type, lv] of [[1, 0, 'sawtooth', 1], [1, 7, 'sawtooth', 0.8], [0.5, 0, 'square', 0.5]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq * mul; o.detune.value = det;
      const og = ctx.createGain(); og.gain.value = lv;
      o.connect(og); og.connect(pre); o.start(t); o.stop(t + dur + 0.08);
    }
    pre.connect(shaper); shaper.connect(lp); lp.connect(g); g.connect(this.musicBus);
  }
  _stab(t, freq, dur, vol) {
    const ctx = this.ctx;
    const shaper = ctx.createWaveShaper(); shaper.curve = this._dist; shaper.oversample = '2x';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(800, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pre = ctx.createGain(); pre.gain.value = 0.32;
    for (const mul of [1, 1.4983, 2, 3]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * mul; o.detune.value = (Math.random() - 0.5) * 10;
      o.connect(pre); o.start(t); o.stop(t + dur + 0.1);
    }
    pre.connect(shaper); shaper.connect(lp); lp.connect(g); g.connect(this.musicBus);
  }
}

Object.assign(AudioEngine.prototype, SCORE, SAMPLES);

// Each SFX receives (engine, volume, pitch).
const SFX = {
  ripper(a, v, p = 1) { // cloth and tin tearing
    a._noise_hit(0.06, 0.4 * v, { f0: 3400 * p, f1: 900, q: 1.6, sweep: 0.8 });
    a._tone('sawtooth', 240 * p, 70, 0.055, 0.32 * v, { lp: 1700 });
    a._tone('sine', 130, 48, 0.07, 0.36 * v);
    a._noise_hit(0.02, 0.2 * v, { f0: 6000, type: 'highpass', delay: 0.03 });
  },
  shred(a, v, p = 1) {
    for (let i = 0; i < 3; i++) a._noise_hit(0.07, 0.6 * v, { f0: 2800 * p, f1: 700, q: 1.8, delay: i * 0.03 });
    a._tone('sawtooth', 210 * p, 50, 0.2, 0.4 * v, { lp: 900 }); a._noise_hit(0.2, 0.4 * v, { f0: 500, f1: 120, type: 'lowpass' });
  },
  scatter(a, v) { // a door kicked off its hinges
    a._noise_hit(0.45, 1.1 * v, { f0: 3400, f1: 130, type: 'lowpass', q: 0.6 });
    a._noise_hit(0.04, 0.9 * v, { f0: 1800, q: 0.6 });
    a._tone('sine', 165, 28, 0.36, 1.1 * v);
    a._tone('sawtooth', 100, 34, 0.18, 0.5 * v, { lp: 600 });
    a._noise_hit(0.7, 0.16 * v, { f0: 700, f1: 200, type: 'bandpass', q: 0.5, delay: 0.12, a: 0.05 }); // the room answers
  },
  doom(a, v) { const t = a.ctx.currentTime, b = a.musicBus; a.musicBus = a.sfxBus; try { a._choir(t, [82.4, 123.5, 164.8, 174.6], 1.5, 0.3 * v); a._boom(t, v); a._bell(t, 164.8, 0.2 * v); } finally { a.musicBus = b; } }, // the choir sees it first
  triumph(a, v) { const t = a.ctx.currentTime, b = a.musicBus; a.musicBus = a.sfxBus; try { [[0, 329.6], [0.16, 392], [0.32, 493.9], [0.5, 659.3]].forEach(([o, f], i) => a._brass(t + o, f, 0.2 * v, i === 3 ? 1.3 : 0.14)); a._choir(t + 0.5, [164.8, 207.7, 246.9], 1.4, 0.3 * v); a._boom(t + 0.5, v); a._crash(t + 0.5, 0.5 * v); } finally { a.musicBus = b; } },
  pump(a, v) { a._noise_hit(0.05, 0.4 * v, { f0: 1500, q: 1.6, delay: 0.34 }); a._noise_hit(0.05, 0.5 * v, { f0: 2300, q: 1.6, delay: 0.47 }); a._tone('square', 150, 90, 0.04, 0.2 * v, { lp: 900, delay: 0.47 }); },
  vulcan(a, v, p = 1) {
    a._noise_hit(0.035, 0.36 * v, { f0: 2100 * p, f1: 900, q: 0.8, sweep: 0.8 });
    a._tone('square', 118 * p, 66, 0.036, 0.34 * v, { lp: 1300 });
    a._tone('sine', 88 * p, 52, 0.045, 0.3 * v);
  },
  steam(a, v) { a._noise_hit(1.4, 0.55 * v, { f0: 5200, f1: 1800, type: 'highpass', q: 0.7, a: 0.02 }); a._tone('sawtooth', 160, 46, 0.5, 0.25 * v, { lp: 700 }); },
  thump(a, v) { // a tube, then nothing
    a._tone('sine', 210, 34, 0.34, 1.1 * v, { glide: 0.6 });
    a._tone('triangle', 96, 38, 0.22, 0.5 * v, { lp: 500 });
    a._noise_hit(0.22, 0.45 * v, { f0: 420, f1: 80, type: 'lowpass' });
    a._noise_hit(0.05, 0.3 * v, { f0: 1500, q: 2, delay: 0.4 });
  },
  boing(a, v) { a._tone('sine', 130, 300, 0.09, 0.6 * v); a._tone('sine', 300, 70, 0.18, 0.6 * v, { delay: 0.07 }); a._noise_hit(0.1, 0.35 * v, { f0: 700, f1: 200, type: 'lowpass' }); },
  nova(a, v) {
    a._tone('sawtooth', 3200, 120, 0.5, 0.36 * v, { glide: 0.6 });
    a._tone('sawtooth', 3230, 126, 0.5, 0.24 * v, { glide: 0.6 });
    a._tone('square', 540, 60, 0.4, 0.26 * v, { lp: 1500 });
    a._noise_hit(0.4, 0.5 * v, { f0: 5200, f1: 500, type: 'bandpass', q: 1.4 });
    a._tone('sine', 95, 28, 0.55, 0.9 * v);
  },
  nova_pop(a, v, p = 1) { a._tone('sine', 900 * p, 180 * p, 0.2, 0.5 * v); a._tone('sine', 120, 38, 0.24, 0.8 * v); a._noise_hit(0.2, 0.4 * v, { f0: 3000 * p, f1: 600, q: 1.2 }); },
  rail(a, v, p = 1) { // whip crack, then thunder
    a._noise_hit(0.05, 1.1 * v, { f0: 6200, f1: 2600, type: 'highpass', q: 0.6 });
    a._tone('sawtooth', 4200 * p, 140, 0.32, 0.4 * v, { glide: 0.5 });
    a._tone('sine', 180, 24, 0.6, 1.1 * v);
    a._noise_hit(0.9, 0.4 * v, { f0: 1200, f1: 90, type: 'lowpass', delay: 0.05 });
    a._tone('square', 74, 34, 0.3, 0.35 * v, { lp: 600 });
  },
  charged(a, v) { a._tone('square', 1320, 1320, 0.06, 0.25 * v, { lp: 4000 }); a._tone('square', 1760, 1760, 0.12, 0.25 * v, { lp: 5000, delay: 0.06 }); },
  pyre(a, v) { a._noise_hit(0.12, 0.3 * v, { f0: 260 + Math.random() * 300, f1: 900, q: 0.7 }); },
  saw(a, v) { a._tone('sawtooth', 300, 900, 0.18, 0.3 * v, { lp: 3600 }); a._tone('triangle', 1900, 2300, 0.35, 0.25 * v); a._noise_hit(0.1, 0.5 * v, { f0: 3000, q: 1.2 }); a._tone('sine', 140, 50, 0.12, 0.5 * v); },
  saw_wall(a, v, p = 1) { a._tone('triangle', 2600 * p, 2100 * p, 0.35, 0.3 * v); a._tone('triangle', 3900 * p, 3300 * p, 0.2, 0.16 * v); a._noise_hit(0.05, 0.5 * v, { f0: 4200, q: 1 }); },
  saw_flesh(a, v, p = 1) { a._noise_hit(0.16, 0.6 * v, { f0: 1500 * p, f1: 300, q: 1.4 }); a._tone('sawtooth', 260 * p, 120, 0.14, 0.3 * v, { lp: 1200 }); },
  saw_catch(a, v) { a._noise_hit(0.04, 0.6 * v, { f0: 2400, q: 1.6 }); a._tone('triangle', 880, 1760, 0.12, 0.35 * v); a._tone('sine', 110, 60, 0.1, 0.6 * v); },
  hit_tick(a, v, p = 1) { a._tone('square', 1500 * p, 1100 * p, 0.022, 0.16 * v, { lp: 3600 }); },
  crit(a, v, p = 1) {
    a._tone('triangle', 2100 * p, 2100 * p, 0.09, 0.4 * v);
    a._tone('sine', 3150 * p, 3150 * p, 0.12, 0.22 * v, { delay: 0.012 });
  },
  kill_tick(a, v, p = 1) {
    a._tone('square', 620 * p, 310 * p, 0.07, 0.24 * v, { lp: 2400 });
    a._tone('sine', 180, 60, 0.1, 0.45 * v);
  },
  explosion(a, v) {
    a._noise_hit(0.85, 1.0 * v, { f0: 1500, f1: 55, type: 'lowpass', q: 0.5 });
    a._noise_hit(0.25, 0.55 * v, { f0: 320, q: 0.6 });
    a._tone('sine', 115, 26, 0.55, 0.95 * v);
    a._tone('sawtooth', 70, 28, 0.3, 0.35 * v, { lp: 380 });
  },
  fireball_hit(a, v) {
    a._noise_hit(0.38, 0.55 * v, { f0: 1300, f1: 140, type: 'lowpass', q: 0.6 });
    a._tone('sine', 170, 48, 0.26, 0.55 * v);
  },
  imp_fire(a, v) {
    a._noise_hit(0.34, 0.4 * v, { f0: 420, f1: 1500, type: 'bandpass', q: 1.2, sweep: 0.55 });
    a._tone('sawtooth', 320, 140, 0.3, 0.22 * v, { lp: 1100 });
  },
  grunt_shot(a, v) {
    a._noise_hit(0.08, 0.34 * v, { f0: 1700, f1: 600, q: 0.8 });
    a._tone('square', 210, 80, 0.07, 0.2 * v, { lp: 900 });
  },
  enemy_pain(a, v, p = 1) {
    a._tone('sawtooth', 250 * p, 120 * p, 0.14, 0.34 * v, { lp: 1400 });
    a._noise_hit(0.1, 0.22 * v, { f0: 700 * p, q: 1.4 });
  },
  enemy_die(a, v, p = 1) {
    a._tone('sawtooth', 270 * p, 52 * p, 0.44, 0.38 * v, { lp: 1300, glide: 0.85 });
    a._noise_hit(0.4, 0.4 * v, { f0: 1000 * p, f1: 120, type: 'lowpass' });
    a._tone('sine', 120 * p, 38, 0.4, 0.4 * v);
  },
  brute_growl(a, v, p = 1) {
    a._tone('sawtooth', 125 * p, 82 * p, 0.36, 0.4 * v, { lp: 700 });
    a._tone('sawtooth', 128 * p, 76 * p, 0.34, 0.28 * v, { lp: 800, delay: 0.02 });
    a._noise_hit(0.28, 0.28 * v, { f0: 320, q: 1.1 });
  },
  matron_roar(a, v, p = 1) { for (let i = 0; i < 6; i++) a._tone('sawtooth', (380 + i * 60) * p, 120 * p, 0.12, 0.22 * v, { lp: 1900, delay: i * 0.06 }); a._tone('sawtooth', 130 * p, 46 * p, 0.8, 0.4 * v, { lp: 800 }); a._noise_hit(0.7, 0.45 * v, { f0: 2400 * p, f1: 500, q: 2.4 }); },
  judge_roar(a, v, p = 1) { a._tone('sawtooth', 82 * p, 40 * p, 1, 0.55 * v, { lp: 520 }); a._tone('square', 55 * p, 41 * p, 1, 0.4 * v, { lp: 340 }); for (const f of [220, 331, 549, 742]) a._tone('triangle', f * p, f * p * 0.99, 1.5, 0.16 * v); a._noise_hit(0.12, 0.6 * v, { f0: 2600, q: 1 }); },
  clang(a, v, p = 1) { a._tone('triangle', 1240 * p, 1180 * p, 0.3, 0.35 * v); a._tone('triangle', 1870 * p, 1800 * p, 0.2, 0.22 * v); a._noise_hit(0.04, 0.5 * v, { f0: 3800, q: 1 }); },
  hookchain(a, v) { for (let i = 0; i < 9; i++) a._noise_hit(0.03, 0.5 * v, { f0: 3000 + (i % 3) * 700, q: 3, delay: i * 0.045 }); a._tone('sawtooth', 320, 60, 0.3, 0.3 * v, { lp: 1400 }); },
  blade(a, v, p = 1) { a._tone('triangle', 2600 * p, 3600 * p, 0.7, 0.16 * v); a._noise_hit(0.7, 0.3 * v, { f0: 1800, f1: 6000, q: 3 }); a._tone('sine', 90, 40, 0.3, 0.5 * v, { delay: 0.85 }); },
  spit(a, v, p = 1) { a._noise_hit(0.12, 0.5 * v, { f0: 700 * p, f1: 1700 * p, q: 2.2 }); a._tone('sine', 340 * p, 120 * p, 0.14, 0.5 * v); },
  hatch(a, v, p = 1) { a._noise_hit(0.3, 0.6 * v, { f0: 1100 * p, f1: 240, q: 1.6 }); a._tone('sine', 190 * p, 60, 0.25, 0.6 * v); for (let i = 0; i < 4; i++) a._tone('sawtooth', 700 * p, 900 * p, 0.05, 0.12 * v, { lp: 2400, delay: 0.1 + i * 0.06 }); },
  furnace(a, v) { a._noise_hit(1.5, 0.6 * v, { f0: 160, f1: 700, type: 'lowpass', a: 0.6 }); a._tone('sawtooth', 48, 96, 1.4, 0.35 * v, { lp: 380, a: 0.5 }); },
  altar(a, v) { for (const f of [98, 147, 196, 233]) a._tone('sawtooth', f, f * 0.98, 1.6, 0.16 * v, { lp: 1100, a: 0.12 }); a._noise_hit(0.9, 0.4 * v, { f0: 300, f1: 90, type: 'lowpass' }); a._tone('sine', 70, 34, 0.9, 0.7 * v); },
  bell(a, v) { for (const [f, k] of [[146, 1], [293, 0.5], [349, 0.45], [587, 0.25], [881, 0.12]]) a._tone('sine', f, f * 0.995, 2.6 * k + 0.6, 0.42 * k * v); a._noise_hit(0.03, 0.3 * v, { f0: 2200, q: 1 }); },
  shatter(a, v, p = 1) { for (let i = 0; i < 7; i++) a._tone('triangle', (1800 + Math.random() * 2600) * p, 900 * p, 0.12, 0.16 * v, { delay: i * 0.025 }); a._noise_hit(0.3, 0.45 * v, { f0: 5200 * p, type: 'highpass' }); },
  mimic(a, v) { a._tone('sawtooth', 90, 620, 0.22, 0.5 * v, { lp: 2200 }); a._noise_hit(0.4, 0.8 * v, { f0: 1500, f1: 300, q: 1.2, delay: 0.1 }); for (let i = 0; i < 4; i++) a._noise_hit(0.03, 0.7 * v, { f0: 2800, q: 2, delay: 0.25 + i * 0.07 }); },
  tyrant_roar(a, v) {
    a._tone('sawtooth', 92, 58, 0.95, 0.55 * v, { lp: 900, glide: 0.7 });
    a._tone('sawtooth', 138, 70, 0.9, 0.4 * v, { lp: 1100, glide: 0.8, delay: 0.03 });
    a._tone('square', 46, 34, 1.0, 0.35 * v, { lp: 300 });
    a._noise_hit(0.85, 0.42 * v, { f0: 380, f1: 170, type: 'bandpass', q: 0.8 });
  },
  warden_roar(a, v) {
    for (let i = 0; i < 7; i++) a._noise_hit(0.035, 0.4 * v, { f0: 1500 - i * 110, q: 5, delay: i * 0.055 }); // bone rattle
    a._tone('sawtooth', 74, 118, 0.8, 0.5 * v, { lp: 700, glide: 0.5, delay: 0.1 });
    a._tone('square', 37, 52, 0.85, 0.35 * v, { lp: 260, delay: 0.1 });
    a._noise_hit(0.6, 0.3 * v, { f0: 260, f1: 640, type: 'bandpass', q: 1.6, delay: 0.12 });
  },
  seraph_roar(a, v) {
    for (const [f, d] of [[311, 0], [330, 0.02], [466, 0.05], [622, 0.08]]) a._tone('sawtooth', f, f * 0.5, 1.1, 0.16 * v, { lp: 2200, glide: 0.9, delay: d, a: 0.12 });
    a._tone('sine', 58, 41, 1.1, 0.7 * v); a._noise_hit(0.9, 0.25 * v, { f0: 3200, f1: 500, type: 'bandpass', q: 3 });
  },
  slam(a, v, p = 1) {
    a._tone('sine', 120 * p, 24, 0.5, 1.0 * v);
    a._noise_hit(0.4, 0.8 * v, { f0: 700 * p, f1: 70, type: 'lowpass', q: 0.6 });
    a._noise_hit(0.07, 0.6 * v, { f0: 1400 * p, q: 1.1 });
  },
  tyrant_die(a, v) {
    a._tone('sawtooth', 180, 34, 1.15, 0.6 * v, { lp: 1000, glide: 0.8 });
    a._tone('sawtooth', 240, 40, 1.05, 0.4 * v, { lp: 900, glide: 0.7, delay: 0.04 });
    a._noise_hit(1.1, 0.5 * v, { f0: 900, f1: 90, type: 'lowpass' });
    a._tone('sine', 110, 24, 0.9, 0.7 * v);
  },
  player_hurt(a, v) {
    a._tone('square', 310, 100, 0.13, 0.4 * v, { lp: 1200 });
    a._noise_hit(0.12, 0.42 * v, { f0: 640, q: 0.7 });
  },
  player_die(a, v) {
    a._tone('sawtooth', 330, 38, 1.05, 0.5 * v, { lp: 1200, glide: 0.9 });
    a._noise_hit(0.8, 0.4 * v, { f0: 800, f1: 80, type: 'lowpass' });
  },
  pickup(a, v) {
    a._tone('sine', 660, 990, 0.08, 0.3 * v);
    a._tone('sine', 990, 1320, 0.09, 0.26 * v, { delay: 0.06 });
  },
  weapon_pickup(a, v) {
    [440, 554, 659, 880, 1108].forEach((f, i) => a._tone('square', f, f, 0.1, 0.2 * v, { lp: 2200, delay: i * 0.055 }));
    a._noise_hit(0.12, 0.25 * v, { f0: 3000, q: 1 });
  },
  ammo(a, v) {
    a._noise_hit(0.03, 0.3 * v, { f0: 3200, q: 1.5 });
    a._noise_hit(0.035, 0.28 * v, { f0: 2400, q: 1.5, delay: 0.07 });
  },
  exit_locked(a, v) {
    a._tone('square', 110, 104, 0.16, 0.22 * v, { lp: 600 });
    a._tone('square', 104, 98, 0.18, 0.2 * v, { lp: 600, delay: 0.18 });
  },
  exit_unlock(a, v) {
    [110, 164.8, 220, 329.6].forEach((f, i) => a._tone('sawtooth', f, f * 1.01, 0.9, 0.2 * v, { lp: 1600, delay: i * 0.07, a: 0.03 }));
    a._noise_hit(0.7, 0.3 * v, { f0: 500, f1: 2600, type: 'bandpass', q: 1.2, sweep: 0.8, a: 0.1 });
  },
  level_clear(a, v) {
    [220, 261.6, 329.6, 440, 523.3, 659.3].forEach((f, i) => a._tone('square', f, f, 0.28, 0.18 * v, { lp: 2400, delay: i * 0.11 }));
    a._tone('sawtooth', 82.4, 82.4, 1.2, 0.25 * v, { lp: 700 });
  },
  dash_ready(a, v) {
    a._tone('sine', 520, 780, 0.07, 0.3 * v);
    a._tone('sine', 780, 1040, 0.06, 0.2 * v, { delay: 0.045 });
  },
  bounce(a, v, p = 1) {
    a._tone('sine', 300 * p, 140 * p, 0.06, 0.28 * v);
    a._noise_hit(0.025, 0.16 * v, { f0: 1500 * p, q: 1.2 });
  },
  dash(a, v) {
    a._noise_hit(0.22, 0.42 * v, { f0: 500, f1: 2600, q: 1.1, sweep: 0.8 });
    a._tone('sine', 180, 420, 0.16, 0.12 * v);
  },
  jump(a, v) { a._tone('sine', 190, 300, 0.09, 0.14 * v); },
  land(a, v) { a._tone('sine', 110, 60, 0.07, 0.22 * v); a._noise_hit(0.05, 0.15 * v, { f0: 400, q: 0.7 }); },
  step(a, v) {
    a._noise_hit(0.045, 0.13 * v, { f0: 260 + Math.random() * 120, type: 'lowpass', q: 0.8 });
    a._tone('sine', 78, 50, 0.05, 0.12 * v);
  },
  switch(a, v) {
    a._noise_hit(0.04, 0.28 * v, { f0: 2600, q: 1.2 });
    a._noise_hit(0.05, 0.22 * v, { f0: 1700, q: 1.2, delay: 0.06 });
  },
  no_ammo(a, v) {
    a._noise_hit(0.025, 0.26 * v, { f0: 2200, q: 1.2 });
    a._tone('square', 90, 80, 0.05, 0.14 * v, { lp: 500 });
  },
  menu_click(a, v) {
    a._tone('square', 520, 760, 0.07, 0.18 * v, { lp: 2000 });
  },
  locked(a, v) {
    a._tone('square', 150, 120, 0.1, 0.2 * v, { lp: 800 });
  },
  fire_loop(a, v) {
    a._tone('sawtooth', 120, 70, 0.3, 0.25 * v, { lp: 600 });
    a._noise_hit(0.3, 0.3 * v, { f0: 500, q: 0.7 });
  },
  rip(a, v) {
    a._noise_hit(0.16, 0.8 * v, { f0: 1800, f1: 160, type: 'lowpass', q: 0.7 });
    a._tone('square', 190, 52, 0.14, 0.5 * v, { lp: 700 });
    a._tone('sine', 88, 38, 0.26, 0.85 * v);
    a._noise_hit(0.08, 0.5 * v, { f0: 900, f1: 300, q: 2.2, delay: 0.05 });
  },
  rip_shove(a, v, p = 1) {
    a._noise_hit(0.14, 0.5 * v, { f0: 420 * p, f1: 1700 * p, type: 'bandpass', q: 1.3, sweep: 0.7 });
    a._tone('sine', 150 * p, 62, 0.13, 0.5 * v);
  },
  chain(a, v, p = 1) {
    a._tone('triangle', 660 * p, 660 * p, 0.07, 0.3 * v);
    a._tone('triangle', 990 * p, 990 * p, 0.1, 0.32 * v, { delay: 0.055 });
    a._tone('sine', 1320 * p, 1320 * p, 0.14, 0.2 * v, { delay: 0.11 });
  },
  feed(a, v) {
    a._tone('sine', 520, 780, 0.12, 0.4 * v);
    a._tone('sine', 780, 1170, 0.16, 0.36 * v, { delay: 0.08 });
    a._tone('triangle', 390, 390, 0.3, 0.22 * v, { delay: 0.08 });
  },
  arm(a, v) {
    a._noise_hit(0.05, 0.4 * v, { f0: 3200, q: 1.2 });
    a._tone('square', 440, 660, 0.08, 0.26 * v, { lp: 2200 });
    a._tone('square', 660, 960, 0.12, 0.22 * v, { lp: 2600, delay: 0.08 });
    a._noise_hit(0.05, 0.34 * v, { f0: 2600, q: 1.2, delay: 0.17 });
  },
  overcharge(a, v) {
    a._tone('sawtooth', 98, 420, 0.55, 0.36 * v, { lp: 2400, glide: 0.75 });
    a._tone('square', 196, 840, 0.5, 0.2 * v, { lp: 3000, glide: 0.75 });
    a._noise_hit(0.6, 0.45 * v, { f0: 500, f1: 6000, type: 'bandpass', q: 1.6, sweep: 0.8 });
    a._tone('sine', 70, 40, 0.4, 0.7 * v);
  },
  surge(a, v) {
    a._tone('sawtooth', 66, 48, 1.5, 0.5 * v, { lp: 520, glide: 1, a: 0.04 });
    a._tone('sawtooth', 99, 72, 1.4, 0.32 * v, { lp: 640, glide: 1, a: 0.04 });
    a._tone('square', 33, 28, 1.6, 0.42 * v, { lp: 220, a: 0.05 });
    a._noise_hit(1.0, 0.42 * v, { f0: 240, f1: 900, type: 'bandpass', q: 1.1, sweep: 0.6 });
  },
  tithe(a, v) {
    for (const [f, d, w] of [[196, 1.3, 0.3], [392, 1.1, 0.2], [587, 0.9, 0.14], [784, 0.7, 0.1]]) a._tone('sine', f, f, d, w * v, { a: 0.005 });
    a._tone('sawtooth', 65, 49, 1.1, 0.3 * v, { lp: 420 });
    a._noise_hit(0.5, 0.3 * v, { f0: 180, f1: 60, type: 'lowpass' });
  },
  howl(a, v, p = 1) {
    a._tone('sawtooth', 280 * p, 560 * p, 0.3, 0.22 * v, { lp: 1500, glide: 0.55, a: 0.05 });
    a._tone('sawtooth', 560 * p, 310 * p, 0.5, 0.22 * v, { lp: 1300, glide: 1, delay: 0.26, a: 0.03 });
    a._noise_hit(0.5, 0.12 * v, { f0: 800 * p, f1: 500 * p, q: 2, type: 'bandpass', delay: 0.05 });
  },
  hound_bite(a, v, p = 1) {
    a._noise_hit(0.09, 0.6 * v, { f0: 1500 * p, f1: 500 * p, q: 1.4, sweep: 0.8 });
    a._tone('square', 230 * p, 86 * p, 0.1, 0.4 * v, { lp: 1200 });
  },
  vent_birth(a, v) {
    a._noise_hit(0.42, 0.5 * v, { f0: 220, f1: 900, type: 'bandpass', q: 1.1, sweep: 0.8 });
    a._tone('sawtooth', 120, 58, 0.42, 0.34 * v, { lp: 800 });
  },
  vent_die(a, v) {
    a._noise_hit(0.6, 0.9 * v, { f0: 1300, f1: 70, type: 'lowpass', q: 0.6 });
    a._tone('sawtooth', 190, 38, 0.55, 0.45 * v, { lp: 1000, glide: 0.9 });
    a._tone('sine', 110, 30, 0.5, 0.8 * v);
  },
  lockdown(a, v) {
    for (let i = 0; i < 4; i++) a._tone('square', i % 2 ? 392 : 523, i % 2 ? 392 : 523, 0.16, 0.3 * v, { lp: 1500, delay: i * 0.2 });
    a._tone('sawtooth', 65, 49, 1.0, 0.35 * v, { lp: 500, delay: 0.1 });
  },
  fuse(a, v) {
    for (let i = 0; i < 3; i++) a._tone('square', 1100, 1500, 0.05, 0.24 * v, { lp: 3500, delay: i * 0.09 });
    a._noise_hit(0.32, 0.22 * v, { f0: 2400, f1: 5200, type: 'bandpass', q: 2, sweep: 0.8 });
  },
};
