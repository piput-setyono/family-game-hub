// Semua suara disintesis dengan Web Audio; tidak ada berkas audio.
let ctx = null, master, music, engine = null, timer = null, step = 0, nextAt = 0;
let muted = false;
try { muted = localStorage.getItem("fk.muted") === "1"; } catch { /* penyimpanan diblokir */ }

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  try { localStorage.setItem("fk.muted", v ? "1" : "0"); } catch { /* abaikan */ }
  if (master) master.gain.setTargetAtTime(v ? 0 : 0.5, ctx.currentTime, 0.02);
}
/** Harus dipanggil dari sentuhan pertama karena kebijakan autoplay browser. */
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.22; music.connect(master);
  }
  if (ctx.state === "suspended") ctx.resume();
}
document.addEventListener("visibilitychange", () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

function tone(freq, { at = 0, dur = 0.15, type = "triangle", vol = 0.3, to = freq, out = master } = {}) {
  const t = Math.max(ctx.currentTime, at || ctx.currentTime), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, from, to, vol) {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = noiseBuf; f.type = "bandpass"; f.Q.value = 0.9; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur);
}
const seq = (notes, gap, o) => notes.forEach((n, i) => tone(n, { ...o, at: ctx.currentTime + i * gap }));

const SFX = {
  tap: () => tone(520, { dur: 0.07, to: 700, vol: 0.18 }),
  coin: () => seq([988, 1319], 0.06, { type: "square", dur: 0.12, vol: 0.12 }),
  gem: () => seq([1047, 1319, 1568, 2093], 0.055, { dur: 0.2, vol: 0.22 }),
  boost: () => { noise(0.5, 500, 3800, 0.4); tone(200, { type: "sawtooth", dur: 0.4, to: 720, vol: 0.1 }); },
  bounce: () => tone(200, { type: "sine", dur: 0.25, to: 640, vol: 0.4 }),
  hit: () => { noise(0.14, 420, 150, 0.6); tone(120, { type: "sine", dur: 0.15, to: 60, vol: 0.4 }); },
  splash: () => noise(0.4, 1800, 400, 0.4),
  lap: () => seq([659, 784, 1047], 0.09, { type: "square", dur: 0.18, vol: 0.12 }),
  mission: () => seq([523, 659, 784, 1047, 1319], 0.08, { dur: 0.28, vol: 0.25 }),
  count: () => tone(440, { type: "square", dur: 0.2, vol: 0.14 }),
  go: () => tone(880, { type: "square", dur: 0.55, vol: 0.17 }),
  step: () => tone(95 + Math.random() * 25, { type: "sine", dur: 0.08, to: 55, vol: 0.2 }),
  finish: () => seq([523, 523, 523, 698, 880, 784, 1047], 0.13, { type: "square", dur: 0.28, vol: 0.13 }),
};
/** Game baru bisa menambah suara sendiri: register("lompat", ({ tone }) => tone(300)). */
export const register = (name, fn) => { SFX[name] ??= () => fn({ tone, noise, seq }); };
export const play = (name) => { if (ctx && !muted && ctx.state === "running") SFX[name]?.(); };

export function startEngine() {
  if (!ctx || engine) return;
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = "sawtooth"; o2.type = "square"; o2.detune.value = 9; f.type = "lowpass"; f.frequency.value = 340; g.gain.value = 0;
  o.connect(f); o2.connect(f); f.connect(g).connect(master); o.start(); o2.start();
  engine = { set(v, gas) { const t = ctx.currentTime; o.frequency.setTargetAtTime(48 + v * 0.27, t, 0.05); o2.frequency.setTargetAtTime(24 + v * 0.135, t, 0.05); f.frequency.setTargetAtTime(260 + v * 1.5, t, 0.05); g.gain.setTargetAtTime(gas ? 0.085 : 0.045, t, 0.08); }, stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); o.stop(ctx.currentTime + 0.4); o2.stop(ctx.currentTime + 0.4); } };
}
export const setEngine = (v, gas) => engine?.set(Math.abs(v), gas);

// Musik latar: pola orisinal pendek, mayor pentatonik, 132 bpm.
const LEAD = [0, , 4, 7, , 9, 7, , 4, , 2, 4, , 0, , , 5, , 9, 12, , 9, 7, , 4, 7, , 2, , , , ,], BASS = [0, 7, -3, 4, 5, 0, -5, 2];
const SONG = { bpm: 132, vol: 0.28, dur: 0.2, lead: LEAD, bass: BASS }; let song = SONG;
/** Tanpa lagu: musik balapan. Lagu lain: { bpm, vol, dur, type, lead, bass }. Lagu yang berbeda menggantikan yang sedang berbunyi. */
export function startMusic(next = SONG) {
  if (!ctx || (timer && next === song)) return; clearInterval(timer); song = next;
  const beat = 60 / song.bpm / 2; nextAt = ctx.currentTime + 0.1; step = 0;
  timer = setInterval(() => {
    if (ctx.state !== "running") { nextAt = ctx.currentTime + 0.1; return; }
    while (nextAt < ctx.currentTime + 0.25) {
      const n = song.lead[step % song.lead.length], hz = (s) => 261.63 * 2 ** (s / 12);
      if (n !== undefined) tone(hz(n + 12), { at: nextAt, dur: song.dur, type: song.type, vol: song.vol, out: music });
      if (step % 4 === 0) tone(hz(song.bass[(step >> 2) % song.bass.length] - 12), { at: nextAt, dur: 0.34, type: "sine", vol: 0.55, out: music });
      nextAt += beat; step++;
    }
  }, 80);
}
export function stopRaceAudio() { engine?.stop(); engine = null; clearInterval(timer); timer = null; }
