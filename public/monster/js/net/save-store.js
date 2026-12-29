// Penyimpanan progres: selalu ke HP lebih dulu, lalu ke akun Kartu Petualang. Sambungan Firebase diputus saat tidak dipakai.
import { connect, db, fb, serverNow } from "../../../js/firebase/client.js";
import { ref } from "../../../js/backend/db.js";
import * as acc from "../../../js/ui/account.js";
import { LIMIT, choose, decode, encode } from "../systems/save.js";

const GAME = "monster", GUEST = "tamu", IDLE = 20000, EVERY = 120000, RETRY = 15000, denied = (e) => /permission/i.test(`${e?.code} ${e?.message}`);
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("lambat")), ms))]);
const get = (who) => { try { const r = JSON.parse(localStorage.getItem(`mp.simpan.${who}`)), data = decode(r?.data); return data ? { data, base: r.base ?? 0, dirty: !!r.dirty, tried: r.tried ?? 0 } : null; } catch { return null; } };
const put = (who, r) => { try { r ? localStorage.setItem(`mp.simpan.${who}`, JSON.stringify({ data: encode(r.data), base: r.base, dirty: r.dirty, tried: r.tried })) : localStorage.removeItem(`mp.simpan.${who}`); return true; } catch { return false; } };

export class SaveStore {
  /** onState(status): hp | kirim | aman | offline | aturan. ask(jenis, a, b): meminta pemain memilih. */
  constructor({ onState = () => {}, ask, onReplace = () => {} }) { this.onState = onState; this.ask = ask; this.onReplace = onReplace; this.status = "hp"; }
  /** Selama bermain bersama, sambungan tidak boleh diputus untuk menghemat. */
  hold(on) { this.held = on; clearTimeout(this.sleep); if (on) { if (this.off || this.failed) { this.off = this.failed = false; fb.goOnline(db); } } else this.sleep = setTimeout(() => { if (!db) return; this.off = true; fb.goOffline(db); }, IDLE); }
  set(status) { this.status = status; this.onState(status); }
  get data() { return this.rec?.data ?? null; }
  remote() { return ref(`saves/${this.pid}/${GAME}`); }
  async online(job) {
    clearTimeout(this.sleep); if (this.failed && !this.held) fb.goOffline(db); // menyambung ulang seketika, tanpa menunggu jeda bertahap
    if (this.off || this.failed) { this.off = this.failed = false; fb.goOnline(db); }
    try { return await within(job(), 12000); } catch (e) { this.failed = true; throw e; } finally { if (!this.held) this.sleep = setTimeout(() => { this.off = true; fb.goOffline(db); }, IDLE); }
  }
  /** Mengembalikan simpanan, null bila pemain baru, atau melempar "perlu sinyal". */
  async open() {
    let a = acc.current(); this.notice = null;
    if (a) { try { await within(connect(), 9000); if ((await within(acc.refresh(), 6000)) === "mati") { this.notice = "Kartu akun ini sudah diganti. Masuk lagi dengan kartu yang baru lewat Profil."; a = null; } } catch (e) { if (denied(e)) this.rules = true; } }
    this.who = a?.pid ?? GUEST; this.pid = a?.pid ?? null; this.account = a; const local = get(this.who);
    if (!a) { this.rec = local; this.set("hp"); return this.data; }
    let server; try { server = decode(await this.online(() => this.remote().val())); } catch (e) { this.set(denied(e) ? "aturan" : "offline"); if (!local && !denied(e)) throw Object.assign(new Error("Progresmu tersimpan di akun. Perlu sinyal untuk mengambilnya."), { name: "NeedNet" }); this.rec = local; this.tick(); return this.data; }
    if (local?.dirty && server && server.at === local.tried) local.base = server.rev; // kiriman terakhir ternyata sudah sampai
    let pick = choose(local, server); if (pick.use === "ask") pick = (await this.ask("beda", local.data, server)) === "a" ? { use: "local", push: true, force: true } : { use: "server" };
    if (pick.use === "server") this.rec = { data: server, base: server.rev, dirty: false }; else if (pick.use === "local") this.rec = { ...local, base: pick.force ? server.rev : server ? local.base : 0, dirty: true };
    else { const guest = get(GUEST); if (guest && (await this.ask("tamu", guest.data, a)) === "a") { this.rec = { data: { ...guest.data, rev: 0 }, base: 0, dirty: true }; put(GUEST, null); } }
    if (this.rec) put(this.who, this.rec); this.set("aman"); if (this.rec?.dirty) await this.push(); this.tick(); return this.data;
  }
  tick() { clearInterval(this.timer); this.timer = setInterval(() => this.push(), EVERY); }
  /** Setiap perubahan langsung masuk HP. soon: kejadian penting, dikirim beberapa detik kemudian. */
  save(data, soon = false) { this.rec = { data: { ...data, at: Math.floor(serverNow()) }, base: this.rec?.base ?? 0, dirty: true, tried: this.rec?.tried ?? 0 }; this.kept = put(this.who, this.rec); if (this.pid && soon) { clearTimeout(this.wait); this.wait = setTimeout(() => this.push(), 3000); } return this.rec.data; }
  async push() {
    if (!this.pid || !this.rec?.dirty) return; if (this.busy) { this.again = true; return; } this.busy = true; clearTimeout(this.wait); clearTimeout(this.retry); this.rec.tried = this.rec.data.at; put(this.who, this.rec); const sent = this.rec, rev = sent.base + 1, text = encode({ ...sent.data, rev });
    try {
      // Tebakan pertama transaksi selalu null; server membandingkannya dengan isi sebenarnya dan memanggil ulang bila berbeda.
      if (text.length > LIMIT) throw new Error("simpanan terlalu besar"); this.set("kirim"); await connect(); const r = await this.online(() => this.remote().transaction((cur) => (cur === null || (decode(cur)?.rev ?? 0) === sent.base ? text : undefined)));
      if (r.committed) { const same = this.rec === sent; this.rec = { data: { ...this.rec.data, rev }, base: rev, dirty: !same }; put(this.who, this.rec); this.set("aman"); }
      else await this.clash(decode(r.snapshot.val()));
    } catch (e) { console.warn("simpan", e.message); this.set(denied(e) ? "aturan" : "offline"); if (!denied(e) && !this.closed) this.retry = setTimeout(() => this.push(), RETRY); } finally { this.busy = false; if (this.again) { this.again = false; this.push(); } }
  }
  /** Akun yang sama dimainkan di perangkat lain: pemain memilih simpanan mana yang diteruskan. */
  async clash(server) { if (!server) return; if (server.at === this.rec.tried) { this.rec.base = server.rev; this.again = this.rec.data.at !== server.at || (this.rec.dirty = false); put(this.who, this.rec); return this.set("aman"); }
    if ((await this.ask("beda", this.rec.data, server)) === "a") { this.rec = { ...this.rec, base: server.rev, dirty: true }; this.again = true; } else { this.rec = { data: server, base: server.rev, dirty: false }; put(this.who, this.rec); this.onReplace(server); } this.set("aman"); }
  close() { this.closed = true; clearTimeout(this.retry); clearInterval(this.timer); clearTimeout(this.wait); }
}
