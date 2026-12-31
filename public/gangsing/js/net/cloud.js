// Simpanan di akun Kartu Petualang. HP selalu disimpan lebih dulu; akun menyusul saat ada sinyal. Memakai tempat `saves` yang sudah ada di aturan database.
import { connect } from "../../../js/firebase/client.js";
import { ref } from "../../../js/backend/db.js";
import * as acc from "../../../js/ui/account.js";
import { merge } from "../systems/growth.js";
import { cleanSave } from "../systems/save.js";

const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("lambat")), ms))]), read = (t) => { const i = String(t ?? "").indexOf("|"); if (i < 1) return null; try { return { rev: Number(t.slice(0, i)) || 0, save: cleanSave(JSON.parse(t.slice(i + 1))) }; } catch { return null; } };
const marked = (pid) => { try { return localStorage.getItem(`dg.kenal.${pid}`) === "1"; } catch { return false; } }, mark = (pid) => { try { localStorage.setItem(`dg.kenal.${pid}`, "1"); } catch { /* penyimpanan diblokir */ } };
export const pidNow = () => acc.current()?.pid ?? null;
export class Cloud {
  /** c: { get(), set(simpanan), paint() }. status: hp | kirim | aman | tunda */
  constructor(c) { this.c = c; this.pid = pidNow(); this.status = this.pid ? "tunda" : "hp"; this.dirty = false; this.met = marked(this.pid); /* HP yang belum pernah tersambung ke akun ini mengikuti dompet di akun */ addEventListener("online", () => this.soon(500)); document.addEventListener("visibilitychange", () => { if (document.hidden && this.dirty) this.sync(); }); }
  say(s) { this.status = s; this.c.paint(); }
  soon(ms = 4000) { if (!this.pid) return; this.dirty = true; clearTimeout(this.wait); this.wait = setTimeout(() => this.sync(), ms); }
  /** Mengambil, menyatukan, lalu mengirim. Dua HP dengan akun yang sama tidak saling menghapus. */
  async sync() {
    if (!this.pid || this.busy) return; this.busy = true; clearTimeout(this.wait); this.say("kirim");
    try {
      await within(connect(), 12000); if (!this.known) { if ((await within(acc.refresh(), 9000)) === "mati") { this.pid = null; return this.say("hp"); } this.known = true; } const r = ref(`saves/${this.pid}/gangsing`), there = read(await within(r.val(), 9000));
      if (there && there.rev !== this.rev) { const local = this.c.get(); this.c.set(merge(this.met ? local : { ...local, at: 0 }, there.save)); } this.met = true; const base = there?.rev ?? 0, mine = this.c.get(); this.dirty = false;
      if (there && JSON.stringify(there.save) === JSON.stringify(mine)) this.rev = base; else { const out = await within(r.transaction((cur) => (cur === null || (read(cur)?.rev ?? 0) === base ? `${base + 1}|${JSON.stringify(mine)}` : undefined)), 12000); if (!out.committed) { this.rev = undefined; this.soon(800); } else this.rev = base + 1; } mark(this.pid); this.say("aman");
    } catch (e) { console.warn("simpanan akun", e.message); this.dirty = true; this.say("tunda"); clearTimeout(this.wait); this.wait = setTimeout(() => this.sync(), 60000); } finally { this.busy = false; }
  }
}
