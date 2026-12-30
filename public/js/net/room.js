// Satu room dari sudut pandang klien: langganan data, presence, dan pemulihan host.
import { fb, db, uid, serverNow } from "../firebase/client.js";
import { call } from "../backend/index.js";
import { ROOM, RACE } from "../shared/config.js";
import { NAGA } from "../shared/naga.js";
import { G3 } from "../shared/g3.js";
import { botAware, isBot, withBots } from "../shared/bots.js";

const KEYS = ["meta", "players", "presence", "options", "race", "face", "mission", "live", "results", "session", "runs"];

export class Room {
  constructor(code, onChange, onClosed) {
    this.code = code; this.data = {}; this.onChange = onChange; this.onClosed = onClosed; this.offs = []; this.closed = false; this.connected = true;
    this.base = (p = "") => fb.ref(db, `rooms/${code}/${p}`);
    this.loaded = new Set();
  }
  open() {
    for (const key of KEYS) {
      this.offs.push(fb.onValue(this.base(key), (s) => {
        this.data[key] = key === "players" ? withBots(s.val()) : s.val(); this.loaded.add(key);
        // meta/players hilang = room dihapus atau pemain dikeluarkan
        if (this.loaded.size === KEYS.length) { if (!this.data.meta || !this.data.players?.[uid]) this.close("Kamu sudah tidak berada di room itu."); else this.onChange(key); }
      }, () => this.close("Kamu sudah tidak berada di room itu.")));
    }
    // Presence: server Firebase sendiri yang menandai offline saat koneksi putus.
    const me = this.base(`presence/${uid}`), stamp = (online) => ({ online, at: fb.serverTimestamp() });
    this.offs.push(fb.onValue(fb.ref(db, ".info/connected"), async (s) => {
      this.connected = s.val() === true; this.onChange("connected");
      if (!this.connected) return;
      try { await fb.onDisconnect(me).set(stamp(false)); if (!this.closed) await fb.set(me, stamp(true)); } catch { /* bukan anggota lagi */ }
    }));
    this.timer = setInterval(() => this.watch(), 2000);
    return this;
  }
  get isHost() { return this.data.meta?.hostId === uid; }
  get game() { return this.data.meta?.game ?? "kart"; }
  get playing() { return !!this.data.live?.scores?.[uid]; }
  isOnline(id) { return isBot(id) || this.data.presence?.[id]?.online === true; }
  roster() { return Object.entries(this.data.players ?? {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt).map(([id, p]) => ({ id, ...p, online: this.isOnline(id), host: id === this.data.meta?.hostId, me: id === uid })); }

  async watch() {
    const { meta, race } = this.data;
    if (this.closed || !this.connected || !meta || this.busy) return;
    const now = serverNow(), host = this.data.presence?.[meta.hostId];
    this.busy = true;
    try {
      const hostGone = !this.data.players[meta.hostId] || (host?.online === false && now - host.at > ROOM.HOST_OFFLINE_MS + 500);
      const first = this.roster().find((p) => p.online)?.me && !this.isHost; // roster urut dari yang paling awal masuk
      if (first && (hostGone || this.data.players[uid].joinedAt < this.data.players[meta.hostId].joinedAt)) await call("claimHost", { code: this.code });
      // Host menutup balapan tepat waktu; pemain lain menjadi cadangan 3 detik kemudian.
      const allOut = this.game === "maze" && Object.entries(this.data.live?.scores ?? {}).every(([id, s]) => s.out || !this.data.players[id] || (!this.isOnline(id) && now - (this.data.presence?.[id]?.at ?? 0) > 15500));
      if (meta.status === "racing" && this.data.live && allOut && this.playing) await call("finishRace", { code: this.code });
      else if (meta.status === "racing" && this.data.live?.naga?.doneAt && now > this.data.live.naga.doneAt + NAGA.END_MS + (this.isHost ? 0 : 3500)) await call("finishRace", { code: this.code });
      else if (meta.status === "racing" && G3[this.game] && this.data.live && race) { if (G3[this.game].over(this.data, now - (this.isHost ? 0 : 3500), botAware(this.data.live, (id) => this.data.players[id] && (this.isOnline(id) || now - (this.data.presence?.[id]?.at ?? 0) < 15000)))) await call("finishRace", { code: this.code }); }
      else if (meta.status === "racing" && race && now > race.endAt + RACE.GRACE_MS + (this.isHost ? 250 : 3500)) await call("finishRace", { code: this.code });
    } catch (e) { console.warn("watch", e.code ?? e.message); }
    this.busy = false;
  }
  setRide(ride) { return fb.set(this.base(`players/${uid}/ride`), ride); }
  onPos3(cb) { const off = fb.onValue(this.base("p3"), (s) => cb(s.val() ?? {}), () => {}); this.offs.push(off); return off; }
  writePos3(s) { return fb.set(this.base(`p3/${uid}`), { ...s, t: fb.serverTimestamp() }); }
  /** Posisi semua pemain komputer sekaligus; hanya pengatur yang boleh. */
  writeBots(all) { return fb.update(this.base("p3"), Object.fromEntries(Object.entries(all).map(([id, s]) => [id, { ...s, t: fb.serverTimestamp() }]))); }
  setRole(role) { return fb.set(this.base(`players/${uid}/role`), role); }
  setReady(v) { return fb.set(this.base(`players/${uid}/ready`), v); }
  onPositions(cb) { const off = fb.onValue(this.base("mpos"), (s) => cb(s.val() ?? {}), () => {}); this.offs.push(off); return off; }
  writePosition(s) { return fb.set(this.base(`mpos/${uid}`), { ...s, t: fb.serverTimestamp() }); }
  onStates(cb) { const off = fb.onValue(this.base("state"), (s) => cb(s.val() ?? {}), () => {}); this.offs.push(off); return off; }
  writeState(s) { return fb.set(this.base(`state/${uid}`), { ...s, t: fb.serverTimestamp() }); }
  submit(events) { return call("submitEvents", { code: this.code, round: this.data.meta.round, events }); }

  close(reason) {
    if (this.closed) return;
    this.closed = true; clearInterval(this.timer); this.offs.forEach((f) => f()); this.offs = [];
    this.onClosed(reason);
  }
  async leave() {
    if (this.closed) return;
    this.closed = true; clearInterval(this.timer); this.offs.forEach((f) => f()); this.offs = [];
    try { await fb.onDisconnect(this.base(`presence/${uid}`)).cancel(); await call("leaveRoom", { code: this.code }); } catch (e) { console.warn("leave", e.code ?? e.message); }
  }
}
