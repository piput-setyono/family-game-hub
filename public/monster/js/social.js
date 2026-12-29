// Bermain bersama: Hutan Bersama, membuka dan mengunjungi pulau, sapaan, bintang jatuh, dan Tanding Persahabatan.
import { $, toast } from "../../js/ui/dom.js";
import { cleanName } from "../../js/backend/sanitize.js";
import { packAvatar, savedAvatar } from "../../js/core/avatar.js";
import { DOING, EMOTES, PVP, SEATS, STARS } from "./data/social.js";
import { Peers } from "./entities/peers.js";
import { together } from "./net/clock.js";
import { Full, World, me, now, peek, publish, watchIslands } from "./net/world.js";
import { DuelScene } from "./scenes/duel.js";
import { VisitScene } from "./scenes/visit.js";
import { addFriend, dropFriend, duelDone, isFriend, packIsland, packMain, packPos, readIsland, readMain, starPrize, starSpots, starTurn, wearHat } from "./systems/social.js";
import { closeSocial, openSocial, paintCrowd, paintEmotes, paintMate, paintSocial, showDuel } from "./ui/social-ui.js";

const WHY = { nama: "Nama itu belum ada. Cek lagi tulisannya, sama seperti di Kartu Petualang.", kosong: "Pulaunya belum bisa dikunjungi. Temanmu perlu bermain sekali lagi dulu.", aturan: "Berkunjung saat teman tidak ada belum diaktifkan. Coba saat pulaunya sedang dibuka.", tutup: "Pulaunya baru saja ditutup." };
const fk = (k) => { try { return localStorage.getItem(`fk.${k}`); } catch { return null; } }, clockText = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export class Social {
  /** c: { scene(), battle(), saves(), change(), dreaming(), engine(), ask(), pop(), play(), start(Scene, opsi, teks), setBattle(), explore(at), home(at), busy() } */
  constructor(c) { this.c = c; this.net = null; this.last = { x: 0, y: 0, z: 0, a: 0, v: 0 }; this.isles = []; setInterval(() => this.tick(), 100); paintEmotes(EMOTES, (i) => this.hello(i)); }
  get save() { return this.c.saves()?.data; }
  who() { const a = this.c.saves().account; return { name: cleanName(a?.name ?? fk("name"), 14) || "Tamu", char: /^(fox|panda|frog|tiger|bunny|dragon)$/.test(a?.char ?? fk("char") ?? "") ? a?.char ?? fk("char") : "fox", look: a?.look ?? packAvatar(savedAvatar()), pid: a?.pid ?? null }; }
  make(isle) { const s = this.save; return new World({ who: this.who(), card: packMain(s.main, s.so.hat), isle: isle ? packIsland(s) : null, onRoom: (r) => this.heard(r), onClosed: () => this.closed() }); }
  /** Mencoba menyambung; pesan kesalahannya sudah ramah anak. */
  async link(job, isle = false) {
    if (this.joining || !this.save) return null; this.joining = true; this.drop(); const net = this.make(isle); this.keep();
    try { const r = await job(net); this.net = net; this.known = null; if (net.data) this.heard(net.data); return r ?? true; } catch (e) { console.warn("bersama", e.message); net.leave(); toast(e instanceof Full ? "Sudah penuh. Coba sebentar lagi ya." : WHY[e.message] ?? "Belum tersambung. Periksa sinyal, lalu coba lagi."); return null; } finally { this.joining = false; this.keep(); }
  }
  /** Sambungan dibiarkan terbuka selama bermain bersama atau panelnya terbuka; selain itu boleh tidur. */
  keep() { together.on = !!this.net; this.c.saves()?.hold(!!(this.net || this.joining || this.panel)); }
  /** Keluar dari permainan bersama. */
  drop() { const n = this.net; this.net = null; this.known = null; this.duel = null; this.asked = null; this.turn = null; this.c.scene()?.peers?.destroy(); if (this.c.scene()) this.c.scene().peers = null; this.c.scene()?.setStars?.([]); if (n) { n.leave(); this.keep(); } this.paint(); }
  closed() {
    const kind = this.net?.kind, had = !!this.net; this.net = null; if (this.duel) this.end("seri", "Lawanmu terputus."); this.c.scene()?.peers?.destroy(); if (this.c.scene()) this.c.scene().peers = null; if (!had) return; this.keep(); this.paint(); if (this.duel) return;
    if (kind === "tamu") { toast("Pulaunya sudah ditutup. Sampai jumpa lagi!"); if (this.c.scene()?.visit) this.c.home(); } else toast(kind === "hutan" ? "Sambungan terputus. Kamu tetap bisa menjelajah sendiri." : "Sambungan terputus. Pulaumu ditutup dulu.");
  }
  /** Tempat yang cocok dengan sambungan ini. */
  fits(s) { const k = this.net?.kind; return !!s && (k === "hutan" ? s.wild && !s.visit && s.zone === this.net.zone : k === "rumah" ? !s.wild : !!s.visit); }
  attach(s) {
    if (!this.net || this.net.dead || this.c.dreaming()) return this.paint(); if (this.net.kind !== "rumah" && !this.fits(s)) return this.drop(); if (!this.fits(s)) return this.paint();
    s.peers?.destroy(); s.peers = new Peers(s, { me: me(), now }); s.onStar = (q) => this.star(q); this.turn = null; if (this.net.data) { s.peers.sync(this.net.data); this.stars(this.net.data); } this.paint();
  }

  // ---- Panel ----
  open() {
    this.panel = true; this.keep(); this.unwatch ??= watchIslands((l) => { this.isles = l.map((r) => ({ ...r, name: cleanName(r.name, 14) || "Teman" })); this.repaint(); });
    openSocial(() => { this.panel = false; this.unwatch?.(); this.unwatch = null; this.keep(); }); this.repaint();
  }
  repaint() {
    if (!this.panel || !this.save) return; const guests = this.net?.kind === "rumah" ? Object.keys(this.net.data?.players ?? {}).length - 1 : -1;
    paintSocial({ save: this.save, isles: this.isles, guests, account: !!this.c.saves().account }, { world: () => { closeSocial(); this.c.map(); }, toggle: () => this.toggle(), join: (r) => this.join(r), friend: (f) => this.call({ pid: f.p }, f.n), name: (t) => this.call({ name: t }, t), forget: async (f) => { closeSocial(); if (await this.c.ask(`Hapus ${f.n} dari daftar teman?`, "Kalian bisa berteman lagi saat bertemu.", "Hapus", "Batal")) this.c.change(dropFriend(this.save, f.p), true); this.open(); }, hat: (h) => { this.c.change(wearHat(this.save, h), true); this.c.play("gem"); this.repaint(); } });
  }
  async world(zone) { toast("Mencari teman bermain…"); if (await this.link((n) => n.shared(zone))) await this.c.explore(null, zone); }
  async toggle() { if (this.net?.kind === "rumah") { this.drop(); toast("Pulaumu ditutup. Tamu sudah pulang."); return this.repaint(); } if (!(await this.link((n) => n.open(), true))) return; this.attach(this.c.scene()); this.repaint(); this.c.play("mission"); toast("Pulaumu terbuka! Temanmu bisa melihatnya di daftar pulau."); }
  async join(row) { closeSocial(); toast(`Berlayar ke pulau ${row.name}…`); const r = await this.link((n) => n.visit(row.code)); if (!r) return; const isle = readIsland(r.live?.isle?.d); if (!isle) return this.drop(); await this.sail(isle, row.name, true); }
  /** Berkunjung saat pemiliknya tidak bermain. */
  async call(who, label) {
    const name = who.name === undefined ? null : cleanName(who.name, 14); if (who.name !== undefined && !name) return toast("Ketik nama temanmu dulu."); const online = this.isles.find((r) => r.name.toLowerCase() === String(name ?? label).toLowerCase()); if (online) return this.join(online);
    if (this.joining) return; this.joining = true; let got; try { got = await peek({ name, pid: who.pid ?? null }); } catch (e) { return void toast(WHY[e.message] ?? "Belum tersambung. Periksa sinyal, lalu coba lagi."); } finally { this.joining = false; }
    const isle = readIsland(got.text); if (!isle) return toast(WHY.kosong); closeSocial(); this.drop(); const own = got.pid === this.c.saves().account?.pid; if (own) return toast("Itu pulaumu sendiri!"); if (!isFriend(this.save, got.pid)) { const s = addFriend(this.save, got.pid, name ?? label); if (s) this.c.change(s, true); } await this.sail(isle, label, false);
  }
  async sail(isle, owner, here, start) { this.trip = { isle, owner, here }; const s = await this.c.start(VisitScene, { isle, owner, here, ...(start ? { start } : {}) }, `Berlayar ke pulau ${owner}…`); if (s) toast(here ? `Selamat datang di pulau ${owner}!` : `Ini pulau ${owner}. ${isle.main.name} menjaganya.`); }
  /** Kembali ke tempat semula setelah bertanding. */
  async back(at) { const k = this.net?.kind; if (k === "hutan") return this.c.explore(at, this.net.zone); if (k === "tamu" && this.trip) return this.sail(this.trip.isle, this.trip.owner, true, at); return this.c.home(at); }
  /** Isi pulau dikirim ke server setelah simpanan aman, supaya bisa dikunjungi kapan saja. */
  async share() { const a = this.c.saves()?.account, s = this.save; if (!a || !s || this.closedRules || this.c.dreaming()) return; const text = packIsland(s); if (text === this.shared) return; this.shared = text; try { if (!(await publish(a.pid, text))) this.closedRules = true; } catch { this.shared = null; } }

  // ---- Kabar dari room ----
  heard(r) {
    if (!this.net) return; const s = this.c.scene(), ids = Object.keys(r.players), my = me(), name = (id) => cleanName(r.players[id]?.name ?? this.known?.[id], 14) || "Teman"; if (this.fits(s)) s.peers?.sync(r);
    if (this.known) for (const id of ids) if (id !== my && !this.known[id]) { toast(`${name(id)} datang!`); this.c.play("coin"); } if (this.known && this.net.kind !== "tamu") for (const id of Object.keys(this.known)) if (!r.players[id] && id !== my) toast(`${name(id)} pulang.`); this.known = Object.fromEntries(ids.map((id) => [id, r.players[id].name]));
    if (this.net.kind === "tamu" && r.live?.isle && r.live.isle.d !== this.isleText) { const first = this.isleText === undefined; this.isleText = r.live.isle.d; const isle = readIsland(this.isleText); if (isle && !first && s?.visit) { this.trip = { ...this.trip, isle }; s.setIsle(isle, true); s.setMonsters(this.save).catch(() => {}); } }
    this.stars(r); this.mail(r.live?.q?.[my] ?? {}, r); for (const [id, d] of Object.entries(r.live?.d ?? {})) if (this.duel?.id === id) this.duelNews(d); else if (!this.duel && !this.c.battle() && [d.a, d.b].includes(my) && !d.e && now() - d.t < 12000 && this.done !== id) this.begin(id, d, r); this.paint(); this.repaint();
  }
  tick() {
    const n = this.net; if (!n || n.dead || !n.code) return; const s = this.c.scene(), on = this.fits(s), b = on ? s.b : null; if (b) this.last = { x: b.x, y: b.y, z: b.z, a: b.a, v: b.v }; const f = on ? DOING.jalan : this.c.battle() || !s ? DOING.tarung : DOING.pergi; n.move(packPos(on ? this.last : { ...this.last, v: 0 }, f, now()), !on || b.v < 0.05); if (this.save) n.dress(packMain(this.save.main, this.save.so.hat), n.isle ? packIsland(this.save) : null);
    if (on && n.kind === "hutan" && starTurn(now()) !== this.turn && n.data) this.stars(n.data); if ((this.slow = (this.slow ?? 0) + 1) % 10 === 0) this.paint(); if (this.duel) this.watchDuel();
  }
  paint() {
    const n = this.net, s = this.c.scene(), on = this.fits(s), d = this.duel; if (d && this.c.battle()) return d.result ? paintCrowd("", false) : paintCrowd(`⏱ ${Math.ceil(this.c.battle().b?.left ?? PVP.time)}`, false); if (!n || !on) return paintCrowd(n?.kind === "rumah" && s ? "🏝️ Terbuka" : "", false);
    const people = Object.keys(n.data?.players ?? {}).length, left = s.stars?.length ?? 0; paintCrowd(`👥 ${people}/${SEATS}${n.kind !== "hutan" ? "" : left ? `  ⭐ ${STARS.count - left}/${STARS.count}` : `  ⭐ ${clockText((starTurn(now()) + 1) * STARS.every - now())}`}`, true);
  }
  hello(i) { const t = performance.now(); if (!this.net || t - (this.said ?? -9e9) < 1200) return; this.said = t; this.net.write(`live/e/${me()}`, `${Math.floor(now()).toString(36)}|${i}`).catch(() => {}); const s = this.c.scene(); if (s) { this.c.pop(s.screen(s.b.x, s.b.y + 2.1, s.b.z), EMOTES[i][0]); s.cheer(false); } this.c.play("gem"); }

  // ---- Bintang Jatuh ----
  stars(r) {
    const s = this.c.scene(); if (this.net?.kind !== "hutan" || !this.fits(s) || !s.land) return; const turn = starTurn(now()); if (turn !== this.turn) { this.turn = turn; this.spots = starSpots(turn, (x, z) => s.open(x, z)); this.mine = 0; if (r.meta?.hostId === me()) for (const k of Object.keys(r.live?.s ?? {})) if (Number(k) !== turn) this.net.write(`live/s/${k}`, null).catch(() => {}); }
    const taken = r.live?.s?.[turn] ?? {}, left = this.spots.filter((q) => !taken[q.i] && !this.held?.has(`${turn}-${q.i}`)); s.setStars(left);
    if (Object.keys(taken).length >= STARS.count && this.save.so.star.w !== turn) { const p = starPrize(this.save, turn, now()); this.c.play("mission"); s.cheer(); if (p) { this.c.change(p.save, true); toast(`Semua bintang terkumpul! Kalian semua dapat ${p.items.map(([i]) => `${i.icon} ${i.name}`).join(" dan ")}.`); } else { this.c.change({ ...this.save, so: { ...this.save.so, star: { ...this.save.so.star, w: turn } } }); toast("Semua bintang terkumpul! Hadiah hari ini sudah habis, besok lagi ya."); } }
  }
  star(q) { (this.held ??= new Set()).add(`${this.turn}-${q.i}`); this.c.play("coin"); this.net?.write(`live/s/${this.turn}/${q.i}`, me()).catch(() => { this.held.delete(`${this.turn}-${q.i}`); }); this.paint(); }

  // ---- Pemain di dekatmu ----
  /** true = panel area digambar di sini. */
  area(a) {
    const s = this.c.scene(); if (a?.id === "peer") { const q = a.peer, m = q.main; paintMate({ icon: m ? "🧒" : "👤", name: q.name, note: m ? `Bersama ${m.name}, ${m.stage ? ["", "Remaja", "Dewasa"][m.stage] : "Bayi"}` : "Sedang datang…" }, [["👋 Sapa", () => this.hello(0), "sapa"], ["⚔️ Tanding", () => this.challenge(q), "tanding", !m || !!this.asked], ...(q.pid && !isFriend(this.save, q.pid) ? [["➕ Teman", () => this.befriend(q), "teman"]] : [])]); return true; }
    if (!s?.visit) return false; if (!a) { $("area").hidden = true; return true; } if (a.id === "teman") { const p = s.host[a.slot]; if (!p) return true; paintMate({ icon: "🐾", name: `${p.name} Lv ${p.lv}`, note: `Hewan ${s.isleOf}` }, [["❤️ Elus", () => { const q = s.pals[a.slot]; if (!q) return; q.view.once("happy"); this.c.play("gem"); this.c.pop(s.screen(q.f.b.x, q.f.b.y + 1.3, q.f.b.z), "❤️"); }, "elus"]]); return true; }
    paintMate({ icon: a.icon, name: a.name, note: a.note }, a.home ? [["Pulang", () => this.c.home(), "pulang"]] : []); return true;
  }
  befriend(q) { const s = addFriend(this.save, q.pid, q.name); if (!s) return toast("Daftar temanmu penuh. Hapus satu dulu di Dermaga."); this.c.change(s, true); this.c.play("mission"); toast(`${q.name} sekarang temanmu! Kunjungi pulaunya lewat Dermaga.`); this.c.refresh(); }

  // ---- Tanding Persahabatan ----
  challenge(q) { if (this.asked || this.duel) return; this.asked = { to: q.id, name: q.name, t: now() }; this.net.write(`live/q/${q.id}/${me()}`, { t: Math.floor(now()) }).catch(() => {}); toast(`Mengajak ${q.name} bertanding. Tunggu jawabannya…`); this.c.refresh(); const a = this.asked; setTimeout(() => { if (this.asked !== a) return; this.asked = null; this.net?.write(`live/q/${a.to}/${me()}`, null).catch(() => {}); toast(`${a.name} belum menjawab.`); this.c.refresh(); }, PVP.wait); }
  async mail(box, r) {
    for (const [from, v] of Object.entries(box)) {
      const key = `${from}-${v?.t}`; if (this.read?.has(key)) continue; (this.read ??= new Set()).add(key); this.net.write(`live/q/${me()}/${from}`, null).catch(() => {}); const name = cleanName(r.players[from]?.name, 14) || "Teman";
      if (v?.no) { if (this.asked?.to === from) { this.asked = null; toast(v.no === "sibuk" ? `${name} sedang sibuk. Coba sebentar lagi.` : `${name} belum mau bertanding.`); this.c.refresh(); } continue; } if (!r.players[from] || now() - v.t > PVP.wait) continue;
      const no = (why) => this.net?.write(`live/q/${from}/${me()}`, { no: why, t: Math.floor(now()) }).catch(() => {}); if (this.asked?.to === from && from < me()) continue; if (this.duel || this.asked && this.asked.to !== from || this.c.busy()) { no("sibuk"); continue; }
      const net = this.net; this.c.play("gem"); const yes = this.asked?.to === from || (await this.c.ask(`${name} mengajak tanding!`, "Tanding persahabatan: kekuatan disamakan, dan kalah tidak mengurangi apa pun.", "Ayo!", "Nanti saja")); if (this.net !== net) return; if (!yes) no("tolak"); else if (!this.net.data?.players[from] || now() - v.t > PVP.wait + 3000) toast(`${name} sudah tidak menunggu.`); else this.net.write(`live/d/${from}_${me()}`, { a: from, b: me(), t: Math.floor(now()) }).catch(() => {});
    }
  }
  async begin(id, d, r) {
    const first = d.a === me(), foeId = first ? d.b : d.a, foe = readMain(r.live?.c?.[foeId]); if (!foe) return; this.asked = null; this.duel = { id, foeId, first, foe, name: cleanName(r.players[foeId]?.name, 14) || "Teman", born: now(), at: { ...this.last }, t0: null }; const q = this.duel; for (const x of document.querySelectorAll("dialog[open]")) x.close();
    const s = await this.c.arena(DuelScene, { save: this.save, foe, first, now, startAt: () => q.t0, send: (t) => { if (this.duel === q && !q.result) this.net?.write(`live/d/${id}/s/${me()}`, t).catch(() => {}); }, onEvent: (ev) => this.c.show(ev) }, `Menuju arena bersama ${q.name}…`); if (this.duel !== q) return; if (!s) { this.duel = null; return this.back(q.at); }
    q.scene = s; $("foeName").textContent = `${foe.name} (${q.name})`; toast(`Menunggu ${q.name}…`); this.net?.write(`live/d/${id}/r/${me()}`, true).catch(() => {}); if (this.net?.data?.live?.d?.[id]) this.duelNews(this.net.data.live.d[id]);
  }
  duelNews(d) {
    const q = this.duel; if (!q?.scene || q.result) return; if (d.r?.[me()] && d.r?.[q.foeId] && !d.t0 && q.first && !q.set) { q.set = true; this.net.write(`live/d/${q.id}/t0`, Math.floor(now() + 3000)).catch(() => {}); } if (d.t0 && !q.t0) { q.t0 = d.t0; q.heard = now(); this.c.countdown(Math.max(0, d.t0 - now())); }
    const s = d.s?.[q.foeId]; if (s && s !== q.s) { q.s = s; q.heard = now(); q.scene.receive(s); } if (d.e && !q.scene.b.over) { const w = d.e.w; q.scene.show({ type: "over", result: q.scene.b.over = w === "seri" ? "seri" : w === me() ? "menang" : "kalah" }); }
  }
  /** Diperiksa sepuluh kali per detik: selesai, waktu habis, atau lawan menghilang. */
  watchDuel() {
    const q = this.duel, b = q?.scene?.b; if (!q || q.result) return; const t = now(), tell = (w) => this.net?.write(`live/d/${q.id}/e`, { w }).catch(() => {}); if (!q.t0) { if (t - q.born > PVP.ready) this.end("batal", `${q.name} belum siap. Coba lagi nanti ya.`); return; } if (!b) return;
    if (b.over) { if (b.over === "kalah") tell(q.foeId); else if (b.over === "menang") tell(me()); return this.end(b.over); } const over = (r) => { if (!b.over) { b.over = r; q.scene.show({ type: "over", result: r }); } };
    if (b.left <= 0) { q.late ??= t; if (q.first || t - q.late > 4000) { const r = b.verdict(); tell(r === "seri" ? "seri" : r === "menang" ? me() : q.foeId); over(r); } return; } if (t > q.t0 && t - q.heard > PVP.gone) { q.note = `${q.name} terputus, jadi hasilnya seri.`; tell("seri"); over("seri"); }
  }
  async quit() { const q = this.duel; if (!q || q.result) return; if (!q.t0) return this.end("batal", "Tanding dibatalkan."); if (!(await this.c.ask("Berhenti bertanding?", `${q.name} akan menang. Tidak ada yang hilang.`, "Berhenti", "Lanjut")) || this.duel !== q || q.result) return; this.net?.write(`live/d/${q.id}/e`, { w: q.foeId }).catch(() => {}); if (!q.scene.b.over) q.scene.show({ type: "over", result: q.scene.b.over = "kalah" }); }
  async end(result, note = "") {
    const q = this.duel; if (!q || q.result) return; q.result = result; this.done = q.id; const net = this.net; if (q.first) setTimeout(() => net?.write(`live/d/${q.id}`, null).catch(() => {}), 9000);
    if (result !== "batal") { const r = duelDone(this.save, { result: { menang: "w", kalah: "l", seri: "d" }[result], name: q.name, sp: q.foe.sp, now: now() }); this.c.saves().save(r.save, true); await new Promise((ok) => setTimeout(ok, 2300)); this.c.hide(); await showDuel(result, q.name, r, note || q.note); } else { toast(note); this.c.hide(); }
    if (this.duel === q) this.duel = null; this.c.setBattle(null); await this.back(q.at);
  }
}
