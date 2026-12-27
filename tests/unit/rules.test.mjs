import test from "node:test";
import assert from "node:assert/strict";
import targaryen from "targaryen";
import { loadRules } from "../rules-loader.mjs";

const T = 1_800_000_000_000;
const TS = { ".sv": "timestamp" };
const room = (status = "racing") => ({
  meta: { hostId: "host", status, expiresAt: T + 1e6, round: 1 },
  players: { host: { name: "A", char: "fox", joinedAt: 1 }, budi: { name: "B", char: "frog", joinedAt: 2 } },
  presence: { host: { online: true, at: T } },
  race: { startAt: T - 5000, endAt: T + 60000, seed: 1 },
  state: { host: { x: 500, y: 500, a: 0, v: 0, f: 0, t: T - 100 }, budi: { x: 600, y: 600, a: 0, v: 0, f: 0, t: T - 100 } },
  live: { scores: { host: { score: 0 }, budi: { score: 0 } } },
});
const db = (status, over = {}) => targaryen.database(loadRules(), { rooms: { ABCDE: { ...room(status), ...over } } }, T);
const R = "/rooms/ABCDE";
const can = (d, uid, path, val) => d.as(uid ? { uid } : null).with({ now: T }).write(R + path, val, undefined, T).allowed;
const reads = (d, uid, path) => d.as(uid ? { uid } : null).read(path, { now: T }).allowed;
const pos = (x, y, extra = {}) => ({ x, y, a: 0, v: 100, f: 0, t: TS, ...extra });

