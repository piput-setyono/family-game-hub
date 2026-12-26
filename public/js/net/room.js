// Satu room dari sudut pandang klien: langganan data, presence, dan pemulihan host.
import { fb, db, uid, call, serverNow } from "../firebase/client.js";
import { ROOM, RACE } from "../shared/config.js";

const KEYS = ["meta", "players", "presence", "race", "mission", "live", "results"];

export class Room {
  constructor(code, onChange, onClosed) {
    this.code = code; this.data = {}; this.onChange = onChange; this.onClosed = onClosed; this.offs = []; this.closed = false; this.connected = true;
    this.base = (p = "") => fb.ref(db, `rooms/${code}/${p}`);
    this.loaded = new Set();
  }
  open() {
    for (const key of KEYS) {
      this.offs.push(fb.onValue(this.base(key), (s) => {
        this.data[key] = s.val(); this.loaded.add(key);
        // meta/players hilang = room dihapus atau pemain dikeluarkan
        if (this.loaded.size === KEYS.length) { if (!this.data.meta || !this.data.players?.[uid]) this.close("Room sudah ditutup."); else this.onChange(key); }
      }, () => this.close("Room sudah ditutup.")));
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
  get playing() { return !!this.data.live?.scores?.[uid]; }
  isOnline(id) { return this.data.presence?.[id]?.online === true; }
  roster() { return Object.entries(this.data.players ?? {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt).map(([id, p]) => ({ id, ...p, online: this.isOnline(id), host: id === this.data.meta?.hostId, me: id === uid })); }

  async watch() {
    const { meta, race } = this.data;
    if (this.closed || !this.connected || !meta || this.busy) return;
    const now = serverNow(), host = this.data.presence?.[meta.hostId];
    this.busy = true;
    try {
      const hostGone = !this.data.players[meta.hostId] || (host?.online === false && now - host.at > ROOM.HOST_OFFLINE_MS + 500);
      if (hostGone && this.roster().find((p) => p.online)?.me) await call("claimHost", { code: this.code });
      // Host menutup balapan tepat waktu; pemain lain menjadi cadangan 3 detik kemudian.
      if (meta.status === "racing" && race && now > race.endAt + RACE.GRACE_MS + (this.isHost ? 250 : 3500)) await call("finishRace", { code: this.code });
    } catch (e) { console.warn("watch", e.code ?? e.message); }
    this.busy = false;
  }
  onStates(cb) { const off = fb.onValue(this.base("state"), (s) => cb(s.val() ?? {}), () => {}); this.offs.push(off); return off; }
  writeState(s) { return fb.set(this.base(`state/${uid}`), { ...s, t: fb.serverTimestamp() }); }
  setChar(char) { return fb.set(this.base(`players/${uid}/char`), char); }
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
