// Kampung bersama dan duel online. Memakai room Family Game Hub lewat sambungan yang sama dengan Tameria, jadi tidak perlu aturan database baru.
// Duel: live/d/<id> = { a, b, t, r: { pemain: kartu }, l: { ronde: { pemain: "arah|mutu" } }, t0: { ronde: waktu }, s: { pemain: { ronde: masukan } }, m: { pemain: mau tanding lagi }, e }
import { toast } from "../../../js/ui/dom.js";
import { cleanName } from "../../../js/backend/sanitize.js";
import { packAvatar, savedAvatar } from "../../../js/core/avatar.js";
import { Full, World, me, now } from "../../../monster/js/net/world.js";
import { packPos } from "../../../monster/js/systems/social.js";
import { CROWD, DOING, EMOTES } from "../data/village.js";
import { Peers } from "../entities/peers.js";
import { NET, NetRound } from "../systems/netplay.js";
import { spec } from "../systems/battle.js";
import { packCard, readCard } from "../systems/save.js";

const fk = (k) => { try { return localStorage.getItem(`fk.${k}`); } catch { return null; } }, b36 = (n) => Math.floor(n).toString(36);
const OLD = "Versi game di kedua HP berbeda. Muat ulang halaman ini di kedua HP.";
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
  drop() { this.gone = {}; this.rows = {}; const n = this.net; this.net = null; this.known = null; this.asked = null; clearTimeout(this.retry); this.unpeer(); if (this.duel) this.finish("putus"); n?.leave(); this.c.paint(); }
  unpeer() { const s = this.c.scene(); s?.peers?.destroy(); if (s) s.peers = null; }
  closed() { this.net = null; this.unpeer(); if (this.duel) this.finish("putus"); this.c.paint(); clearTimeout(this.retry); this.retry = setTimeout(() => this.join(), 1500); }
  /** Menampilkan pemain lain di adegan kampung yang baru dibuka. */
  attach() { const s = this.c.scene(); if (!s?.setShop || !this.net) return; s.peers?.destroy(); s.peers = new Peers(s, { me: me(), now }); if (this.net.data) s.peers.sync(this.view ?? this.net.data); }
  /** Isi Papan Hadir. */
  people() { const r = this.net?.data && (this.view ?? this.net.data); if (!r) return []; return Object.entries(r.players).map(([id, p]) => { const f = Number(String(r.live?.m?.[id] ?? "").split("|")[6]) || 0; return { id, me: id === me(), name: cleanName(p.name, 14) || "Teman", card: readCard(r.live?.c?.[id]), f: id === me() ? this.c.doing() : f, at: p.joinedAt }; }).sort((a, b) => b.me - a.me || a.at - b.at); }
  heard(raw) {
    if (!this.net) return; let r = this.steady(raw); const my = me(), name = (id) => cleanName(r.players[id]?.name ?? this.known?.[id], 14) || "Teman", ids = Object.keys(r.players); this.c.scene()?.peers?.sync(r);
    if (this.known && !this.duel) { for (const id of ids) if (id !== my && !this.known[id]) { toast(`${name(id)} datang!`); this.c.play("coin"); } for (const id of Object.keys(this.known)) if (!r.players[id] && id !== my) toast(`${name(id)} pulang.`); } this.known = Object.fromEntries(ids.map((id) => [id, r.players[id].name]));
    this.view = r; r = raw; this.mail(r.live?.q?.[my] ?? {}, r); for (const [id, d] of Object.entries(r.live?.d ?? {})) if (this.duel?.id === id) this.news(d, r); else if ((!this.duel || (this.duel.over && this.duel.want)) && [d.a, d.b].includes(my) && !d.e && now() - d.t < 12000 && this.done !== id) this.begin(id, d, r); this.c.paint();
  }
  tick() {
    const n = this.net; if (!n || n.dead || !n.code) return; if (n.data && Object.values(this.gone).some((t) => performance.now() - t >= CROWD.HOLD)) this.heard(n.data); const s = this.c.scene(), b = s?.setShop ? s.b : null; if (b) this.last = { x: b.x, y: b.y, z: b.z, a: b.a, v: b.v }; n.move(packPos(b ? this.last : { ...this.last, v: 0 }, this.c.doing(), now()), !b || Math.abs(b.v) < 0.05); n.dress(packCard(this.c.save())); if (this.duel) this.watch();
  }
  hello(i) { const t = performance.now(); if (!this.net || t - (this.said ?? -9e9) < 1200) return false; this.said = t; this.net.write(`live/e/${me()}`, `${b36(now())}|${i}`).catch(() => {}); this.c.play("gem"); return EMOTES[i]; }

  // ---- Ajakan ----
  challenge(id) {
    const r = this.net?.data, name = cleanName(r?.players[id]?.name, 14) || "Teman"; if (!r?.players[id] || this.asked || this.duel) return; if (!this.same(id)) return toast(OLD); const a = (this.asked = { to: id, name, t: now() }); this.net.write(`live/q/${id}/${me()}`, { t: Math.floor(now()) }).catch(() => {}); toast(`Mengajak ${name} bertanding. Tunggu jawabannya…`); this.c.paint();
    setTimeout(() => { if (this.asked !== a) return; this.asked = null; this.net?.write(`live/q/${id}/${me()}`, null).catch(() => {}); toast(`${name} belum menjawab.`); this.c.paint(); }, CROWD.WAIT);
  }
  async mail(box, r) {
    for (const [from, v] of Object.entries(box)) {
      const key = `${from}-${v?.t}`; if (this.read?.has(key)) continue; (this.read ??= new Set()).add(key); this.net.write(`live/q/${me()}/${from}`, null).catch(() => {}); const name = cleanName(r.players[from]?.name, 14) || "Teman";
      if (v?.no) { if (this.asked?.to === from) { this.asked = null; toast(v.no === "sibuk" ? `${name} sedang sibuk. Coba sebentar lagi.` : `${name} belum mau bertanding.`); this.c.paint(); } continue; } if (!r.players[from] || now() - v.t > CROWD.WAIT) continue;
      const no = (why) => this.net?.write(`live/q/${from}/${me()}`, { no: why, t: Math.floor(now()) }).catch(() => {}), mutual = this.asked?.to === from; if (mutual && from < me()) continue; if (this.duel || this.asking || (this.asked && !mutual) || (!mutual && this.c.busy())) { no("sibuk"); continue; }
      if (!this.same(from)) { no("tolak"); toast(OLD); continue; } const net = this.net; this.c.play("gem"); this.asking = true; const yes = mutual || (await this.c.ask(`${name} mengajak tanding!`, "Kekuatan disamakan. Dua ronde memenangkan pertandingan.", "Mau!", "Nanti dulu", CROWD.WAIT)); this.asking = false; if (this.net !== net || !net) return;
      if (!yes) no("tolak"); else if (!net.data?.players[from] || now() - v.t > CROWD.WAIT + 3000) toast(`${name} sudah tidak menunggu.`); else this.open(from);
    }
  }
  /** Kedua HP harus memakai angka komponen yang sama, atau hasilnya bisa berbeda. */
  same(id) { return readCard(this.net?.data?.live?.c?.[id])?.same === true; }
  open(a) { this.net.write(`live/d/${b36(now())}${a.slice(-4)}`, { a, b: me(), t: Math.floor(now()) }).catch(() => toast("Belum tersambung. Coba lagi ya.")); }

  // ---- Duel ----
  put(p, v) { return this.net?.write(`live/d/${this.duel.id}/${p}`, v).catch(() => {}); }
  async begin(id, d, r) {
    const first = d.a === me(), foe = first ? d.b : d.a; this.asked = null; const q = (this.duel = { id, foe, first, d, born: now(), t: d.t, name: cleanName(r.players[foe]?.name, 14) || "Teman", look: r.players[foe]?.look ?? null, card: packCard(this.c.save()), rounds: {}, tail: [], sent: 0, seen: now() });
    this.put(`r/${me()}`, q.card); this.news(d, r); }
  news(d, r) {
    const q = this.duel; if (!q || q.over) { if (q?.over) this.again(d, r); return; } q.d = d; if (r.players[q.foe]) q.seen = now(); const theirs = readCard(d.r?.[q.foe]);
    if (theirs && !q.sides) { const mine = readCard(q.card); q.sides = [{ name: "Kamu", spec: spec(mine.kit), evo: mine.evo }, { name: q.name, spec: spec(theirs.kit), evo: theirs.evo, look: q.look }]; this.c.duel(q); }
    if (d.e) return this.finish(d.e.why === "berhenti" ? (d.e.w === me() ? "menang-berhenti" : "kalah-berhenti") : "putus"); const n = q.scene?.n; if (!n) return; const L = d.l?.[n];
    if (L?.[me()] && L?.[q.foe] && !d.t0?.[n] && q.first && q.set !== n) { q.set = n; this.put(`t0/${n}`, Math.floor(now() + 1300)); } if (L?.[me()] && L?.[q.foe] && d.t0?.[n] && !q.rounds[n]) this.launch(n, L, d.t0[n]);
    for (const k of Object.keys(q.rounds)) { const text = d.s?.[q.foe]?.[k]; if (text && text !== q.rounds[k].text) { q.rounds[k].text = text; q.rounds[k].net.receive(text, now()); q.fresh = now(); } }
  }
  /** Kedua gangsing sudah dilepas: ronde dimulai pada waktu server yang sama. */
  launch(n, L, at) {
    const q = this.duel, read = (id) => { const [aim, tap] = String(L[id]).split("|").map(Number), ok = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : 0)); return { aim: ok(aim, -1, 1), q: ok(tap, 0, 1) }; }, mine = { spec: q.sides[0].spec, ...read(me()) }, theirs = { spec: q.sides[1].spec, ...read(q.foe) };
    const net = new NetRound({ sides: q.first ? [mine, theirs] : [theirs, mine], seed: ((q.t % 1e9) + n * 7919) | 0, mine: q.first ? 0 : 1, id: n }); q.rounds[n] = { net, text: null, sent: 0, mail: "" }; q.fresh = now(); q.scene.launch(net, Math.max(0.2, (at - now()) / 1000));
  }
  /** Dipanggil adegan saat pemain melepas gangsingnya. */
  released(n, aim, tap) { this.put(`l/${n}/${me()}`, `${Math.round(aim * 100) / 100}|${Math.round(tap * 100) / 100}`); }
  /** Dua puluh kali per detik: mengirim masukan dan menjaga duel tidak menggantung. */
  watch() {
    const q = this.duel, t = now(); if (!q || q.over) return;
    for (const [n, R] of Object.entries(q.rounds)) { if (n < q.scene.n && R.net.ack >= R.net.base.n - 1) { delete q.rounds[n]; continue; } if (!R.net.n && !R.net.over) continue; const text = R.net.message(t), body = text.slice(text.indexOf(".")), news = body.split(".")[3] !== R.runs, p = performance.now(); if (this.net.pending > 5 || p - R.sent < (news ? NET.GAP : NET.BEAT) || (body === R.mail && p - R.sent < 600)) continue; R.sent = p; R.mail = body; R.runs = body.split(".")[3]; this.put(`s/${me()}/${n}`, text); }
    const lost = t - q.seen > CROWD.GONE || (q.scene?.phase === "tarung" && t - (q.fresh ?? t) > CROWD.GONE); q.mute = q.scene?.phase === "tarung" && t - (q.fresh ?? t) > 1800; if (!q.sides && t - q.born > CROWD.READY) return this.finish("batal"); if (lost || (q.scene && q.scene.phase !== "tarung" && q.scene.phase !== "usai" && t - Math.max(q.turnAt ?? q.born, q.born) > CROWD.AIM + CROWD.READY)) { this.put("e", { why: "putus" }); this.finish("putus"); }
  }
  quit() { const q = this.duel; if (!q || q.over) return; this.put("e", { w: q.foe, why: "berhenti" }); this.finish("kalah-berhenti"); }
  /** hasil: menang, kalah, menang-berhenti, kalah-berhenti, putus, atau batal. */
  finish(result) { const q = this.duel; if (!q || q.over) return; q.over = result; this.done = q.id; for (let i = 1; i <= 14; i++) setTimeout(() => this.flush(q), i * 150); this.c.over(q, result); }
  /** Masukan terakhir tetap dikirim sampai lawan juga sampai ke hasil. */
  flush(q) { for (const [n, R] of Object.entries(q.rounds)) if (R.net.ack < R.net.base.n - 1) this.net?.write(`live/d/${q.id}/s/${me()}/${n}`, R.net.message(now())).catch(() => {}); }
  rematch() { const q = this.duel; if (!q) return false; q.want = true; this.put(`m/${me()}`, true); this.again(q.d, this.net?.data); return true; }
  again(d, r) {
    const q = this.duel; if (!q || !d) return; q.d = d; const theirs = d.m?.[q.foe], here = !!r?.players?.[q.foe]; if (q.want && !q.went && (theirs === false || !here)) { q.went = true; this.c.left(q); return; } if (!(q.want && (d.m?.[me()] ?? true) && theirs === true) || q.went) return; q.went = true; const foe = q.foe, first = q.first; this.duel = null; if (first) { this.net.write(`live/d/${q.id}`, null).catch(() => {}); this.open2(foe); }
  }
  open2(b) { this.net.write(`live/d/${b36(now())}${b.slice(-4)}`, { a: me(), b, t: Math.floor(now()) }).catch(() => {}); }
  /** Kembali ke kampung sesudah duel. */
  clear() { const q = this.duel; if (!q) return; this.net?.write(`live/d/${q.id}/m/${me()}`, false).catch(() => {}); if (q.first) { const net = this.net; setTimeout(() => net?.write(`live/d/${q.id}`, null).catch(() => {}), 8000); } this.duel = null; }
}
export { DOING };
