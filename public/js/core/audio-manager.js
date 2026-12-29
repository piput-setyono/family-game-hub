// Suara untuk game 3D. Satu AudioContext dipakai bersama seluruh hub (audio/audio.js).
import * as hub from "../audio/audio.js";

hub.register("jump", ({ tone }) => tone(260, { type: "sine", dur: 0.2, to: 560, vol: 0.28 }));
hub.register("land", ({ noise }) => noise(0.09, 320, 120, 0.3));
hub.register("slide", ({ noise }) => noise(0.4, 900, 300, 0.22));
hub.register("pew", ({ tone }) => tone(900, { type: "square", dur: 0.1, to: 320, vol: 0.1 }));
hub.register("whoosh", ({ noise }) => noise(0.45, 400, 1900, 0.25));
hub.register("spring", ({ tone }) => tone(180, { type: "triangle", dur: 0.35, to: 900, vol: 0.3 }));

export class AudioManager {
  constructor() { this.last = {}; }
  unlock() { hub.unlock(); }
  /** gap mencegah suara yang sama bertumpuk; dist meredam suara yang jauh dengan melewatkannya. */
  play(name, { gap = 40, dist = 0 } = {}) { const t = performance.now(); if (dist > 28 || t - (this.last[name] ?? -1e9) < gap) return; this.last[name] = t; hub.play(name); }
  music(on, song) { this.wantMusic = on; this.song = song; if (on) hub.startMusic(song); else this.stop(); }
  engine(on) { this.wantEngine = on; if (on) hub.startEngine(); else { this.stop(); if (this.wantMusic) hub.startMusic(this.song); } }
  setEngine(speed, gas) { if (this.wantEngine) { hub.startEngine(); hub.setEngine(speed, gas); } }
  /** Dipanggil setelah sentuhan pertama, ketika browser baru mengizinkan suara. */
  resume() { hub.unlock(); if (this.wantMusic) hub.startMusic(this.song); if (this.wantEngine) hub.startEngine(); }
  stop() { hub.stopRaceAudio(); }
  destroy() { this.wantMusic = this.wantEngine = false; this.stop(); }
}