const P = { name: "Cici", char: "fox", joinedAt: TS };
test("baca: room lewat kodenya, tetapi daftar room, profil, dan bank orang lain tertutup", () => {
  assert.equal(reads(db(), "budi", R), true); assert.equal(reads(db(), "tamu", R), true); assert.equal(reads(db(), null, R), false);
  for (const path of ["/", "/rooms", "/profiles", "/profiles/host", "/banks", "/banks/host", "/secret", "/lain"]) assert.equal(reads(db(), "budi", path), false, path);
  assert.equal(reads(db(), "budi", "/secret/ABCDE"), true); assert.equal(reads(db(), "asing", "/secret/ABCDE"), false);
  assert.equal(reads(db(), "budi", "/banks/budi"), true); assert.equal(reads(db(), "budi", "/profiles/budi"), true);
});
test("orang luar tidak bisa menulis apa pun ke room, kecuali mendaftar sebagai pemain", () => {
  for (const [path, v] of [["/live/scores/budi/score", 9], ["/meta/hostId", "asing"], ["/meta/status", "finished"], ["/race/endAt", 1], ["/results", [1]], ["/face/step", 1], ["/session/x", 1], ["/options/size", 9], ["/players/budi/name", "X"], ["/presence/asing", { online: true, at: TS }], ["", null], ["/liar", 1]])
    assert.equal(can(db(), "asing", path, v), false, path);
  assert.equal(can(db("waiting"), "asing", "/players/asing", P), true); assert.equal(can(db("racing"), "asing", "/players/asing", P), false, "saat bermain");
  assert.equal(can(db("waiting", { kicked: { asing: true } }), "asing", "/players/asing", P), false, "sudah dikeluarkan");
  assert.equal(can(db("waiting"), "asing", "/players/asing", { ...P, name: "x".repeat(15) }), false); assert.equal(can(db("waiting"), "asing", "/players/asing", { ...P, admin: true }), false);
});
test("pemain biasa: skor bersama boleh, tetapi host, pengaturan, dan balapan hanya milik host", () => {
  assert.equal(can(db(), "budi", "/live/scores/budi/score", 10), true); assert.equal(can(db(), "budi", "/meta/status", "finished"), true); assert.equal(can(db(), "budi", "/state", null), true);
  for (const [path, v] of [["/meta/hostId", "budi"], ["/meta/status", "waiting"], ["/meta/status", "racing"], ["/meta/game", "maze"], ["/race/endAt", T + 9e9], ["/options/size", 9], ["/mission/target", 1], ["/kicked/host", true], ["/players/host/name", "X"], ["/players/host", null], ["/liar", 1]])
    assert.equal(can(db(), "budi", path, v), false, path);
  for (const [path, v] of [["/race/seed", 5], ["/options/size", 9], ["/mission/target", 1], ["/kicked/budi", true], ["/players/budi", null], ["/presence/budi", null], ["/meta/status", "racing"]]) assert.equal(can(db("waiting"), "host", path, v), true, path);
});
test("host berganti hanya bila host lama terputus atau pergi", () => {
  assert.equal(can(db(undefined, { presence: { host: { online: false, at: T } } }), "budi", "/meta/hostId", "budi"), true);
  assert.equal(can(db(undefined, { presence: { host: { online: false, at: T } } }), "budi", "/meta/hostId", "hantu"), false);
  assert.equal(can(db(undefined, { players: { budi: { name: "B", char: "frog", joinedAt: 2 } } }), "budi", "/meta/hostId", "budi"), true);
  assert.equal(can(db(), "host", "/meta/hostId", "budi"), true);
  const pulang = db(undefined, { meta: { hostId: "budi", status: "waiting", expiresAt: T + 1e6 }, presence: { host: { online: true, at: T }, budi: { online: true, at: T } } });
  assert.equal(can(pulang, "host", "/meta/hostId", "host"), true, "pemain pertama kembali memegang kendali");
});
test("membuat dan menghapus room", () => {
  const empty = targaryen.database(loadRules(), {}, T), fresh = { meta: { hostId: "a", status: "waiting", createdAt: T, expiresAt: T + 7200000, round: 0, game: "kart" }, players: { a: P }, presence: { a: { online: true, at: TS } }, options: { x: 1 } };
  assert.equal(can(empty, "a", "", fresh), true); assert.equal(can(empty, "b", "", fresh), false, "host palsu"); assert.equal(can(db(), "a", "", fresh), false, "menimpa room");
  assert.equal(can(empty, "a", "", { ...fresh, meta: { ...fresh.meta, expiresAt: T + 9e9 } }), false, "umur berlebihan");
  assert.equal(can(db(), "asing", "", null), false); assert.equal(can(db(undefined, { meta: { hostId: "host", status: "waiting", expiresAt: T - 1 } }), "asing", "", null), true, "kedaluwarsa"); assert.equal(can(db(undefined, { players: null }), "budi", "", null), true, "kosong");
});
test("profil: hanya milik sendiri, naik wajar per permainan", () => {
  const prof = (points, games, at = T - 60000) => ({ name: "B", char: "fox", points, games, wins: 0, at }), d = targaryen.database(loadRules(), { profiles: { budi: prof(200, 3) } }, T);
  const w = (uid, id, v) => d.as({ uid }).with({ now: T }).write(`/profiles/${id}`, v, undefined, T).allowed;
  assert.equal(w("budi", "budi", { ...prof(300, 4), at: TS }), true); assert.equal(w("budi", "budi", { ...prof(9999, 4), at: TS }), false); assert.equal(w("budi", "budi", { ...prof(300, 9), at: TS }), false);
  assert.equal(w("asing", "budi", { ...prof(300, 4), at: TS }), false); assert.equal(w("baru", "baru", { ...prof(100, 1), at: TS }), true); assert.equal(w("baru", "baru", { ...prof(500, 1), at: TS }), false);
});
test("posisi: hanya milik sendiri, saat balapan, tanpa teleport", () => {
  assert.equal(can(db(), "budi", "/state/budi", pos(630, 610)), true);
  assert.equal(can(db(), "budi", "/state/host", pos(510, 500)), false);
  assert.equal(can(db(), "budi", "/state/budi", pos(1500, 600)), false, "teleport");
  assert.equal(can(db(), "budi", "/state/budi", pos(630, 610, { t: T - 9999 })), false, "waktu palsu");
  assert.equal(can(db(), "budi", "/state/budi", pos(630, 610, { hack: 1 })), false, "kolom liar");
  assert.equal(can(db(), "budi", "/state/budi", pos(-20, 610)), false);
  assert.equal(can(db("waiting"), "budi", "/state/budi", pos(630, 610)), false);
  assert.equal(can(db(undefined, { race: { startAt: T + 3000, endAt: T + 9e4 } }), "budi", "/state/budi", pos(630, 610)), false, "sebelum start");
  assert.equal(can(db(undefined, { race: { startAt: T - 9e5, endAt: T - 5000 } }), "budi", "/state/budi", pos(630, 610)), false, "setelah finish");
});
test("presence dan karakter: hanya milik sendiri dan bernilai sah", () => {
  assert.equal(can(db(), "budi", "/presence/budi", { online: true, at: TS }), true);
  assert.equal(can(db(), "budi", "/presence/host", { online: false, at: TS }), false);
  assert.equal(can(db(), "asing", "/presence/asing", { online: true, at: TS }), false);
  assert.equal(can(db("waiting"), "budi", "/players/budi/char", "panda"), true);
  assert.equal(can(db("waiting"), "budi", "/players/budi/char", "tank"), false);
  assert.equal(can(db("waiting"), "budi", "/players/host/char", "panda"), false);
});

test("maze: posisi hanya milik sendiri dan tanpa teleport", () => {
  const d = db(undefined, { mpos: { budi: { x: 5, z: 5, a: 0, f: 0, t: T - 100 } } }), p = (x, z) => ({ x, z, a: 0, f: 0, t: TS });
  assert.equal(can(d, "budi", "/mpos/budi", p(5.5, 5)), true); assert.equal(can(d, "budi", "/mpos/budi", p(20, 5)), false); assert.equal(can(d, "asing", "/mpos/budi", p(5.5, 5)), false);
  assert.equal(can(db("waiting"), "budi", "/players/budi/ready", true), true); assert.equal(can(db("waiting"), "budi", "/players/host/ready", true), false); assert.equal(can(db("waiting"), "asing", "/players/asing/ready", true), false);
});

