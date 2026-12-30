// "Mimpi": latihan terpandu untuk tiap fitur. Selama bermimpi permainan memakai DreamStore, salinan yang tidak pernah ditulis ke HP atau akun.
import { $, el, toast } from "../../js/ui/dom.js";
import { hush, speak } from "../../js/ui/speak.js";
import { serverNow } from "../../js/firebase/client.js";
import { BREED_TIME } from "./data/breed.js";
import { AREAS, TOILET } from "./data/island.js";
import { eggLeft, eggOf } from "./systems/breed.js";
import { fuseTotal } from "./systems/growth.js";
import { feelOf } from "./systems/mood.js";
import { SPECIES } from "./data/species.js";
import { newMonster } from "./systems/monster.js";
import { paintRing } from "./ui/panels.js";

export class DreamStore { constructor(data) { this.data = structuredClone(data); this.kept = true; } save(data) { this.data = { ...data, at: Math.floor(serverNow()) }; return this.data; } push() {} close() {} online(job) { return job(); } }
const NEST = AREAS.find((a) => a.id === "sarang"), by = (a, r, side = 0) => ({ x: a.x + Math.sin(a.a + side) * r, z: a.z + Math.cos(a.a + side) * r, a: a.a + Math.PI }), shown = (id) => !$(id).hidden, pal = (sp, name, level = 6) => newMonster(sp, { name, level, now: serverNow() });
/** Berkenalan dengan Hewan Utama lain: bertarung sebentar memakai hewan itu, dengan level yang sama. Hanya dari Buku Panduan. */
function meet(sp, bit, end, tip) {
  const s = SPECIES[sp]; return { bit, icon: s.icon, name: `Mencoba ${s.name}`, arena: "mudah", weak: 0.75, keep: 0.12, end, can: (save) => save.main.sp !== sp, data: (save) => { const { lv, stage = 0, ev = 0 } = save.main; save.main = { ...newMonster(sp, { name: s.stages[stage], level: lv, now: serverNow() }), stage, ev, tr: Array(stage).fill("penyayang") }; }, steps: [
    { say: `Kamu sekarang ${s.name}! Tekan tombol kuning untuk menyerang.`, at: '[data-key="s0"]', until: (g) => g.battle.b.dealt > 0 }, { say: tip, at: '[data-key="s1"]', until: (g) => g.battle.b.main.ready[s.skills[1][0]] > 0 || g.battle.b.over }, { say: "Hebat! Coba gerakan lainnya sesukamu.", until: (g) => g.t > 14 || (g.battle.b.over && g.t > 2) }] };
}
/** Isi mimpi. data(s) menyiapkan salinan; steps: say = petunjuk, at = tombol yang ditunjuk, mark = tempat yang ditunjuk panah, until = selesai bila benar, enter = sekali di awal, again = dibuka lagi bila panelnya tertutup.
    g = { s: simpanan mimpi, scene, battle, api, t: detik sejak langkah dimulai }. */
