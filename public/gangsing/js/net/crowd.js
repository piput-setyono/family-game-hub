// Kampung bersama dan duel online. Memakai room Family Game Hub lewat sambungan yang sama dengan Tameria, jadi tidak perlu aturan database baru.
// Tanding: live/d/<id> = { h: pembuat, m: jenis, z: kursi "pemain|*|…" (* = komputer), t, ar, lv, r: { pemain: kartu }, l: { ronde: { pemain: "arah|mutu" } }, t0: { ronde: "waktu|yang pergi" },
//   s: { pemain: { ronde: masukan } }, x: { pemain: "ronde:langkah pergi" }, o: { pemain: keluar }, w: { pemain: mau tanding lagi }, e }
// Kumpul: live/g/<pembuka> = { m, n, lv, ar, t, p: { pemain: waktu ikut } }
import { toast } from "../../../js/ui/dom.js";
import { cleanName } from "../../../js/backend/sanitize.js";
import { packAvatar, randomAvatar, savedAvatar } from "../../../js/core/avatar.js";
import { Full, World, me, now } from "../../../monster/js/net/world.js";
import { packPos } from "../../../monster/js/systems/social.js";
import { CROWD, DOING, EMOTES } from "../data/village.js";
import { Peers } from "../entities/peers.js";
import { NET, NetRound } from "../systems/netplay.js";
import { rng, spec } from "../systems/battle.js";
import { someone } from "../systems/cup.js";
import { ARENA_IDS } from "../scenes/arenas.js";
import { packCard, readCard } from "../systems/save.js";

