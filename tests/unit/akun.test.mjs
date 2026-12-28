import test from "node:test";
import assert from "node:assert/strict";
import targaryen from "targaryen";
import { loadRules } from "../rules-loader.mjs";
const T = 1_800_000_000_000, K = "ABCDEFGHJKMN", K2 = "NMKJHGFEDCBA", acc = (o = {}) => ({ pid: "pidbima123456", name: "Bi Ma", n: "bima", char: "fox", look: "01234567".replace(/\d/g, "1"), no: 1, since: T - 5, pose: "jagoan", ...o });
const base = () => ({ counter: { players: 3 }, accounts: { [K]: acc() }, names: { bima: "pidbima123456" }, owners: { pidbima123456: { hpA: K } }, profiles: { pidbima123456: { name: "Bi Ma", char: "fox", points: 50, games: 1, at: T - 60000 } } });
const DB = (d = base()) => targaryen.database(loadRules(), d, T), as = (uid, email) => ({ uid, token: email ? { email, email_verified: true } : {} });
const up = (d, who, v) => DB(d).as(who).with({ now: T }).update("/", v, T).allowed, rd = (d, who, p) => DB(d).as(who).read(p, { now: T }).allowed, wr = (d, who, p, v) => DB(d).as(who).with({ now: T }).write(p, v, undefined, T).allowed;
const make = (uid, key, a) => ({ [`accounts/${key}`]: a, [`names/${a.n}`]: a.pid, [`owners/${a.pid}/${uid}`]: key });
test("akun: membuat profil memesan nama unik; nama yang sudah dipakai ditolak walau beda huruf dan spasi", () => {
  const siti = acc({ pid: "hpB_uid_123456", name: "Siti", n: "siti", no: 3 });
  assert.equal(up(undefined, as("hpB_uid_123456"), make("hpB_uid_123456", K2, siti)), true);
  assert.equal(up(undefined, as("hpB_uid_123456"), make("hpB_uid_123456", K2, { ...siti, name: "BIMA", n: "bima" })), false, "nama dipakai orang lain");
  assert.equal(up(undefined, as("hpB_uid_123456"), make("hpB_uid_123456", K2, { ...siti, name: "BIMA", n: "siti" })), false, "nama dan bentuk ringkas harus cocok");
  assert.equal(up(undefined, as("hpB_uid_123456"), { [`accounts/${K2}`]: siti }), false, "tanpa memesan nama");
  assert.equal(up(undefined, as("hpB_uid_123456"), { "names/kosong": "hpB_uid_123456" }), false, "memesan nama tanpa akun");
  assert.equal(up(undefined, as("hpB_uid_123456"), make("hpB_uid_123456", K2, { ...siti, no: 99 })), false, "nomor melebihi penghitung");
  assert.equal(up(undefined, as("hpB_uid_123456"), make("hpB_uid_123456", "PENDEK", siti)), false);
  assert.equal(up(undefined, as("hpB_uid_123456"), make("hpB_uid_123456", K2, acc({ name: "Lain", n: "lain" }))), false, "mengaku sebagai pid orang lain");
});
test("akun: kunci membuka akun di perangkat lain; tanpa kunci tidak ada yang bisa dibaca atau diubah", () => {
  const C = as("hpC"); assert.equal(rd(undefined, C, `/accounts/${K}`), true, "yang tahu kuncinya boleh"); assert.equal(rd(undefined, C, "/accounts"), false); assert.equal(rd(undefined, C, "/names"), false); assert.equal(rd(undefined, C, "/owners/pidbima123456"), false); assert.equal(rd(undefined, C, "/names/bima"), true);
  assert.equal(wr(undefined, C, "/owners/pidbima123456/hpC", K), true, "masuk dengan kunci"); assert.equal(wr(undefined, C, "/owners/pidbima123456/hpC", K2), false, "kunci salah"); assert.equal(wr(undefined, C, "/owners/pidbima123456/hpA", null), false, "mengeluarkan perangkat lain");
  assert.equal(wr(undefined, C, `/accounts/${K}/pose`, "lari"), false); assert.equal(wr(undefined, as("hpA"), `/accounts/${K}/pose`, "lari"), true); assert.equal(wr(undefined, as("hpA"), `/accounts/${K}/pid`, "orang_lain_123"), false);
  assert.equal(up(undefined, as("hpA"), { [`accounts/${K}/name`]: "Raka", [`accounts/${K}/n`]: "raka", "names/raka": "pidbima123456", "names/bima": null }), true, "ganti nama"); assert.equal(up(undefined, C, { "names/bima": null }), false);
});
test("akun: mengganti kunci mematikan kunci lama dan semua perangkat lain", () => {
  const d = base(); d.owners.pidbima123456.maling = K; const rotate = { [`accounts/${K}`]: null, [`accounts/${K2}`]: acc(), "owners/pidbima123456/hpA": K2 };
  assert.equal(up(d, as("hpA"), rotate), true); assert.equal(up(d, as("asing"), rotate), false);
  const after = base(); after.accounts = { [K2]: acc() }; after.owners.pidbima123456 = { hpA: K2, maling: K }; const p = { name: "Bi Ma", char: "fox", points: 60, games: 2, at: { ".sv": "timestamp" } };
  assert.equal(wr(after, as("hpA"), "/profiles/pidbima123456", p), true); assert.equal(wr(after, as("maling"), "/profiles/pidbima123456", p), false); assert.equal(wr(after, as("maling"), `/accounts/${K2}/pose`, "lari"), false); assert.equal(wr(after, as("maling"), "/saves/pidbima123456/kebun", "x"), false); assert.equal(wr(after, as("hpA"), "/saves/pidbima123456/kebun", "x"), true); assert.equal(rd(after, as("maling"), "/saves/pidbima123456"), false);
});
test("akun: hanya email admin yang terverifikasi bisa melihat dan mengurus semua pemain", () => {
  const A = as("admin", "EMAIL_ADMIN"); for (const p of ["/accounts", "/names", "/owners"]) assert.equal(rd(undefined, A, p), true, p); assert.equal(rd(undefined, as("x", "lain@gmail.com"), "/accounts"), false); assert.equal(rd(undefined, { uid: "x", token: { email: "EMAIL_ADMIN", email_verified: false } }, "/accounts"), false);
  assert.equal(up(undefined, A, { [`accounts/${K}`]: null, "names/bima": null, "owners/pidbima123456": null, "profiles/pidbima123456": null, "saves/pidbima123456": null }), true, "hapus pemain"); assert.equal(up(undefined, A, { [`accounts/${K}`]: null, [`accounts/${K2}`]: acc(), "owners/pidbima123456": null }), true, "ganti kunci"); assert.equal(up(undefined, A, { [`accounts/${K}/name`]: "Raka", [`accounts/${K}/n`]: "raka", "names/raka": "pidbima123456", "names/bima": null }), true);
});
test("akun: nomor petualang naik satu per satu; lencana di room hanya untuk pemilik akun", () => {
  assert.equal(wr(undefined, as("x"), "/counter/players", 4), true); for (const v of [3, 5, 0, null, "4"]) assert.equal(wr(undefined, as("x"), "/counter/players", v), false, String(v));
  const d = { ...base(), rooms: { ABCDE: { meta: { hostId: "hpA", status: "waiting", expiresAt: T + 9e5 }, players: { hpA: { name: "Bi Ma", char: "fox", joinedAt: 1 }, tamu: { name: "Bima", char: "fox", joinedAt: 2 } } } } };
  assert.equal(wr(d, as("hpA"), "/rooms/ABCDE/players/hpA/pid", "pidbima123456"), true); assert.equal(wr(d, as("tamu"), "/rooms/ABCDE/players/tamu/pid", "pidbima123456"), false);
});
test("daftar room: hanya pengatur yang menulis barisnya, dengan nama aslinya; room tertutup tidak bisa didaftarkan", () => {
  const room = (m = {}) => ({ rooms: { ABCDE: { meta: { hostId: "hpA", status: "waiting", expiresAt: T + 9e5, ...m }, players: { hpA: { name: "Bima", char: "fox", joinedAt: 1 }, hpB: { name: "Siti", char: "frog", joinedAt: 2 } } } } }), row = (o = {}) => ({ host: "hpA", name: "Bima", char: "fox", play: "balap1", n: 2, main: false, at: { ".sv": "timestamp" }, ...o }), P = "/open/ABCDE";
  assert.equal(wr(room(), as("hpA"), P, row()), true); assert.equal(wr(room(), as("hpB"), P, row({ host: "hpB", name: "Siti", char: "frog" })), false, "bukan pengatur"); assert.equal(wr(room({ tutup: true }), as("hpA"), P, row()), false, "room tertutup");
  for (const bad of [{ name: "Orang Lain" }, { host: "hpB" }, { play: "<b>" }, { n: 0 }, { saved: true }, { at: 5 }, { iklan: "x" }]) assert.equal(wr(room(), as("hpA"), P, row(bad)), false, JSON.stringify(bad));
  const d = { ...room(), open: { ABCDE: { ...row(), at: T - 5 } } }; assert.equal(wr(d, as("hpA"), P, null), true); assert.equal(wr(d, as("hpB"), P, null), false); assert.equal(wr({ open: d.open }, as("hpB"), P, null), true, "sisa room yang sudah tidak ada");
  assert.equal(wr(room(), as("hpA"), "/rooms/ABCDE/meta/tutup", true), true); assert.equal(wr(room(), as("hpB"), "/rooms/ABCDE/meta/tutup", true), false);
});