test("naga: peran milik sendiri; rekor hanya bisa dipercepat", () => {
  assert.equal(can(db("waiting"), "budi", "/players/budi/role", "kecil"), true); assert.equal(can(db("waiting"), "budi", "/players/budi/role", "raja"), false); assert.equal(can(db("waiting"), "asing", "/players/budi/role", "kecil"), false);
  assert.equal(can(db(), "budi", "/runs/r1", { ms: 1 }), true); assert.equal(can(db(), "asing", "/runs/r1", { ms: 1 }), false);
  const d = targaryen.database(loadRules(), { records: { naga: { "sedang-4": { ms: 90000, names: "A", at: 1 } } } }, T), w = (k, v) => d.as({ uid: "a" }).with({ now: T }).write(`/records/naga/${k}`, v, undefined, T).allowed, r = (ms) => ({ ms, names: "A, B", at: TS });
  assert.equal(w("sedang-4", r(80000)), true); assert.equal(w("sedang-4", r(95000)), false); assert.equal(w("sedang-4", null), false); assert.equal(w("sedang-5", r(99000)), true); assert.equal(w("sedang-5", r(10)), false); assert.equal(w("xx", r(99000)), false);
});

test("game 3D: gaya karakter milik sendiri; posisi 3D hanya milik sendiri dan tidak bisa melompat jauh; rekor", () => {
  assert.equal(can(db("waiting"), "budi", "/players/budi/look", "01234567"), true); assert.equal(can(db("waiting"), "budi", "/players/budi/look", "abc"), false); assert.equal(can(db("waiting"), "budi", "/players/budi/ride", "2"), true); assert.equal(can(db("waiting"), "budi", "/players/budi/ride", "abc"), false); assert.equal(can(db("waiting"), "asing", "/players/budi/look", "01234567"), false);
  const d = db(undefined, { p3: { budi: { x: 5, y: 1, z: 5, a: 0, v: 0, f: 0, t: T - 125 } } }), p = (x, y = 1) => ({ x, y, z: 5, a: 0, v: 20, f: 0, t: TS });
  assert.equal(can(d, "budi", "/p3/budi", p(8)), true); assert.equal(can(d, "budi", "/p3/budi", p(60)), false); assert.equal(can(d, "budi", "/p3/budi", p(5, 90)), false); assert.equal(can(d, "host", "/p3/budi", p(8)), true, "pengatur menata tempat mulai"); assert.equal(can(d, "asing", "/p3/budi", p(8)), false); assert.equal(can(d, "budi", "/p3/budi", { ...p(8), nakal: 1 }), false);
  const w = (k, v) => targaryen.database(loadRules(), { records: { moto: { "hijau-2": { ms: 90000, names: "A", at: 1 } } } }, T).as({ uid: "a" }).with({ now: T }).write(`/records/${k}`, v, undefined, T).allowed, r = (ms) => ({ ms, names: "A", at: TS });
  assert.equal(w("moto/hijau-2", r(80000)), true); assert.equal(w("moto/hijau-2", r(95000)), false); assert.equal(w("moto/hijau-3", r(1000)), false); assert.equal(w("lain/x", r(80000)), false);
});

test("obrolan suara: hanya anggota room; surat hanya bisa dihapus penerimanya", () => {
  const m = { k: "ice", d: "{}", s: "aaaa", to: "bbbb" }, d = db("waiting", { voice: { on: { budi: { s: "bbbb", m: false } }, sig: { host: { budi: { k1: m } } } } });
  assert.equal(can(d, "budi", "/voice/on/budi", { s: "cccc", m: true }), true); assert.equal(can(d, "budi", "/voice/on/host", { s: "cccc", m: true }), false); assert.equal(can(d, "asing", "/voice/on/asing", { s: "cccc", m: true }), false); assert.equal(can(d, "budi", "/voice/on/budi", null), true);
  assert.equal(can(d, "budi", "/voice/sig/host/budi/k2", m), true); assert.equal(can(d, "asing", "/voice/sig/host/asing/k2", m), false); assert.equal(can(d, "budi", "/voice/sig/host/host/k2", m), false, "tidak bisa menyamar"); assert.equal(can(d, "host", "/voice/sig/host/budi/k1", null), true); assert.equal(can(d, "asing", "/voice/sig/host/budi/k1", null), false); assert.equal(can(d, "host", "/voice/sig/host", null), true); assert.equal(can(d, "budi", "/voice/sig/host/budi/k3", { ...m, d: "x".repeat(13000) }), false);
});