const fk = (k) => { try { return localStorage.getItem(`fk.${k}`); } catch { return null; } }, b36 = (n) => Math.floor(n).toString(36);
const BOT = "*", seatsOf = (d) => { const z = String(d?.z ?? "").split("|"); return z.length >= 2 && z.length <= 8 ? z : []; }, pickArena = () => ARENA_IDS[Math.floor(Math.random() * ARENA_IDS.length)];
export const GROUP = { tim: "2 lawan 2", ramai: "Ramai-ramai", piala: "turnamen" };
export class Crowd {
  /** c: { scene(), save(), busy(), doing(), ask(judul, isi, ya, tidak), play(), paint(), duel(q), over(q, hasil), closeAll() } */
  constructor(c) { this.c = c; this.net = null; this.tries = 0; this.gone = {}; this.rows = {}; this.last = { x: 0, y: 0, z: 0, a: 0, v: 0 }; setInterval(() => this.tick(), 50); document.addEventListener("visibilitychange", () => this.rest()); }
  get on() { return !!this.net?.data; } get me() { return me(); } now() { return now(); }
  who() { const ch = fk("char"); return { name: cleanName(fk("name"), 14) || "Tamu", char: /^(fox|panda|frog|tiger|bunny|dragon)$/.test(ch ?? "") ? ch : "fox", look: packAvatar(savedAvatar()), pid: null }; }
  /** Tidur saat layar lama ditinggal, supaya jatah sambungan gratis tidak habis. */
  rest() { clearTimeout(this.nap); if (document.hidden) this.nap = setTimeout(() => { if (document.hidden && this.net) { this.slept = true; this.drop(); } }, CROWD.REST); else if (this.slept) { this.slept = false; this.join(); } }
  /** Bergabung diam-diam; tanpa sinyal kampung tetap bisa dijelajahi sendiri. */
  async join() {
    if (this.joining || this.net || this.c.save().solo) return this.c.paint(); this.joining = true; this.c.paint(); const net = new World({ who: this.who(), card: packCard(this.c.save()), codes: CROWD.CODES, onRoom: (r) => this.heard(r), onClosed: () => this.closed() });
    try { await net.shared("kampung"); if (this.c.save().solo) return net.leave(); this.net = net; this.known = null; this.fail = null; this.tries = 0; if (net.data) this.heard(net.data); this.attach(); }
    catch (e) { console.warn("kampung", e.message); net.leave(); this.fail = e instanceof Full ? "Semua kampung sedang penuh." : "Belum tersambung."; clearTimeout(this.retry); this.retry = setTimeout(() => this.join(), Math.min(30000, 3000 * 2 ** this.tries++)); } finally { this.joining = false; this.c.paint(); }
  }
  /** Teman yang sinyalnya terputus sebentar tetap terlihat beberapa detik, supaya tidak hilang-timbul. */
  steady(r) {
    const t = performance.now(), players = { ...r.players }; for (const id of Object.keys(players)) { delete this.gone[id]; this.rows[id] = players[id]; }
    for (const id of Object.keys(this.rows)) if (!r.players[id]) { this.gone[id] ??= t; if (t - this.gone[id] < CROWD.HOLD) players[id] = this.rows[id]; else { delete this.gone[id]; delete this.rows[id]; } } return { ...r, players };
  }
  drop() { this.leaveGather(); this.gone = {}; this.rows = {}; const n = this.net; this.net = null; this.known = null; this.asked = null; clearTimeout(this.retry); this.unpeer(); if (this.duel) this.finish("putus"); n?.leave(); this.c.paint(); }
  unpeer() { const s = this.c.scene(); s?.peers?.destroy(); if (s) s.peers = null; }
  closed() { this.net = null; this.unpeer(); if (this.duel) this.finish("putus"); this.c.paint(); clearTimeout(this.retry); this.retry = setTimeout(() => this.join(), 1500); }
  /** Menampilkan pemain lain di adegan kampung yang baru dibuka. */
  attach() { const s = this.c.scene(); if (!s?.setShop || !this.net) return; s.peers?.destroy(); s.peers = new Peers(s, { me: me(), now }); if (this.net.data) s.peers.sync(this.view ?? this.net.data); }
  /** Isi Papan Hadir. */
  people() { const r = this.net?.data && (this.view ?? this.net.data); if (!r) return []; return Object.entries(r.players).map(([id, p]) => { const f = Number(String(r.live?.m?.[id] ?? "").split("|")[6]) || 0; return { id, me: id === me(), name: cleanName(p.name, 14) || "Teman", card: readCard(r.live?.c?.[id]), f: id === me() ? this.c.doing() : f, at: p.joinedAt }; }).sort((a, b) => b.me - a.me || a.at - b.at); }
  heard(raw) {
    if (!this.net) return; let r = this.steady(raw); const my = me(), name = (id) => cleanName(r.players[id]?.name ?? this.known?.[id], 14) || "Teman", ids = Object.keys(r.players); this.c.scene()?.peers?.sync(r);
    if (this.known && !this.duel) { for (const id of ids) if (id !== my && !this.known[id]) { toast(`${name(id)} datang!`); this.c.play("coin"); } for (const id of Object.keys(this.known)) if (!r.players[id] && id !== my) toast(`${name(id)} pulang.`); } this.known = Object.fromEntries(ids.map((id) => [id, r.players[id].name]));
    this.view = r; r = raw; const G = this.gathers; if (this.said2 && !this.duel) for (const g of G) if (g.id !== my && !this.said2.includes(g.id)) { toast(`${g.name} mengumpulkan pemain untuk ${GROUP[g.m]}!`); this.c.play("coin"); } this.said2 = G.map((g) => g.id); this.c.league?.()?.sync(raw); this.mail(r.live?.q?.[my] ?? {}, r); for (const [id, d] of Object.entries(r.live?.d ?? {})) if (this.duel?.id === id) this.news(d, r); else if ((!this.duel || (this.duel.over && this.duel.want)) && seatsOf(d).includes(my) && !d.e && now() - d.t < 12000 && this.done !== id) this.begin(id, d, r); this.c.paint();
  }
  tick() {
    const n = this.net; if (!n || n.dead || !n.code) return; if (n.data && Object.values(this.gone).some((t) => performance.now() - t >= CROWD.HOLD)) this.heard(n.data); const s = this.c.scene(), b = s?.setShop ? s.b : null; if (b) this.last = { x: b.x, y: b.y, z: b.z, a: b.a, v: b.v }; n.move(packPos(b ? this.last : { ...this.last, v: 0 }, this.c.doing(), now()), !b || Math.abs(b.v) < 0.05); n.dress(packCard(this.c.save())); if (this.duel) this.watch();
  }
  hello(i) { const t = performance.now(); if (!this.net || t - (this.said ?? -9e9) < 1200) return false; this.said = t; this.net.write(`live/e/${me()}`, `${b36(now())}|${i}`).catch(() => {}); this.c.play("gem"); return EMOTES[i]; }

