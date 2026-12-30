// Backend bersama kelima game 3D. Aturan tiap game ada di shared/g3.js; di sini hanya penulisan ke database.
import { G3 } from "../shared/g3.js";
import { TIMESTAMP, fail, randomInt, ref, roomCode, serverNow } from "./db.js";
import { offlineFor } from "./helpers.js";
import { closeMatch } from "./match.js";
import { botAware, botCount, botEntries, isBot, withBots } from "../shared/bots.js";
import { GAMES } from "../shared/games.js";

const COUNTDOWN_MS = 7000, r2 = (n) => Math.round(n * 100) / 100;
export function setupG3(game, people, options) {
  const active = [...people, ...botEntries(botCount(game, options, people.length, GAMES[game].max))];
  const seed = randomInt(1, 2 ** 31), startAt = serverNow() + COUNTDOWN_MS, { scores, p3, lasts, live = {} } = G3[game].setup(active, options, seed);
  return { race: { seed, startAt, endAt: startAt + lasts }, live: { scores, ...live }, p3: Object.fromEntries(Object.entries(p3).map(([id, p]) => [id, { x: r2(p.x), y: r2(p.y), z: r2(p.z), a: r2(p.a), v: 0, f: 0, t: TIMESTAMP }])) };
}
async function playing(code, round) {
  const room$ = ref(`rooms/${roomCode({ code })}`), meta = await room$.child("meta").val(); if (meta?.status !== "racing" || meta.round !== round) fail("failed-precondition", "Permainan tidak sedang berlangsung."); return room$;
}
/** Kemajuan atau skor pemain sendiri. Isinya nilai mutlak, jadi aman dikirim ulang. */
export async function g3Report({ code, round, set }, uid) {
  const room$ = await playing(code, round), patch = Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined)); await room$.child(`live/scores/${uid}`).update(patch); return { ok: true };
}
/** Kemajuan pemain komputer, dilaporkan oleh HP pengatur. */
export async function g3Bots({ code, round, set }) {
  const room$ = await playing(code, round), patch = {}; for (const [id, s] of Object.entries(set)) if (isBot(id)) for (const [k, v] of Object.entries(s)) if (v !== undefined) patch[`${id}/${k}`] = v; await room$.child("live/scores").update(patch); return { ok: true };
}
/** Merebut benda bersama (drone, bintang). `n` = kemunculan keberapa; hanya HP pertama yang berhasil. */
export async function g3Claim({ code, round, kind, id, n, as }, me) {
  const room$ = await playing(code, round), uid = isBot(as) ? as : me, res = await room$.child(`live/${kind}/${id}`).transaction((v) => ((v?.n ?? 0) === n ? { n: n + 1, by: uid, t: Math.round(serverNow()) } : undefined)); return { ok: res.committed && res.snapshot.val()?.by === uid };
}
/** Menaruh atau menghapus benda di arena, dan mengabarkan aksi (misalnya dorongan). */
export async function g3Put({ code, round, kind, id, value, as }, me) {
  const room$ = await playing(code, round), uid = isBot(as) ? as : me, list = room$.child(`live/${kind}`), key = id ?? list.newKey(); await list.child(key).set(value ? { ...value, by: uid, t: Math.round(serverNow()) } : null); return { id: key };
}
/** Catatan bersama bernomor urut (bola): hanya nomor berikutnya yang diterima, jadi dua HP tidak saling menimpa. */
export async function g3Next({ code, round, kind, id, value }) {
  const room$ = await playing(code, round), res = await room$.child(`live/${kind}/${id}`).transaction((v) => ((v?.n ?? -1) < value.n ? value : undefined)); return { ok: res.committed };
}
export async function finishG3(room$, raw, isHost) {
  const room = { ...raw, players: withBots(raw.players) };
  const game = room.meta.game, rules = G3[game], { players } = room, now = serverNow();
  if (!isHost && !rules.over(room, now, botAware(room.live, (id) => players[id] && offlineFor(room, id, now) < 15000))) fail("permission-denied", "Hanya pengatur yang boleh mengakhiri permainan.");
  const rows = rules.results(room), rec = rules.record?.(room, rows.filter((r) => !isBot(r.uid))), run = { n: rows.length };
  if (rec) {
    run.ms = rec.ms; run.names = rec.names;
    try {
      const rec$ = ref(`records/${game}/${rec.key}`), prev = await rec$.val(); if (prev) run.best = prev.ms;
      if (prev?.ms === rec.ms) run.record = true; else if (!prev || rec.ms < prev.ms) { await rec$.set({ ms: rec.ms, names: rec.names, at: TIMESTAMP }); run.record = true; }
    } catch { /* rekor baru saja dipecahkan tim lain */ }
  }
  await closeMatch(room$, room, rows, { p3: null, [`runs/r${room.meta.round}`]: run });
}
