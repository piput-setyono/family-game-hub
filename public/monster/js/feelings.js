// Menghubungkan perasaan hewan dengan adegan dan antarmuka: balon pikiran, menolong, hadiah harian, dan permintaan teman hutan.
import { $, el, toast } from "../../js/ui/dom.js";
import { serverNow } from "../../js/firebase/client.js";
import { FOODS } from "./data/care.js";
import { HEART, HEARTS, MISSES, MOODS, NAP, WISH } from "./data/mood.js";
import { SPECIES } from "./data/species.js";
import { addPoop, befriend, checkMood, cleanUp, feeling, feelOf, gift, heartLevel, isLow, miss, missed, relieve, soothe, waiting } from "./systems/mood.js";

export class Feelings {
  /** ctx: { scene(), saves(), battle(), change(simpanan, segera), area(), pop(titik, teks, gaya), play(suara) } */
  constructor(ctx) { this.c = ctx; this.play = { up: 0, low: 0 }; this.nap = 0; this.cure = 0; this.wish = null; this.next = 25; this.soft = {}; this.bubbles = []; this.drift = 0; }
  get main() { return this.c.saves()?.data?.main; }
  /** Dipanggil tiap detik; hanya menghitung saat halaman terlihat dan pemain sedang bermain. */
  tick(dt = 1) {
    const s = this.c.saves()?.data, scene = this.c.scene(); if (!s || document.hidden || !(scene || this.c.battle()) || scene?.posing || scene?.atNest) return; const now = serverNow(); this.play.up += dt; this.play.low = isLow(s.main, now) ? this.play.low + dt : 0; if (this.c.battle()) return; if (this.beat(s, now, dt)) return;
    const r = checkMood(s.main, now, this.play); if (r.event === "mulai" && feelOf(r.m).k === "mules" && this.c.first) { this.c.change({ ...s, main: r.m }); this.c.first(() => toast(`${MOODS.mules.say.replace("{n}", s.main.name)}.`)); return; }
    if (r.event === "mulai") { this.c.change({ ...s, main: r.m }); toast(`${MOODS[feelOf(r.m).k].say.replace("{n}", s.main.name)}.`); this.c.play("gem"); this.c.area(); }
    if (r.event === "kecelakaan") { const b = scene.pals.main?.f.b, here = b && !scene.wild; this.c.change({ ...s, main: here ? addPoop(r.m, { x: b.x - Math.sin(b.a) * 0.9, z: b.z - Math.cos(b.a) * 0.9, w: 1 }) : r.m }); this.late(s.main, r.m, here ? `Ups, ${s.main.name} buang air sembarangan` : `${s.main.name} buang air di semak-semak`); }
    if (!scene.wild) this.wishes(dt, s);
  }
  /** Yang dibiarkan terlalu lama dicatat sebagai satu kali terlambat. Hasil true bila baru saja dicatat. */
  beat(s, now, dt) { if (!waiting(s.main, now)) { this.drift = 0; return false; } if ((this.drift += dt) < HEART.late) return false; this.drift = 0; const m = miss(s.main); this.c.change({ ...s, main: m }); this.late(s.main, m, `${s.main.name} menunggu terlalu lama`); return true; }
  /** Sesudah terlambat: tingkat hatinya turun, atau baru peringatan. */
  late(a, b, text) { const x = heartLevel(a), y = heartLevel(b); if (x !== y) return this.mood(b, x, y); toast(`${text}. ${feelOf(b).ms ? `Terlambat ${feelOf(b).ms} dari ${MISSES}.` : "Ayo rawat dia!"}`); this.c.play("land"); }
  /** Memberi tahu saat tingkat hati berganti. */
  mood(m, a, b) {
    const i = HEARTS.indexOf(b), up = i < HEARTS.indexOf(a), pct = Math.round((b.f - 1) * 100); toast(up ? `${b.icon} ${m.name} sekarang ${b.name.toLowerCase()}!${pct > 0 ? ` Serang dan Tahan +${pct}%.` : pct ? "" : " Statusnya pulih."}` : `${b.icon} ${m.name} ${b.name.toLowerCase()} karena ${MISSES} kali terlambat dirawat. Serang dan Tahan ${pct ? `${pct > 0 ? "+" : ""}${pct}%` : "normal"}.`); this.c.play(up ? "gem" : "land");
  }
  wishes(dt, s) {
    if (this.wish) { if ((this.wish.left -= dt) <= 0 || !s.forest[this.wish.slot]) { this.wish = null; this.c.area(); } return; } if ((this.next -= dt) > 0) return; this.next = WISH.every; const scene = this.c.scene(), list = Object.keys(scene.pals).filter((k) => k !== "main" && s.forest[k]); if (!list.length) return;
    const slot = list[Math.floor(Math.random() * list.length)]; this.wish = { slot, kind: Math.random() < 0.5 ? "elus" : SPECIES[s.forest[slot].sp].favorite, left: WISH.last }; this.c.area();
  }
  /** Pemain datang: kangen bila lama tidak bertemu, dan sekali sehari hewannya membawakan buah. */
  welcome() {
    let s = this.c.saves().data; const now = serverNow(), m = missed(s.main, s.at, now); if (m !== s.main) s = this.c.change({ ...s, main: m }); const g = gift(s, now), p = this.c.scene().pals.main; if (p && (g || m !== s.main)) Object.assign(p.f.b, { x: this.c.scene().b.x, z: this.c.scene().b.z - 9 });
    if (g) { this.c.change(g.save); setTimeout(() => { toast(`${s.main.name} menyambutmu dan membawakan ${FOODS[g.food].icon} ${FOODS[g.food].name}!`); this.c.scene()?.cheer(false); this.c.play("coin"); }, 1800); return true; } if (feelOf(this.main).k === "kangen") { toast(`${MOODS.kangen.say.replace("{n}", s.main.name)}.`); return true; } return false;
  }
  /** Perasaan `k` ditolong. Hasil false bila hewannya memang tidak merasakannya; hitungannya tetap kembali dari nol. */
  help(k) {
    const s = this.c.saves().data, m = soothe(s.main, k, serverNow()); if (k === "kantuk") this.play.up = 0; if (k === "sakit") this.play.low = 0; if (!m) { const r = relieve(s.main, k); if (r !== s.main && (k === "mules" || k === "bosan")) this.c.change({ ...s, main: r }); return false; }
    this.c.change({ ...s, main: m }, true); const b = this.c.scene().pals.main.f.b; this.c.scene().cheer(false); this.c.play("mission"); this.c.pop(this.c.scene().screen(b.x, b.y + 1.6, b.z), "💖 +4", "good"); const h = heartLevel(m); if (h !== heartLevel(s.main)) this.mood(m, heartLevel(s.main), h); else toast(`${m.name} merasa disayang! Hatinya membaik.`); return true;
  }
  /** Satu detik tidur; cukup lama tidur berarti tidak mengantuk lagi. Hasil: masih harus tidur? */
  sleep() { this.nap++; if (this.nap === NAP) this.help("kantuk"); return feelOf(this.main).k === "kantuk" && this.nap < NAP; }
  clean() {
    const s = this.c.saves().data, scene = this.c.scene(), i = scene.poopNear(), po = feelOf(s.main).po?.[i]; if (!po) return; scene.sparks.burst(po.x, 0.4, po.z, 20, ["#8fe3ff", "#ffffff", "#ffd23f"], 2.6); this.c.play("bilas"); const m = cleanUp(s.main, i), a = heartLevel(s.main), b = heartLevel(m); this.c.change({ ...s, main: m }, true); if (a !== b) this.mood(m, a, b); else toast(feelOf(m).po ? "Bersih! Masih ada lagi." : "Bersih! Pulaunya wangi lagi.");
  }
  /** Merawat teman hutan. kind = "elus" atau makanan. */
  pal(slot, kind) {
    const s = this.c.saves().data, now = Date.now(), w = this.wish?.slot === slot ? this.wish.kind : null, r = befriend(s, slot, kind, w, now - (this.soft[slot] ?? 0) > WISH.rest); if (!r) return; if (kind === "elus") this.soft[slot] = now; if (r.match) { this.wish = null; this.next = WISH.every; }
    const scene = this.c.scene(), p = scene.pals[slot], m = r.save.forest[slot]; this.c.change(r.save, r.ups > 0); if (p) { p.view.once(kind === "elus" ? "happy" : "eat", kind === "elus" ? 1 : 2); this.c.pop(scene.screen(p.f.b.x, p.f.b.y + 1.3, p.f.b.z), r.add ? `❤️ +${r.add}` : "❤️", r.match ? "good" : ""); if (r.match) scene.sparks.burst(p.f.b.x, 1, p.f.b.z, 16, ["#ff9fb6", "#ffd23f", "#ffffff"], 2.4); } this.c.play(r.match ? "mission" : "gem"); if (r.ups) toast(`${m.name} naik ke level ${m.lv}!`); else if (r.match) toast(`${m.name} senang sekali! Itu yang dia mau.`);
  }
  /** Balon pikiran mengikuti kepala hewannya; dipanggil setiap gambar. */
  draw() {
    const scene = this.c.scene(), s = this.c.saves()?.data, list = []; if (scene && s && !scene.posing && !scene.atNest && !(scene.care?.kind && !scene.care.away) && !scene.training) { const f = scene.care?.away ? { icon: "💤" } : feeling(s.main, serverNow()); if (f) list.push(["main", f.icon]); if (this.wish && !scene.wild) list.push([this.wish.slot, this.wish.kind === "elus" ? "❤️" : FOODS[this.wish.kind].icon]); }
    for (let i = 0; i < 2; i++) { const n = (this.bubbles[i] ??= $("world3d").insertBefore(el("b", { class: "think" }), $("area"))), q = list[i], p = q && scene.pals[q[0]], at = p && scene.screen(p.view.root.position.x, p.view.root.position.y + p.view.skin().height + 0.32, p.view.root.position.z); n.hidden = !at; if (at) { if (n.textContent !== q[1]) n.textContent = q[1]; n.style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-100%)`; } }
  }
}