  // ---- Ajakan ----
  challenge(id) {
    const r = this.net?.data, name = cleanName(r?.players[id]?.name, 14) || "Teman"; if (!r?.players[id] || this.asked || this.duel) return; if (!this.same(id)) return this.c.renew(); const a = (this.asked = { to: id, name, t: now() }); this.net.write(`live/q/${id}/${me()}`, { t: Math.floor(now()) }).catch(() => {}); toast(`Mengajak ${name} bertanding. Tunggu jawabannya…`); this.c.paint();
    setTimeout(() => { if (this.asked !== a) return; this.asked = null; this.net?.write(`live/q/${id}/${me()}`, null).catch(() => {}); toast(`${name} belum menjawab.`); this.c.paint(); }, CROWD.WAIT);
  }
  async mail(box, r) {
    for (const [from, v] of Object.entries(box)) {
      const key = `${from}-${v?.t}`; if (this.read?.has(key)) continue; (this.read ??= new Set()).add(key); this.net.write(`live/q/${me()}/${from}`, null).catch(() => {}); const name = cleanName(r.players[from]?.name, 14) || "Teman";
      if (v?.no) { if (this.asked?.to === from) { this.asked = null; toast(v.no === "sibuk" ? `${name} sedang sibuk. Coba sebentar lagi.` : `${name} belum mau bertanding.`); this.c.paint(); } continue; } if (!r.players[from] || now() - v.t > CROWD.WAIT) continue;
      const no = (why) => this.net?.write(`live/q/${from}/${me()}`, { no: why, t: Math.floor(now()) }).catch(() => {}), mutual = this.asked?.to === from; if (mutual && from < me()) continue; if (this.duel || this.asking || (this.c.league?.()?.on && !this.c.league().over && !this.c.league().lost) || (this.asked && !mutual) || (!mutual && this.c.busy())) { no("sibuk"); continue; }
      if (!this.same(from)) { no("tolak"); this.c.renew(); continue; } const net = this.net; this.c.play("gem"); this.asking = true; const yes = mutual || (await this.c.ask(`${name} mengajak tanding!`, "Level dan evolusi ikut dihitung, paling banyak +5%. Dua ronde memenangkan pertandingan.", "Mau!", "Nanti dulu", CROWD.WAIT)); this.asking = false; if (this.net !== net || !net) return;
      if (!yes) no("tolak"); else if (!net.data?.players[from] || now() - v.t > CROWD.WAIT + 3000) toast(`${name} sudah tidak menunggu.`); else this.open(from);
    }
  }
  /** Kedua HP harus memakai angka komponen yang sama, atau hasilnya bisa berbeda. */
  same(id) { return readCard(this.net?.data?.live?.c?.[id])?.same === true; }
  open(a) { this.launchDuel([a, me()], "duel"); }

