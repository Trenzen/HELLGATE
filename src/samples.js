// Recorded sound: real guns, throats, stone and metal, plus the music and the air of each sector.
// Everything in assets/audio is CC0 (see assets/audio/CREDITS.md). If a file has not arrived yet, or never does,
// the synth voices in audio.js answer instead, so the game is never silent.
import { BANK, PACK, LOOPS } from './bank.js';

const BASE = 'assets/audio/', LEAD = 0.15; // loops carry half a second of their own start on the end, so any point past LEAD joins cleanly

// game event -> [recording, volume, pitch, how much of the synth voice stays under it]
const MAP = {
  ripper: ['gun_ripper', 0.75, 1, 0.4], shred: ['gun_ripper', 0.9, 0.7, 0.6], scatter: ['gun_scatter', 1, 1, 0.45], vulcan: ['gun_vulcan', 0.6, 1, 0.35], rail: ['gun_rail', 1, 1, 0.65], grunt_shot: ['gun_grunt', 0.6, 0.92, 0.2],
  explosion: ['explosion', 1, 0.8, 0.6], thump: ['gun_thump', 0.8, 0.8, 0.8], fireball_hit: ['fire', 0.6, 1.2, 0.5], imp_fire: ['fire', 0.55, 1, 0.25], fire_loop: ['fire', 0.4, 0.8, 0.5],
  tyrant_roar: ['tyrant_roar', 1, 0.85, 0.35], warden_roar: ['warden_roar', 1, 0.9, 0.5], matron_roar: ['matron_roar', 1, 1, 0.3], judge_roar: ['judge_roar', 1, 0.9, 0.4], seraph_roar: ['seraph_roar', 1, 1, 0.5], tyrant_die: ['judge_roar', 1, 0.7, 0.7],
  enemy_pain: ['grunt_hurt', 0.6, 1, 0], enemy_die: ['grunt_die', 0.7, 1, 0], brute_growl: ['brute_see', 0.8, 0.9, 0.2], howl: ['hound_see', 0.7, 0.8, 0.5], hound_bite: ['bite', 0.8, 1, 0.3],
  grunt_see: ['grunt_see', 0.7, 0.8, 0], imp_see: ['imp_see', 0.7, 0.85, 0], brute_see: ['brute_see', 0.9, 0.8, 0], hound_see: ['hound_see', 0.8, 0.85, 0], wisp_see: ['wisp_see', 0.45, 1.15, 0], tyrant_see: ['tyrant_roar', 1, 0.95, 0.2],
  grunt_hurt: ['grunt_hurt', 0.55, 0.85, 0], imp_hurt: ['imp_hurt', 0.55, 0.9, 0], brute_hurt: ['brute_hurt', 0.65, 0.8, 0], hound_hurt: ['hound_hurt', 0.55, 1, 0], wisp_hurt: ['wisp_hurt', 0.45, 1.1, 0], tyrant_hurt: ['brute_hurt', 0.7, 0.6, 0],
  grunt_die: ['grunt_die', 0.8, 0.85, 0], imp_die: ['imp_die', 0.75, 0.9, 0], brute_die: ['brute_die', 1, 0.75, 0], hound_die: ['hound_die', 0.75, 0.95, 0], wisp_die: ['wisp_die', 0.6, 1.1, 0], tyrant_death: ['tyrant_roar', 1, 0.7, 0.6],
  slam: ['slam', 1, 0.75, 0.7], rip: ['splat', 1, 0.9, 0.7], gib: ['gore', 0.8, 1, 0], saw_flesh: ['gore', 0.7, 1.2, 0.5], land: ['slam', 0.3, 1.1, 0.6],
  pump: ['pump', 0.8, 1, 0, 0.3], arm: ['pump', 0.7, 0.9, 0.5], shell: ['shell_in', 0.7, 1, 0], clang: ['clang', 0.7, 0.85, 0.3], hookchain: ['chain', 0.8, 0.9, 0.3], blade: ['blade', 0.7, 0.8, 0.4], shatter: ['shatter', 0.7, 0.9, 0.3], spit: ['spit', 0.7, 1, 0.3], hatch: ['hatch', 0.8, 0.9, 0.2],
  exit_unlock: ['gate', 1, 1, 0.5], lockdown: ['gate', 1, 1.2, 0.6], tithe: ['bell', 0.7, 1, 0.4], bell: ['bell', 0.9, 0.9, 0.4], pickup: ['pick', 0.6, 1, 0.35], ammo: ['pick_metal', 0.5, 1.1, 0], weapon_pickup: ['pump', 0.8, 0.85, 0.35], no_ammo: ['dry', 0.7, 1, 0.3], switch: ['swap', 0.6, 1.1, 0.3],
  player_hurt: ['hurt', 0.6, 0.85, 0.5], player_die: ['death', 1, 0.8, 0.6], sting: ['sting', 0.6, 1, 0], heart: ['heart', 1, 1, 0], groan: ['groan', 1, 1, 0], far_boom: ['far_boom', 1, 0.8, 0], far_door: ['far_door', 1, 0.8, 0], far_chain: ['far_chain', 1, 0.9, 0], whisper: ['whisper', 1, 0.8, 0], thunder: ['thunder', 1, 0.7, 0], surge: ['groan', 1, 0.6, 0.7], vent_birth: ['hatch', 0.8, 0.6, 0.4], vent_die: ['splat', 1, 0.6, 0.6], mimic: ['matron_roar', 0.9, 1.3, 0.4],
};
// throats that have no recording fall back to the old synth ones
const VOICE_FALLBACK = { see: 'brute_growl', hurt: 'enemy_pain', die: 'enemy_die', death: 'tyrant_die' };
const ROOMS = { tight: [0.55, 3.2, 0.3], mid: [1.3, 2.6, 0.24], huge: [3.6, 2.2, 0.4] }; // seconds, decay, how much of it you hear

