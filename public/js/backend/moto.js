// Moto Rush 3D: mulai, gerbang, dan hasil. Posisi dikirim terpisah lewat rooms/$code/p3.
import { MOTO, gridSpot, motoOver, motoResults, motoTrack } from "../shared/moto.js";
import { TIMESTAMP, fail, ref, roomCode, serverNow } from "./db.js";
import { offlineFor } from "./helpers.js";
import { closeMatch } from "./match.js";

const r2 = (n) => Math.round(n * 100) / 100;
export function setupMoto(active, options) {
  const track = motoTrack(options.track), startAt = serverNow() + MOTO.COUNTDOWN_MS, scores = {}, p3 = {};
  active.forEach(([id], slot) => { const g = gridSpot(track, slot); scores[id] = { score: 0, n: 0, s: r2(g.s), slot }; p3[id] = { x: r2(g.x), y: r2(g.y), z: r2(g.z), a: r2(g.a), v: 0, f: 0, t: TIMESTAMP }; });
  return { race: { startAt, endAt: startAt + MOTO.MAX_MS }, live: { scores }, p3 };
}
/** Tiap pemain hanya menulis kemajuannya sendiri; isinya nilai mutlak, jadi aman dikirim ulang. */
export async function motoGate({ code, round, n, s, lap, fin }, uid) {
  const room$ = ref(`rooms/${roomCode({ code })}`), meta = await room$.child("meta").val();
  if (meta?.status !== "racing" || meta.round !== round) fail("failed-precondition", "Balapan tidak sedang berlangsung.");
  await room$.child(`live/scores/${uid}`).update({ n, s: r2(s), ...(lap ? { lap } : {}), ...(fin ? { fin } : {}) }); return { ok: true };
}
export async function finishMoto(room$, room, isHost) {
  const { players, live, race, options, p3 } = room, now = serverNow(), track = motoTrack(options.track);
  if (!isHost && !motoOver(live, race, now, (id) => players[id] && offlineFor(room, id, now) < 15000)) fail("permission-denied", "Hanya pengatur yang boleh mengakhiri permainan.");
  for (const [id, s] of Object.entries(live.scores)) if (!s.fin && p3?.[id]) s.s = track.near(p3[id].x, p3[id].z).s; // posisi terakhir yang belum finis
  const rows = motoResults(players, live.scores, track, options.laps, race.startAt), top = rows[0], run = { track: options.track, laps: options.laps, n: rows.length };
  if (top?.ms) {
    run.ms = top.ms; run.names = top.name;
    try {
      const rec$ = ref(`records/moto/${options.track}-${options.laps}`), prev = await rec$.val(); if (prev) run.best = prev.ms;
      if (prev?.ms === top.ms) run.record = true; else if (!prev || top.ms < prev.ms) { await rec$.set({ ms: top.ms, names: top.name, at: TIMESTAMP }); run.record = true; }
    } catch { /* rekor baru saja dipecahkan tim lain, atau aturan lama */ }
  }
  await closeMatch(room$, room, rows, { p3: null, [`runs/r${room.meta.round}`]: run });
}