  // ---- Tanding: duel, 2 lawan 2, dan ramai-ramai ----
  put(p, v) { return this.net?.write(`live/d/${this.duel.id}/${p}`, v).catch(() => {}); }
  begin(id, d, r) {
    const my = me(), seats = seatsOf(d), mine = seats.indexOf(my), humans = seats.filter((u) => u !== BOT), names = Object.fromEntries(humans.map((u) => [u, cleanName(r.players[u]?.name, 14) || "Teman"])), others = humans.filter((u) => u !== my); this.asked = null; const t = now();
    const q = (this.duel = { id, d, mode: d.m, seats, mine, humans, others, names, t: d.t, seed: d.t % 1e9, arena: d.ar, level: d.lv, born: t, foe: others[0], name: names[others[0]] ?? "Teman", looks: Object.fromEntries(others.map((u) => [u, r.players[u]?.look ?? null])), card: packCard(this.c.save()), rounds: {}, seen: Object.fromEntries(others.map((u) => [u, t])), fresh: {}, out: new Set() });
    if (d.p) q.cup = { id: d.p, key: d.k }; this.put(`r/${my}`, q.card); if (q.mode !== "duel") this.closeGather(); this.news(d, r);
  }
  /** Pemain pertama yang masih ada mengatur waktu mulai dan mencatat yang pergi. */
  boss(r = this.net?.data) { const q = this.duel; return q.humans.find((u) => !q.out.has(u) && (u === me() || r?.players?.[u])) === me(); }
  /** Pengisi kursi komputer; sama di semua HP karena berasal dari waktu mulai. */
  filler(q, k, taken = []) { return someone((q.seed * 31 + k * 7177) | 0, taken); }
  makeSides(q, d) {
    const n = q.seats.length, taken = [], bots = q.seats.map((u, k) => { if (u !== BOT) return null; const e = this.filler(q, k, taken); taken.push(e.name); return e; });
    q.real = q.seats.map((u, k) => { const team = q.mode === "tim" ? k % 2 : k; if (u === BOT) return { name: `🤖 ${bots[k].name}`, spec: spec(bots[k].kit), look: packAvatar(randomAvatar(rng(bots[k].face))), team, bot: q.level }; const c = readCard(d.r?.[u]) ?? readCard("|||-"); return { name: u === me() ? "Kamu" : q.names[u], spec: spec(c.kit, c.more), more: c.more, evo: c.evo, ...(u === me() ? {} : { look: q.looks[u] }), team, uid: u }; });
    q.sides = Array.from({ length: n }, (_, i) => q.real[(q.mine + i) % n]);
  }
  news(d, r) {
    const q = this.duel; if (!q || q.over) { if (q?.over) this.again(d, r); return; } q.d = d; const t = now(), my = me(); for (const u of q.others) if (r.players[u]) q.seen[u] = t; for (const u of Object.keys(d.x ?? {})) q.out.add(u); if (q.out.has(my)) return this.finish("putus");
    const here = q.humans.filter((u) => !q.out.has(u)); if (!q.sides && here.every((u) => readCard(d.r?.[u]))) { this.makeSides(q, d); this.c.duel(q); }
    if (d.e) return this.finish(d.e.why === "beda" ? "beda" : d.e.why === "berhenti" ? (d.e.w === my ? "menang-berhenti" : "kalah-berhenti") : "putus"); const n = q.scene?.n; if (!n) return; const L = d.l?.[n] ?? {}, T = String(d.t0?.[n] ?? "").split("|");
    if (!T[0] && here.every((u) => L[u]) && q.set !== n && this.boss(r)) { q.set = n; this.put(`t0/${n}`, `${Math.floor(now() + 1300)}|${[...q.out].join(",")}`); } if (T[0] && !q.rounds[n]) this.launch(n, L, Number(T[0]), (T[1] ?? "").split(",").filter(Boolean));
    for (const [k, R] of Object.entries(q.rounds)) { for (const u of q.others) { const text = d.s?.[u]?.[k]; if (text && text !== R.text[u]) { R.text[u] = text; R.net.receive(text, now(), q.seats.indexOf(u)); q.fresh[u] = now(); if (R.net.split) { this.put("e", { why: "beda" }); return this.finish("beda"); } } } for (const [u, v] of Object.entries(d.x ?? {})) { const [rn, at] = String(v).split(":").map(Number); if (rn === Number(k) && at >= 0) R.net.leave(q.seats.indexOf(u), at); } }
  }
  /** Semua sudah melepas: ronde dimulai pada waktu server yang sama. away = pemain yang sudah pergi, dimainkan komputer. */
  launch(n, L, at, away) {
    const q = this.duel, read = (u) => { const [aim, tap] = String(L[u] ?? "0|0.5").split("|").map(Number), ok = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : 0)); return { aim: ok(aim, -1, 1), q: ok(tap, 0, 1) }; };
    const net = new NetRound({ sides: q.seats.map((u, k) => ({ spec: q.real[k].spec, team: q.real[k].team, ...(u === BOT ? { bot: q.level } : away.includes(u) ? { bot: "sedang" } : read(u)) })), seed: (q.seed + n * 7919) | 0, mine: q.mine, id: n }); q.rounds[n] = { net, text: {}, sent: 0, mail: "" }; for (const u of q.others) q.fresh[u] = now(); q.scene.launch(net, Math.max(0.2, (at - now()) / 1000));
  }
  /** Dipanggil adegan saat pemain melepas gangsingnya. */
  released(n, aim, tap) { this.put(`l/${n}/${me()}`, `${Math.round(aim * 100) / 100}|${Math.round(tap * 100) / 100}`); }
  /** Dua puluh kali per detik: mengirim masukan dan menjaga tanding tidak menggantung. */
  watch() {
    const q = this.duel, t = now(); if (!q || q.over) return; const stage = q.scene?.phase, n = q.scene?.n ?? 1, live = q.others.filter((u) => !q.out.has(u));
    for (const [k, R] of Object.entries(q.rounds)) { const done = live.every((u) => (R.net.ack[q.seats.indexOf(u)] ?? 1e9) >= R.net.base.n - 1); if (k < n && done) { delete q.rounds[k]; continue; } if (!live.length || (!R.net.n && !R.net.over)) continue; const text = R.net.message(t), body = text.slice(text.indexOf(".")), runs = body.split(".")[3], p = performance.now(); if (this.net.pending > 9 || p - R.sent < (runs !== R.runs ? (live.length > 1 ? 70 : NET.GAP) : NET.BEAT) || (body === R.mail && p - R.sent < 600)) continue; R.sent = p; R.mail = body; R.runs = runs; this.put(`s/${me()}/${k}`, text); }
    const quiet = (u) => (stage === "tarung" ? t - (q.fresh[u] ?? t) : 0), slow = q.scene && !["tarung", "usai", "lepas"].includes(stage) && t - Math.max(q.turnAt ?? q.born, q.born) > CROWD.AIM + 8000; q.mute = live.find((u) => quiet(u) > 1800) ?? null;
    if (q.mode === "duel") { const u = q.foe; if (!q.sides && t - q.born > CROWD.READY) return this.finish("batal"); if (t - q.seen[u] > CROWD.GONE || quiet(u) > CROWD.GONE || (q.scene && !["tarung", "usai"].includes(stage) && t - Math.max(q.turnAt ?? q.born, q.born) > CROWD.AIM + CROWD.READY)) { this.put("e", { why: "putus" }); this.finish("putus"); } return; }
    // Ramai-ramai: yang pergi dicatat sekali oleh satu HP, lalu semua HP memakai langkah yang sama.
    if (this.boss()) for (const u of live) if (!q.d.x?.[u] && !(q.mark ??= new Set()).has(u) && (q.d.o?.[u] || t - q.seen[u] > 7000 || quiet(u) > 12000 || (slow && !q.d.l?.[n]?.[u]) || (!q.sides && t - q.born > CROWD.READY && !q.d.r?.[u]))) { q.mark.add(u); const R = q.rounds[n]; this.put(`x/${u}`, `${n}:${R && !R.net.over ? R.net.far[q.seats.indexOf(u)] + 1 : -1}`); }
  }
  quit() { const q = this.duel; if (!q || q.over) return; if (q.mode === "duel") this.put("e", { w: q.foe, why: "berhenti" }); else this.put(`o/${me()}`, true); this.finish("kalah-berhenti"); }
  /** hasil: menang, kalah, menang-berhenti, kalah-berhenti, putus, beda (hitungan kedua HP tidak sama), atau batal. */
  finish(result) { const q = this.duel; if (!q || q.over) return; q.over = result; this.done = q.id; for (let i = 1; i <= 14; i++) setTimeout(() => this.flush(q), i * 150); this.c.over(q, result); }
  /** Masukan terakhir tetap dikirim sampai yang lain juga sampai ke hasil. */
  flush(q) { for (const [n, R] of Object.entries(q.rounds)) if (q.over !== "kalah-berhenti" && q.others.some((u) => !q.out.has(u) && (R.net.ack[q.seats.indexOf(u)] ?? 1e9) < R.net.base.n - 1)) this.net?.write(`live/d/${q.id}/s/${me()}/${n}`, R.net.message(now())).catch(() => {}); }
  rematch() { const q = this.duel; if (!q || q.mode !== "duel" || q.cup) return false; q.want = true; this.put(`w/${me()}`, true); this.again(q.d, this.net?.data); return true; }
  again(d, r) {
    const q = this.duel; if (!q || !d || q.mode !== "duel") return; q.d = d; const theirs = d.w?.[q.foe], here = !!r?.players?.[q.foe]; if (q.want && !q.went && (theirs === false || !here)) { q.went = true; this.c.left(q); return; } if (!(q.want && (d.w?.[me()] ?? true) && theirs === true) || q.went) return; q.went = true; const foe = q.foe, first = q.mine === 0; this.duel = null; if (first) { this.net.write(`live/d/${q.id}`, null).catch(() => {}); this.launchDuel([me(), foe], "duel"); }
  }
  /** Kembali ke kampung sesudah tanding. */
  clear() { const q = this.duel; if (!q) return; if (q.mode === "duel") this.net?.write(`live/d/${q.id}/w/${me()}`, false).catch(() => {}); if (q.humans.find((u) => !q.out.has(u)) === me()) { const net = this.net; setTimeout(() => net?.write(`live/d/${q.id}`, null).catch(() => {}), 8000); } this.duel = null; }
  launchDuel(seats, m, o = {}) { return this.net.write(`live/d/${b36(now())}${me().slice(-4)}`, { h: me(), m, z: seats.join("|"), t: Math.floor(now()), ar: o.ar ?? pickArena(), lv: o.lv ?? "sedang", ...(o.p ? { p: o.p, k: o.k } : {}) }).catch(() => toast("Belum tersambung. Coba lagi ya.")); }

  // ---- Kumpul dulu sebelum 2 lawan 2 atau ramai-ramai ----
  /** Kumpulan yang sedang dibuka: [{ id, name, m, n, lv, ar, who: [pemain] }]. Pembuka selalu pertama. */
  get gathers() { const r = this.net?.data; if (!r) return []; return Object.entries(r.live?.g ?? {}).filter(([id, g]) => r.players[id] && Object.hasOwn(GROUP, g?.m ?? "") && now() - g.t < 900000).map(([id, g]) => { const n = g.m === "tim" ? 4 : g.m === "piala" ? 8 : Math.max(3, Math.min(8, Number(g.n) || 4)); return { id, name: cleanName(r.players[id].name, 14) || "Teman", m: g.m, n, lv: g.lv, ar: g.ar, who: [id, ...Object.entries(g.p ?? {}).filter(([u]) => u !== id && r.players[u]).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([u]) => u)].slice(0, n) }; }); }
  get gather() { return this.gathers.find((g) => g.who.includes(me())) ?? null; }
  nameOf(u) { const n = this.net?.data?.players?.[u]?.name; if (n) (this.met ??= {})[u] = n; return u === me() ? "Kamu" : cleanName(n ?? this.met?.[u], 14) || "Teman"; }
  openGather({ m, n, lv, ar }) { if (!this.on) return; this.leaveGather(); this.net.write(`live/g/${me()}`, { m, n, lv, ar, t: Math.floor(now()) }).catch(() => toast("Belum tersambung. Coba lagi ya.")); }
  joinGather(id) { if (!this.same(id)) return this.c.renew(); const g = this.gathers.find((q) => q.id === id); if (!g || g.who.length >= g.n) return toast("Sudah penuh atau sudah mulai."); this.leaveGather(); this.net.write(`live/g/${id}/p/${me()}`, Math.floor(now())).catch(() => {}); }
  leaveGather() { for (const g of this.gathers) if (g.id === me()) this.closeGather(); else if (g.who.includes(me())) this.net.write(`live/g/${g.id}/p/${me()}`, null).catch(() => {}); }
  closeGather() { if (this.net?.data?.live?.g?.[me()]) this.net.write(`live/g/${me()}`, null).catch(() => {}); }
  /** Pembuka memulai. 2 lawan 2: dua orang pertama satu tim; kursi kosong diisi komputer. */
  startGather() { const g = this.gather; if (!g || g.id !== me()) return; if (g.m === "piala") { this.closeGather(); return this.c.league().open(g.who.filter((u) => u === me() || this.same(u))); } const seats = new Array(g.n).fill(BOT), order = g.m === "tim" ? [0, 2, 1, 3] : seats.map((_, i) => i); g.who.filter((u) => u === me() || this.same(u)).forEach((u, i) => { seats[order[i]] = u; }); this.closeGather(); this.launchDuel(seats, g.m, { ar: g.ar === "acak" ? undefined : g.ar, lv: g.lv }); }
}
export { DOING };
