// Sambungan bermain bersama: Hutan Bersama, pulau yang dibuka, dan kunjungan. Memakai room yang sama dengan Family Game Hub,
// jadi tidak perlu aturan database baru. Semua yang sementara dihapus server begitu pemain terputus.
import { connect, db, fb, serverNow, uid } from "../../../js/firebase/client.js";
import { TIMESTAMP, ref } from "../../../js/backend/db.js";
import { claimHost } from "../../../js/backend/rooms.js";
import { ROOM } from "../../../js/shared/config.js";
import { SEATS } from "../data/social.js";
import { WORLDS } from "../data/zones.js";

const PLAY = "pals1", within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("lambat")), ms))]), pick = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n, count = (r) => Object.keys(r?.players ?? {}).length;
export const me = () => uid, now = () => serverNow();
export class Full extends Error { name = "Full"; }

export class World {
  /** me = { name, char, look, pid }; card = teks hewan utama; isle = teks isi pulau (hanya saat membuka pulau). onRoom(data) setiap ada perubahan; onClosed() bila room hilang.
   *  codes = kode tempat bersama milik game lain (Dunia Gangsing). */
  constructor({ who, card, isle = null, codes = null, onRoom, onClosed = () => {} }) { Object.assign(this, { who, card, isle, codes, onRoom, onClosed }); this.kind = null; this.code = null; this.data = null; this.sent = { at: -1e9, text: "" }; this.pending = 0; }
  path(p = "") { return ref(`rooms/${this.code}${p && `/${p}`}`); }
  /** Masuk tempat bersama yang paling ramai tetapi belum penuh; bila belum ada, membuat yang baru. */
  async shared(zone = this.zone ?? "hutan") {
    this.zone = zone; await within(connect(), 12000); this.kind = "hutan"; for (let n = 0; n < 4; n++) {
      const rooms = await within(Promise.all((this.codes ?? WORLDS[zone]).map(async (code) => ({ code, r: await ref(`rooms/${code}`).val() }))), 12000), live = ({ r }) => r?.meta && count(r) > 0 && r.meta.expiresAt > now();
      for (const q of rooms.filter((q) => live(q) && (count(q.r) < SEATS || q.r.players[uid])).sort((a, b) => count(b.r) - count(a.r))) if (await this.enter(q.code)) return; const free = rooms.find((q) => !live(q)); if (!free) throw new Full("penuh");
      if (free.r) await ref(`rooms/${free.code}`).remove().catch(() => {}); if (await this.create(free.code)) return;
    } throw new Full("penuh");
  }
  /** Membuka pulau sendiri untuk teman. */
  async open() { await within(connect(), 12000); this.kind = "rumah"; for (let i = 0; i < 5; i++) if (await this.create(Array.from({ length: ROOM.CODE_LENGTH }, () => ROOM.CODE_ALPHABET[pick(ROOM.CODE_ALPHABET.length)]).join(""))) return; throw new Error("room"); }
  /** Berkunjung ke pulau yang sedang dibuka. */
  async visit(code) { await within(connect(), 12000); this.kind = "tamu"; const r = await within(ref(`rooms/${code}`).val(), 9000); if (!r?.live?.isle || !r.players?.[r.live.isle.by]) throw new Error("tutup"); if (count(r) >= SEATS && !r.players[uid]) throw new Full("penuh"); this.host = r.live.isle.by; if (!(await this.enter(code))) throw new Full("penuh"); return r; }
  row() { return { name: this.who.name, char: this.who.char, joinedAt: Math.floor(now()) }; }
  async create(code) {
    const t = now(), r$ = ref(`rooms/${code}`); try { await within(r$.set({ meta: { hostId: uid, status: "waiting", createdAt: Math.floor(t), expiresAt: Math.floor(t + ROOM.TTL_MS), round: 0, game: "pals" }, players: { [uid]: this.row() }, presence: { [uid]: { online: true, at: TIMESTAMP } } }), 12000); } catch (e) { if (/lambat/.test(e.message)) throw e; return false; } // baru saja dipakai orang lain
    this.code = code; await this.arm(); return true;
  }
  async enter(code) {
    const r$ = ref(`rooms/${code}`); try { await within(r$.child(`players/${uid}`).set({ ...this.row(), joinedAt: TIMESTAMP }), 12000); } catch (e) { if (/lambat/.test(e.message)) throw e; return false; }
    const order = Object.entries((await r$.child("players").val()) ?? {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt || (a[0] < b[0] ? -1 : 1)); if (order.findIndex(([id]) => id === uid) >= SEATS) { await r$.child(`players/${uid}`).remove(); return false; } // dua orang berebut kursi terakhir
    await r$.child(`presence/${uid}`).set({ online: true, at: TIMESTAMP }); this.code = code; await this.arm(); return true;
  }
  /** Mengirim kartu, memasang penghapusan otomatis, lalu mendengarkan. */
  async arm() {
    const { code } = this; for (const [k, v] of [["look", this.who.look], ["pid", this.who.pid]]) if (v) this.path(`players/${uid}/${k}`).set(v).catch(() => { /* bukan akun tersimpan */ });
    await this.path(`live/c/${uid}`).set(this.card); if (this.isle) { await this.path("live/isle").set({ by: uid, d: this.isle }); this.list(); }
    for (const p of [`live/m/${uid}`, `live/c/${uid}`, `live/e/${uid}`, `live/q/${uid}`, `presence/${uid}`, `players/${uid}`]) fb.onDisconnect(fb.ref(db, `rooms/${code}/${p}`)).remove().catch(() => {});
    if (this.off) return; let was = true; this.stop1 = fb.onValue(fb.ref(db, `rooms/${code}`), (s) => this.heard(s.val()), () => this.lost()); this.stop2 = fb.onValue(fb.ref(db, ".info/connected"), (s) => { const on = s.val() === true; if (on && !was) this.back(); was = on; this.online = on; }); this.off = () => { this.stop1(); this.stop2(); }; this.timer = setInterval(() => this.tend(), 15000);
  }
  /** Satu baris di daftar pulau yang sedang buka. */
  list() { const row = { host: uid, name: this.who.name, char: this.who.char, play: PLAY, n: Math.max(1, count(this.data)), main: false }, sig = JSON.stringify(row); if (sig === this.sig) return; this.sig = sig; const r = fb.ref(db, `open/${this.code}`); fb.set(r, { ...row, at: fb.serverTimestamp() }).then(() => fb.onDisconnect(r).remove(), () => { this.sig = ""; }).catch(() => {}); }
  heard(r) {
    if (this.dead) return; if (!r?.players?.[uid]) { if (this.data && !this.away && this.online !== false) { this.away = true; if ((r?.meta && this.kind !== "rumah") || !r) this.back(); } return; } this.away = false;
    this.data = r; if (this.kind === "rumah") this.list(); if (this.kind === "tamu" && !r.players[this.host]) return this.lost(); const boss = r.meta?.hostId; if (boss && boss !== uid && !r.players[boss]) this.claim(); this.onRoom(r);
  }
  /** Tersambung lagi: masuk kembali ke tempat yang sama. */
  async back() {
    if (this.dead || this.joining) return; this.joining = true; this.sent.text = ""; this.sig = ""; try { const code = this.code; if (await this.enter(code).catch(() => false)) { const r = await this.path().val(); if (r?.meta) return; } if (this.kind === "tamu") return this.lost(); this.off?.(); this.off = null; clearInterval(this.timer); if (this.kind === "rumah") await this.open(); else await this.shared(); } catch { this.lost(); } finally { this.joining = false; }
  }
  lost() { if (this.dead) return; this.leave(); this.onClosed(); }
  claim() { if (this.claiming) return; this.claiming = true; claimHost({ code: this.code }, uid).catch(() => {}).finally(() => { this.claiming = false; }); }
  /** Pengatur room memperpanjang masa berlakunya. */
  tend() { const m = this.data?.meta; if (m?.hostId === uid && m.expiresAt - now() < ROOM.TTL_MS / 2) this.path("meta/expiresAt").set(Math.floor(now() + ROOM.TTL_MS)).catch(() => {}); }
  /** Posisi sendiri: lima kali per detik saat bergerak, dan sesekali saat diam. */
  move(text, still) { const t = performance.now(), same = text.slice(text.indexOf("|")) === this.sent.text; if (!this.code || this.dead || this.pending > 3 || t - this.sent.at < (same || still ? 12000 : 200) && !(still && !same && t - this.sent.at > 200)) return; this.sent = { at: t, text: text.slice(text.indexOf("|")) }; this.write(`live/m/${uid}`, text); }
  write(p, v) { if (!this.code || this.dead) return Promise.resolve(); this.pending++; const done = () => { this.pending--; }; const w = this.path(p).set(v); w.then(done, done); return w; }
  /** Mengganti kartu, misalnya setelah evolusi. */
  dress(card, isle) { if (card !== this.card) { this.card = card; this.write(`live/c/${uid}`, card).catch(() => {}); } if (this.isle && isle && isle !== this.isle) { this.isle = isle; this.write("live/isle", { by: uid, d: isle }).catch(() => {}); } }
  async leave() {
    if (this.dead) return; const { code, data } = this; this.dead = true; this.off?.(); clearInterval(this.timer); if (!code) return; const last = count(data) <= 1 || this.kind === "rumah" && data?.meta?.hostId === uid && count(data) <= 1, gone = [`live/m/${uid}`, `live/c/${uid}`, `live/e/${uid}`, `live/q/${uid}`, ...(this.isle ? ["live/isle"] : []), `presence/${uid}`, `players/${uid}`];
    for (const p of gone) fb.onDisconnect(fb.ref(db, `rooms/${code}/${p}`)).cancel().catch(() => {}); if (this.isle) { const o = fb.ref(db, `open/${code}`); fb.onDisconnect(o).cancel().catch(() => {}); fb.remove(o).catch(() => {}); }
    try { if (last) await ref(`rooms/${code}`).remove(); else { await ref(`rooms/${code}`).update(Object.fromEntries(gone.map((p) => [p, null]))); if (!(await ref(`rooms/${code}/players`).get()).exists()) await ref(`rooms/${code}`).remove(); } } catch { /* server menghapusnya sendiri saat sambungan putus */ }
  }
}
/** Pulau yang sedang dibuka. Mengembalikan fungsi untuk berhenti mendengarkan. */
export function watchIslands(on) { let off = null, dead = false; connect().then(() => { if (!dead) off = fb.onValue(fb.query(fb.ref(db, "open"), fb.orderByChild("at"), fb.limitToLast(30)), (s) => on(Object.entries(s.val() ?? {}).map(([code, r]) => ({ code, ...r })).filter((r) => r.play === PLAY && r.host !== uid && r.at > now() - ROOM.TTL_MS).sort((a, b) => b.at - a.at).slice(0, 8)), () => on([])); }, () => {}); return () => { dead = true; off?.(); }; }
const denied = (e) => /permission/i.test(`${e?.code} ${e?.message}`);
/** Isi pulau yang boleh dilihat saat pemiliknya tidak bermain. Perlu aturan database `islands`; false = belum dipasang. */
export async function publish(pid, text) { try { await ref(`islands/${pid}`).set(text); return true; } catch (e) { if (denied(e)) return false; throw e; } }
/** { pid, text } dari nama akun atau pid. Melempar: "nama" tidak ada, "kosong" belum pernah dikirim, "aturan" belum dipasang. */
export async function peek({ name = null, pid = null }) {
  await within(connect(), 12000); const id = pid ?? (await within(ref(`names/${name.toLowerCase().replace(/ /g, "")}`).val(), 9000)); if (!id) throw new Error("nama"); let text; try { text = await within(ref(`islands/${id}`).val(), 9000); } catch (e) { throw new Error(denied(e) ? "aturan" : "lambat"); } if (!text) throw new Error("kosong"); return { pid: id, text };
}
