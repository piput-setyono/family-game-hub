// Obrolan suara antar anggota room. Suara mengalir langsung dari perangkat ke perangkat (WebRTC, terenkripsi) dan tidak direkam;
// Realtime Database hanya dipakai untuk saling menemukan. Tanpa server perantara, sebagian jaringan seluler bisa menolak sambungan.
import { fb, db, uid } from "../firebase/client.js";

const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }], SLOW_MS = 15000;
export class VoiceError extends Error { name = "VoiceError"; }
export const voiceSupported = () => !!(globalThis.RTCPeerConnection && navigator.mediaDevices?.getUserMedia);

export class Voice {
  /** onChange dipanggil saat keadaan berubah; onNotice(teks) untuk pesan singkat. */
  constructor(code, { onChange, onNotice }) { this.code = code; this.onChange = onChange; this.onNotice = onNotice; this.peers = new Map(); this.on = {}; this.members = null; this.offs = []; this.active = false; this.muted = false; this.offList = fb.onValue(this.ref("on"), (s) => { this.on = s.val() ?? {}; if (this.active && !this.on[uid] && !this.closed) this.again(); this.sync(); this.onChange(); }, () => {}); }
  ref(p) { return fb.ref(db, `rooms/${this.code}/voice/${p}`); }
  isTalking(id) { return !!this.on[id]; }
  isMuted(id) { return this.on[id]?.m === true; }
  get count() { return Object.keys(this.on).filter((id) => !this.members || this.members.has(id)).length; }

  async join() {
    if (this.active || this.joining) return; if (!voiceSupported()) throw new VoiceError("Browser ini belum mendukung obrolan suara."); this.joining = true;
    try {
      try { this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { throw new VoiceError(e.name === "NotFoundError" ? "Mikrofon tidak ditemukan." : "Mikrofon belum diizinkan. Buka izin mikrofon di pengaturan browser."); }
      if (this.closed) return this.release(); this.sid = Math.random().toString(36).slice(2, 10); this.muted = false; const mine = this.ref(`on/${uid}`), inbox = this.ref(`sig/${uid}`);
      try { await fb.remove(inbox); await fb.onDisconnect(mine).remove(); await fb.set(mine, { s: this.sid, m: false }); } catch { this.release(); throw new VoiceError("Obrolan suara belum aktif. Tempel dulu aturan Firebase terbaru."); }
      this.active = true; this.offs.push(fb.onValue(inbox, (s) => { const all = s.val() ?? {}; for (const [from, box] of Object.entries(all)) for (const key of Object.keys(box).sort()) this.receive(from, key, box[key]); }, () => {})); this.sync();
    } finally { this.joining = false; this.onChange(); }
  }
  /** Koneksi sempat putus: masuk lagi dengan tanda baru supaya semua sambungan dibuat ulang. */
  again() { this.sid = Math.random().toString(36).slice(2, 10); for (const id of [...this.peers.keys()]) this.drop(id); const mine = this.ref(`on/${uid}`); fb.onDisconnect(mine).remove().catch(() => {}); fb.set(mine, { s: this.sid, m: this.muted }).catch(() => {}); }
  setMuted(m) { this.muted = m; this.mic?.getAudioTracks().forEach((t) => (t.enabled = !m)); fb.set(this.ref(`on/${uid}/m`), m).catch(() => {}); this.onChange(); }
  /** Hanya anggota room yang disambungkan; yang dikeluarkan langsung diputus. */
  setMembers(ids) { this.members = new Set(ids); this.sync(); }
  sync() {
    if (!this.active) return; for (const [id, p] of this.peers) if (this.on[id]?.s !== p.sid || (this.members && !this.members.has(id))) this.drop(id);
    for (const [id, o] of Object.entries(this.on)) if (id !== uid && !this.peers.has(id) && (!this.members || this.members.has(id))) this.connect(id, o.s);
  }
  connect(id, sid) {
    const pc = new RTCPeerConnection({ iceServers: ICE }), p = { pc, sid, queue: [], at: performance.now() }; this.peers.set(id, p); for (const t of this.mic.getTracks()) pc.addTrack(t, this.mic);
    pc.onicecandidate = (e) => e.candidate && this.send(id, p, "ice", e.candidate.toJSON()); pc.ontrack = (e) => { const a = (p.audio ??= Object.assign(new Audio(), { autoplay: true })); a.setAttribute("playsinline", ""); a.srcObject = e.streams[0]; a.play().catch(() => {}); };
    pc.onconnectionstatechange = () => { if (this.peers.get(id) !== p) return; if (pc.connectionState === "connected") { clearTimeout(p.slow); p.warned = false; } if (pc.connectionState === "failed") this.retry(id, p); this.onChange(); };
    p.slow = setTimeout(() => this.warn(p), SLOW_MS); if (uid < id) this.offer(id, p); const wait = this.early?.[id]; if (wait) { delete this.early[id]; for (const m of wait) this.handle(id, m); }
  }
  warn(p) { if (!p.warned && this.active && p.pc.connectionState !== "connected") { p.warned = true; this.onNotice("Suara satu teman belum tersambung. Coba pakai Wi-Fi atau jaringan lain."); } }
  async retry(id, p) { this.warn(p); if ((p.tries = (p.tries ?? 0) + 1) <= 3 && uid < id) { p.pc.restartIce(); this.offer(id, p); } }
  async offer(id, p) { try { await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart: !!p.tries })); this.send(id, p, "offer", { type: "offer", sdp: p.pc.localDescription.sdp }); } catch (e) { console.warn("suara", e.message); } }
  send(id, p, k, d) { fb.push(this.ref(`sig/${id}/${uid}`), { k, d: JSON.stringify(d), s: this.sid, to: p.sid }).catch(() => {}); }
  receive(from, key, m) { if ((this.seen ??= new Set()).has(key)) return; this.seen.add(key); fb.remove(this.ref(`sig/${uid}/${from}/${key}`)).catch(() => {}); if (m.to !== this.sid) return; if (this.peers.get(from)?.sid !== m.s) { ((this.early ??= {})[from] ??= []).push(m); return; } this.handle(from, m); }
  handle(from, m) { const p = this.peers.get(from); if (!p || p.sid !== m.s) return; p.chain = (p.chain ?? Promise.resolve()).then(() => this.apply(from, p, m)).catch((e) => console.warn("suara", e.message)); }
  async apply(from, p, m) {
    const d = JSON.parse(m.d), { pc } = p; if (m.k === "ice") { if (pc.remoteDescription) await pc.addIceCandidate(d); else p.queue.push(d); return; }
    await pc.setRemoteDescription(d); for (const c of p.queue.splice(0)) await pc.addIceCandidate(c); if (m.k === "offer") { await pc.setLocalDescription(await pc.createAnswer()); this.send(from, p, "answer", { type: "answer", sdp: pc.localDescription.sdp }); }
  }
  drop(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); clearTimeout(p.slow); p.pc.close(); if (p.audio) p.audio.srcObject = null; }
  release() { this.mic?.getTracks().forEach((t) => t.stop()); this.mic = null; }
  leave() { if (!this.active) return; this.active = false; for (const id of [...this.peers.keys()]) this.drop(id); this.offs.splice(0).forEach((f) => f()); this.release(); const mine = this.ref(`on/${uid}`); fb.onDisconnect(mine).cancel().catch(() => {}); fb.remove(mine).catch(() => {}); fb.remove(this.ref(`sig/${uid}`)).catch(() => {}); this.onChange(); }
  destroy() { this.leave(); this.closed = true; this.offList(); this.release(); }
}