export const DREAMS = {
  rasa: { bit: 1, icon: "💩", name: "Menolong saat mulas", ask: "Mau lihat dulu cara menolongnya?", start: by(TOILET, 9), data: (s) => { s.main.fe = { ...feelOf(s.main), k: "mules", since: serverNow() + 9e5, po: null, mo: 70 }; },
    end: "Kalau sering ditolong, {n} makin kuat. Kalau tiga kali terlambat, hatinya turun.", steps: [
      { say: "Lihat balon pikiran {n}. Perutnya mulas!", until: (g) => g.t > 4 }, { say: "Geser joystick ke Toilet. Ikuti panahnya.", mark: TOILET, until: (g) => g.scene.area?.id === "toilet" }, { say: "Tekan Antar ke toilet.", at: '[data-act="toilet"]', until: (g) => g.scene.care.kind === "toilet" || !feelOf(g.s.main).k },
      { say: "Tunggu sebentar, ya.", until: (g) => !feelOf(g.s.main).k && g.t > 1 }, { say: "Lega! Sekarang bersihkan kotorannya.", at: '[data-act="clean"]', mark: (g) => feelOf(g.s.main).po?.[0], until: (g) => !feelOf(g.s.main).po && g.t > 1 }] },
  tarung: { bit: 2, icon: "⚔️", name: "Bertarung", ask: "Mau latihan bertarung dulu dalam mimpi?", arena: "mudah", data: () => {}, weak: 0.4, end: "Hebat! Begitulah cara bertarung.", steps: [
    { say: "Dorong joystick ke atas untuk mendekati lawan.", until: (g) => g.t > 1 && Math.hypot(g.battle.b.foe.x - g.battle.b.main.x, g.battle.b.foe.z - g.battle.b.main.z) < 3 }, { say: "Tekan tombol kuning untuk menyerang.", at: '[data-key="s0"]', until: (g) => g.battle.b.dealt > 0 },
    { say: "Kalau ada lingkaran merah, tekan Hindar!", at: '[data-key="dodge"]', until: (g) => g.battle.b.main.ready.dodge > 0 }, { say: "Pintar! Sekarang kalahkan lawannya.", at: '[data-key="s0"]', until: (g) => g.battle.b.over }] },
  tangkap: { bit: 4, icon: "🫧", name: "Menangkap monster hutan", ask: "Mau latihan menangkap dulu dalam mimpi?", arena: "hutan", weak: 0.55, keep: 0.2, data: (s) => { s.forest = { s0: { ...pal("leaf_bunny", "Kiko", s.main.lv), st: "support" } }; s.inv = { ...s.inv, gelembung: 5 }; }, end: "Berhasil! Di hutan, kamu juga bisa memberi makanan kesukaannya.", steps: [
    { say: "Serang pelan-pelan sampai dia lelah.", at: '[data-key="s0"]', until: (g) => g.battle.b.tired || g.battle.b.over }, { say: "Dia lelah! Tekan Tangkap.", at: "#catchGo", until: (g) => g.battle.toss || g.battle.b.over }, { say: "Gelembungnya bergoyang… semoga berhasil!", until: (g) => g.battle.b.over && g.t > 1 }] },
  telur: { bit: 8, icon: "🥚", name: "Menetaskan telur", ask: "Mau mencoba menetaskan telur dulu dalam mimpi?", start: by(NEST, 3.9), data: (s) => { s.forest = { s0: pal("leaf_bunny", "Kiko"), s1: pal("aqua_turtle", "Pino") }; }, end: "Telur sungguhan butuh 3 menit, dan boleh ditinggal bermain.", steps: [
    { say: "Pilih dua induk.", at: '#breedPals [aria-pressed="false"]', enter: (g) => g.api.breed(), again: (g) => !$("breed").open && g.api.breed(), until: () => document.querySelectorAll('#breedPals [aria-pressed="true"]').length === 2 }, { say: "Tekan Mulai.", at: "#breedGo", again: (g) => !$("breed").open && !eggOf(g.s) && g.api.breed(), until: (g) => eggOf(g.s) },
    { say: "Telurnya hangat. Di mimpi, menunggunya cuma sebentar.", enter: (g) => { const [k, m] = eggOf(g.s); g.api.save({ ...g.s, forest: { ...g.s.forest, [k]: { ...m, at: serverNow() - BREED_TIME + 4000 } } }); }, until: (g) => eggLeft(eggOf(g.s)[1], serverNow()) === 0 }, { say: "Telurnya bergerak! Tekan Tetaskan.", at: '[data-act="hatch"]', until: () => shown("hatchTap") },
    { say: "Ketuk telurnya lima kali!", until: (g) => !eggOf(g.s) }, { say: "Lihat siapa yang lahir!", until: () => $("born").open }, { say: "Beri nama, lalu tekan Selamat datang.", at: "#bornGo", until: (g) => !g.scene.atNest }] },
  fusion: { bit: 16, icon: "💠", name: "Power Fusion", ask: "Mau mencoba Power Fusion dulu dalam mimpi?", start: { x: 0, z: 14, a: Math.PI }, data: (s) => { s.inv = { ...s.inv, kristal: 40 }; s.main.fu = { a: 0, d: 0, s: 0 }; }, end: "Kristal didapat dari menang bertarung. Pilihannya bisa diulang kapan saja.", steps: [
    { say: "Pilih satu jalur untuk menguatkan {n}.", at: "[data-fuse]", enter: (g) => g.api.fusion(), again: (g) => !$("fusion").open && g.api.fusion(), until: (g) => fuseTotal(g.s.main) > 0 }, { say: "Angkanya naik! Tekan sekali lagi.", at: "[data-fuse]", again: (g) => !$("fusion").open && g.api.fusion(), until: (g) => fuseTotal(g.s.main) > 1 }, { say: "Kalau berubah pikiran, tekan Ulang. Kristalnya kembali semua.", at: "#fuseReset", again: (g) => !$("fusion").open && g.api.fusion(), until: (g) => fuseTotal(g.s.main) === 0 }] },
  evolusi: { bit: 32, icon: "🌟", name: "Evolusi", ask: "Mau mengintip evolusi dalam mimpi?", start: { x: 0, z: 14, a: Math.PI }, can: (s) => (s.main.stage ?? 0) < 2, data: (s) => { const top = s.main.stage === 1; Object.assign(s.main, { lv: Math.max(s.main.lv, top ? 51 : 21), bond: 100 }); s.prog = { ...s.prog, win: 99, dex: 7 }; s.forest = { s0: pal("leaf_bunny", "Kiko"), s1: pal("aqua_turtle", "Pino"), s2: pal("volt_chick", "Cici") }; }, end: "Caramu merawat {n} menentukan sifat dan warnanya nanti.", steps: [
    { say: "Bayangkan semua syaratnya sudah lengkap. Tekan Evolusi!", at: "#evoGo", enter: (g) => g.api.evo(), again: (g) => !$("evo").open && !g.scene.posing && g.api.evo(), until: (g) => g.scene.posing }, { say: "{n} bercahaya!", until: () => $("grown").open }, { say: "Wah! Tekan Hebat.", at: "#grownGo", until: (g) => !g.scene.posing }] },
  flare_fox: meet("flare_fox", 0, "Fenara cepat dan suka menyerang.", "Terjang Bara sangat kuat. Tekan Terjang Bara."), aqua_drake: meet("aqua_drake", 0, "Lutrin kuat bertahan, dan ombaknya memperlambat lawan.", "Kibas Air memperlambat lawan. Tekan Kibas Air."), leaf_guardian: meet("leaf_guardian", 0, "Tunara bisa memulihkan diri dan menyemangati teman.", "Tunara bisa memulihkan diri. Tekan Embun Daun."),
  volt_lynx: meet("volt_lynx", 0, "Voltki menyerang paling cepat dari semuanya.", "Cakarnya cepat sekali! Coba juga Lompat Petir."), terra_golem: meet("terra_golem", 0, "Batura lambat, tetapi paling kokoh.", "Batura punya perisai sejak bayi. Tekan Kulit Batu."), zephyr_wolf: meet("zephyr_wolf", 0, "Ermira paling sering bisa menghindar.", "Ermira lincah. Tekan Terjang Angin."),
};
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
export class Dreams {
  /** api: { saves(), use(simpanan), scene(), battle(), home(start), fight(jenis), save(simpanan), breed(), evo(), fusion(), ask(judul, teks, ya, tidak), mark(bit), where() } */
  constructor(api) { this.api = api; this.on = null; }
  /** Pertama kali membuka fitur: tawarkan mimpinya. Sesudah itu langsung menjalankan go(). */
  async offer(id, go) {
    const d = DREAMS[id], s = this.api.saves().data; if (this.on || (s.prog.dream ?? 0) & d.bit || (d.can && !d.can(s)) || (location.port === "5050" && window.__tanpaMimpi)) return go(); this.api.mark(d.bit); if (await this.api.ask(`${d.icon} ${d.name}`, d.ask, "💤 Ya, bermimpi dulu", "Tidak usah")) return this.start(id); return go();
  }
  async start(id) {
    if (this.on) return; const d = DREAMS[id], api = this.api, real = api.saves(), name = real.data.main.name, back = api.where(); this.on = id; this.api.mark(d.bit); for (const x of document.querySelectorAll("dialog[open]")) x.close(); this.fade(`${name} tertidur… 💤`); await pause(900); let done = false;
    try {
      const store = new DreamStore(real.data); d.data(store.data); store.data.main.fe = d === DREAMS.rasa ? store.data.main.fe : { ...feelOf(store.data.main), k: null, po: null, mo: 75 }; api.use(store); document.body.classList.add("mimpi");
      if (d.arena) { await api.fight(d.arena); const b = api.battle(); if (!b) throw new Error("arena mimpi"); b.b.foe.hp = Math.round(b.b.foe.max * d.weak); } else await api.home(d.start); this.fade(null); await pause(500); done = await this.run(d, name); if (done) { this.say(d.end.replace("{n}", name)); await this.wait(4200); }
    } catch (e) { console.warn("mimpi", e); }
    this.fade(`${name} bangun! ☀️`); await pause(900); this.stop(); for (const x of document.querySelectorAll("dialog[open]")) x.close(); api.use(real); document.body.classList.remove("mimpi"); this.on = null; await api.home(back); this.fade(null); toast(done ? "Itu tadi mimpi. Sekarang giliranmu sungguhan!" : "Mimpinya bisa diulang dari Buku Panduan di kartu monster.");
  }
  /** Menjalankan langkah satu per satu. Hasil true bila selesai, false bila dibangunkan. */
  async run(d, name) {
    this.awake = false; for (const step of d.steps) {
      const t0 = performance.now(), g = () => ({ s: this.api.saves().data, scene: this.api.scene(), battle: this.api.battle(), api: this.api, t: (performance.now() - t0) / 1000 }); step.enter?.(g()); this.say(step.say.replaceAll("{n}", name)); let ok = false;
      while (!ok) { if (this.awake) return false; const now = g(); if (!now.scene && !now.battle) throw new Error("adegan hilang"); if (now.battle) { const m = now.battle.b.main; m.hp = Math.max(m.hp, Math.round(m.max * 0.5)); if (d.keep) { const f = now.battle.b.foe; if (!now.battle.b.over) f.hp = Math.max(f.hp, Math.round(f.max * d.keep)); } } ok = !!step.until(now); if (ok) break; step.again?.(now); this.point(step, now); await pause(140); }
      this.point({}, g()); if (g().battle === null && !g().scene) return false;
    } return true;
  }
  async wait(ms) { const end = performance.now() + ms; while (performance.now() < end && !this.awake) await pause(100); }
  wake() { this.awake = true; }
  say(text) { $("coachText").textContent = text; this.host(); $("coach").hidden = false; speak(text); }
  /** Petunjuk ikut masuk ke panel yang sedang terbuka, karena panel menutupi seluruh layar lain. */
  host() { const at = [...document.querySelectorAll("dialog[open]")].at(-1) ?? $("world3d"); if ($("coach").parentElement !== at) at.prepend($("coach")); }
  point(step, g) { this.host(); const n = step.at ? [...document.querySelectorAll(step.at)].find((x) => !x.disabled && x.offsetParent !== null) : null; if (n !== this.lit) { this.lit?.removeAttribute("data-tunjuk"); n?.setAttribute("data-tunjuk", ""); n?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); this.lit = n; } const m = typeof step.mark === "function" ? step.mark(g) : step.mark; g.scene?.setMark?.(m ?? null); }
  stop() { hush(); $("coach").hidden = true; $("world3d").append($("coach")); this.lit?.removeAttribute("data-tunjuk"); this.lit = null; }
  fade(text) { const n = $("sleepy"); if (text) n.textContent = text; n.classList.toggle("on", !!text); }
}
/** Buku panduan: semua mimpi bisa diulang. */
export function openGuide(dreams, save) {
  $("guideList").replaceChildren(...Object.entries(DREAMS).map(([id, d]) => el("button", { type: "button", class: "btn alt sm", "data-dream": id, disabled: !!d.can && !d.can(save), hidden: !d.bit && !d.can(save), textContent: `${d.icon} ${d.name}`, onclick: () => { $("guide").close(); dreams.start(id); } }))); paintRing($("ring"), SPECIES[save.main.sp].elements); $("guide").showModal();
}