export const SAMPLES = {
  _boot_samples() {
    if (this._buf) return; this._buf = {}; this._loopBuf = {}; this._lay = {}; this.tension = 0; this.floor = 'stone';
    const ctx = this.ctx;
    // the room you are standing in
    this.room = ctx.createConvolver(); this.roomSend = ctx.createGain(); this.roomSend.gain.value = 0.24; this.sfxBus.connect(this.roomSend); this.roomSend.connect(this.room); this.room.connect(this.comp); this.set_room(this._size || 'mid');
    this._ear = ctx.createAnalyser(); this._ear.fftSize = 512; this._wave = new Uint8Array(512);
    fetch(BASE + 'sfx.pack?v=' + PACK).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((ab) => Promise.all(Object.entries(BANK).map(async ([k, parts]) => {
      const got = await Promise.all(parts.map(([at, len]) => ctx.decodeAudioData(ab.slice(at, at + len)).catch(() => null))); this._buf[k] = got.filter(Boolean);
    }))).catch(() => { this.noPack = true; });
    if (this._want) this.set_scene(this._want);
  },
  set_room(size) {
    this._size = size; if (!this.room) return; const ctx = this.ctx, [sec, pow, wet] = ROOMS[size] || ROOMS.mid; this._irs = this._irs || {};
    if (!this._irs[size]) {
      const n = Math.floor(ctx.sampleRate * sec), ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * k); q[i] = lp * Math.pow(1 - k, pow); } }
      this._irs[size] = ir;
    }
    this.room.buffer = this._irs[size]; this.roomSend.gain.setTargetAtTime(wet, ctx.currentTime, 0.1);
  },
  // play a recording; answers false when there is none, so the synth voice can take over
  _sample(name, vol, pitch) {
    let m = MAP[name]; if (!m && name === 'step') m = ['step_' + this.floor, 0.4, 1, 0.5];
    const set = m && this._buf && this._buf[m[0]]; if (!set || !set.length) return -1;
    this._lastPick = this._lastPick || {}; let i = Math.floor(Math.random() * set.length); if (set.length > 1 && i === this._lastPick[m[0]]) i = (i + 1) % set.length; this._lastPick[m[0]] = i;
    const ctx = this.ctx, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = set[i]; s.playbackRate.value = Math.max(0.3, Math.min(2.4, m[2] * pitch * (0.95 + Math.random() * 0.1))); g.gain.value = vol * m[1] * 0.85; s.connect(g); g.connect(this.sfxBus); s.start(ctx.currentTime + (m[4] || 0)); return m[3];
  },
  // what a demon says: see, hurt, die
  voice_name(type, what) { const n = type + '_' + what, m = MAP[n]; return m && this._buf && this._buf[m[0]] && this._buf[m[0]].length ? n : VOICE_FALLBACK[what]; },

  // ---- music: three layers. The air of the place, the fight, and the keeper
  set_scene(s) { this._want = s; if (this.ctx && this._buf) { this.set_room(s.size || 'mid'); this.quietT = 99; for (const n of [s.amb, s.war]) this._load(n); const keep = new Set([s.amb, s.war, this._bossWant]); for (const k of Object.keys(this._loopBuf)) if (!keep.has(k)) delete this._loopBuf[k]; } },
  _load(n) {
    if (!n || !LOOPS[n] || this._loopBuf[n]) return this._loopBuf[n];
    return (this._loopBuf[n] = fetch(BASE + n + '.mp3?v=' + LOOPS[n][1]).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((ab) => this.ctx.decodeAudioData(ab)).then((b) => { if (this._loopBuf[n]) this._loopBuf[n] = b; return b; }).catch(() => { this.noMusic = true; this._loopBuf[n] = null; }));
  },
  // keep one layer on the track it should be on, at the level it should be at
  _layer(id, name, gain, tau) {
    const t = this.ctx.currentTime; let L = this._lay[id];
    if (L && L.name !== name) { L.g.gain.setTargetAtTime(0, t, 0.5); const old = L; setTimeout(() => { try { old.s.stop(); } catch (e) {} old.g.disconnect(); }, 3000); L = this._lay[id] = null; }
    if (!L && name && gain > 0.001) {
      const b = this._load(name); if (!b || b.then) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = Math.min(b.duration, LEAD + LOOPS[name][0]); g.gain.value = 0; s.connect(g); g.connect(this.musicBus); if (id !== 'amb') g.connect(this._ear); s.start(t, id === 'amb' ? LEAD + Math.random() * LOOPS[name][0] * 0.8 : 0.03);
      L = this._lay[id] = { name, s, g };
    }
    if (L) L.g.gain.setTargetAtTime(gain, t, tau);
  },
  // called by the sequencer clock, 40 times a second. true = recorded music has it, stay quiet
  _mix() {
    if (!this._want || this.noMusic) return false;
    const w = this._want, boss = this.track >= 6 ? ['boss0', 'boss1', 'boss2', 'boss1', 'boss2'][this.track - 6] : null, menu = !(this.intensity > 0), T = boss ? 0 : menu ? 0 : this.tension; this._bossWant = boss;
    // a fight that starts after a real silence starts its song from the top
    if (T > 0.12) { if (this.quietT > 9 && this._lay.war) this._layer('war', null, 0, 0.2); this.quietT = 0; } else this.quietT = (this.quietT || 0) + 0.025;
    this._layer('amb', w.amb, boss ? 0.25 : 2.7 * (1 - 0.7 * T), 0.8);
    this._layer('war', this.quietT > 9 ? null : w.war, 2.2 * Math.pow(T, 0.8), T > 0.3 ? 0.35 : 1.6);
    this._layer('boss', boss, boss ? 2.3 + this.phase * 0.08 : 0, 0.3);
    return true;
  },
  loudness() { if (!this._ear || !(this.intensity > 0)) return 0; this._ear.getByteTimeDomainData(this._wave); let a = 0; for (let i = 0; i < 512; i += 4) a += Math.abs(this._wave[i] - 128); return Math.min(1, a / 128 / 34); },
};
export { MAP as SAMPLE_MAP };
