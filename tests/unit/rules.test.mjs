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

test("baca: hanya anggota room", () => {
  assert.equal(reads(db(), "budi", R), true);
  assert.equal(reads(db(), "asing", R), false);
  assert.equal(reads(db(), null, R), false);
  assert.equal(reads(db(), "budi", "/rooms"), false);
  assert.equal(reads(db(), "budi", "/rateLimits/budi"), false);
});
test("skor, status, host, balapan, dan pemain tidak bisa ditulis klien (termasuk host)", () => {
  for (const uid of ["host", "budi", "asing"]) {
    assert.equal(can(db(), uid, "/live/scores/budi/score", 999), false);
    assert.equal(can(db(), uid, "/meta/hostId", uid), false);
    assert.equal(can(db(), uid, "/meta/status", "finished"), false);
    assert.equal(can(db(), uid, "/race/endAt", T + 9e9), false);
    assert.equal(can(db(), uid, "/results", [{ uid }]), false);
    assert.equal(can(db(), uid, "/players/budi/name", "X"), false);
    assert.equal(can(db(), uid, "", null), false);
  }
  assert.equal(can(db("waiting"), "asing", "/players/asing", { name: "X", char: "fox", joinedAt: 1 }), false);
});
test("posisi: hanya milik sendiri, saat balapan, tanpa teleport", () => {
  assert.equal(can(db(), "budi", "/state/budi", pos(630, 610)), true);
  assert.equal(can(db(), "budi", "/state/host", pos(510, 500)), false);
  assert.equal(can(db(), "budi", "/state/budi", pos(1500, 600)), false, "teleport");
  assert.equal(can(db(), "budi", "/state/budi", pos(630, 610, { t: T - 9999 })), false, "waktu palsu");
  assert.equal(can(db(), "budi", "/state/budi", pos(630, 610, { hack: 1 })), false, "kolom liar");
  assert.equal(can(db(), "budi", "/state/budi", pos(-20, 610)), false);
  assert.equal(can(db(), "budi", "/state/budi", null), false);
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
  assert.equal(can(db("racing"), "budi", "/players/budi/char", "panda"), false);
});

test("maze: posisi hanya milik sendiri dan tanpa teleport; bank, profil, dan rahasia tertutup", () => {
  const d = db(undefined, { mpos: { budi: { x: 5, z: 5, a: 0, f: 0, t: T - 100 } } }), p = (x, z) => ({ x, z, a: 0, f: 0, t: TS });
  assert.equal(can(d, "budi", "/mpos/budi", p(5.5, 5)), true); assert.equal(can(d, "budi", "/mpos/budi", p(20, 5)), false); assert.equal(can(d, "host", "/mpos/budi", p(5.5, 5)), false);
  assert.equal(can(db("waiting"), "budi", "/players/budi/ready", true), true); assert.equal(can(db("waiting"), "budi", "/players/host/ready", true), false); assert.equal(can(db("waiting"), "asing", "/players/asing/ready", true), false);
  for (const path of ["/face/answer", "/options/rounds", "/session/budi/points", "/meta/game", "/kicked/host"]) assert.equal(can(db("waiting"), "host", path, 1), false, path);
  for (const path of ["/secret/ABCDE", "/banks/host", "/profiles/host", "/profiles"]) assert.equal(reads(d, "budi", path), false, path);
  assert.equal(reads(d, "budi", "/banks/budi"), true); assert.equal(reads(d, "budi", "/profiles/budi"), true);
});
