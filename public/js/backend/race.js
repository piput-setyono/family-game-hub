// Memulai, menilai, dan menutup semua game.
import { ROOM, RACE } from "../shared/config.js";
import { generateItems, spawnPoint } from "../shared/track.js";
import { GAMES, cleanOptions } from "../shared/games.js";
import { MAZE } from "../shared/maze.js";
import { TIMESTAMP, fail, randomInt, ref, roomCode, serverNow } from "./db.js";
import { applyEvents, canFinish, computeResults, initialScore, sanitizeEvents } from "./race-logic.js";
import { pickMission } from "./missions.js";
import { offlineFor } from "./helpers.js";
import { closeMatch } from "./match.js";
import { setupFace, finishFace } from "./face.js";
import { setupMaze, submitMaze } from "./maze.js";
import { setupNaga, finishNaga } from "./naga.js";
import { G3 } from "../shared/g3.js";
import { setupG3, finishG3 } from "./g3.js";
import { everyoneOut, mazeResults } from "./maze-logic.js";

async function loadRoom(code) {
  const room$ = ref(`rooms/${code}`), room = await room$.val();
  if (!room?.meta) fail("not-found", "Room tidak ditemukan.");
  return { room$, room };
}
const hostOnly = (room, uid) => { if (room.meta.hostId !== uid) fail("permission-denied", "Hanya host yang boleh melakukan ini."); };

function setupKart(active) {
  const startAt = serverNow() + RACE.COUNTDOWN_MS, scores = {}, state = {};
  active.forEach(([id], slot) => {
    const p = spawnPoint(slot);
    scores[id] = initialScore(p, startAt);
    state[id] = { x: Math.round(p.x), y: Math.round(p.y), a: +p.a.toFixed(3), v: 0, f: 0, t: TIMESTAMP };
  });
  return { race: { seed: randomInt(1, 2 ** 31), startAt, endAt: startAt + RACE.DURATION_MS }, live: { scores }, state };
}

/** Memulai game apa pun yang sedang dipilih di room. */
export async function startRace(data, uid) {
  const code = roomCode(data), { room$, room } = await loadRoom(code), game = room.meta.game ?? "kart";
  hostOnly(room, uid);
  if (room.meta.status !== "waiting") fail("failed-precondition", "Permainan sudah dimulai.");
  const now = serverNow(), all = Object.entries(room.players ?? {});
  const active = all.filter(([id]) => id === uid || offlineFor(room, id, now) < ROOM.STALE_PLAYER_MS).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
  if (active.length < GAMES[game].min) fail("failed-precondition", `Butuh minimal ${GAMES[game].min} pemain.`);
  if (active.length > GAMES[game].max) fail("failed-precondition", `Maksimal ${GAMES[game].max} pemain.`);

  // Kunci status lebih dulu supaya dua ketukan tombol tidak membuat dua permainan.
  const lock = await room$.child("meta/status").transaction((s) => (s === null || s === "waiting" ? "racing" : undefined));
  if (!lock.committed) fail("failed-precondition", "Permainan sudah dimulai.");
  try {
    const options = cleanOptions(game, room.options);
    const setup = G3[game] ? setupG3(game, active, options) : game === "naga" ? setupNaga(active, options) : game === "maze" ? setupMaze(active, options) : game === "face" ? await setupFace(code, uid, active, options) : setupKart(active);
    const patch = { race: null, state: null, mpos: null, face: null, results: null, ...(room.p3 ? { p3: null } : {}), options, ...setup, "meta/round": (room.meta.round ?? 0) + 1, "meta/expiresAt": serverNow() + ROOM.TTL_MS };
    for (const [id] of all) if (setup.live.scores[id]) patch[`players/${id}/ready`] = null; else { patch[`players/${id}`] = null; patch[`presence/${id}`] = null; }
    await room$.update(patch);
  } catch (e) {
    await room$.child("meta/status").set("waiting"); // jangan tinggalkan room macet
    throw e;
  }
  return { ok: true };
}

export async function submitEvents(data, uid) {
  const base = ref(`rooms/${roomCode(data)}`);
  const [meta, race, mission, pos] = (await Promise.all(["meta", "race", "mission", `state/${uid}`].map((p) => base.child(p).get()))).map((s) => s.val());
  if (meta?.status !== "racing" || !race || data.round !== meta.round) fail("failed-precondition", "Permainan tidak sedang berlangsung.");
  if (meta.game === "maze") return submitMaze(base, uid, data.events, race);
  const events = sanitizeEvents(data.events);
  if (meta.game === "face" || !events.length) return { accepted: [], rejected: [] };
  const now = serverNow(), items = generateItems(race.seed);
  let out = { accepted: [], rejected: [] };
  await base.child("live").transaction((live) => {
    if (live === null) return null; // cache kosong: minta data asli dari database
    out = applyEvents(live, uid, events, { race, items, mission, pos, now });
    return out.live;
  });
  return { accepted: out.accepted, rejected: out.rejected };
}

export async function finishRace(data, uid) {
  const code = roomCode(data), { room$, room } = await loadRoom(code), game = room.meta.game ?? "kart";
  if (!room.players?.[uid]) fail("permission-denied", "Kamu bukan anggota room ini.");
  if (room.meta.status === "finished") return { ok: true };
  if (room.meta.status !== "racing" || !room.live) fail("failed-precondition", "Permainan tidak sedang berlangsung.");
  if (G3[game]) { await finishG3(room$, room, room.meta.hostId === uid); return { ok: true }; }
  if (game === "naga") { await finishNaga(room$, room, uid, room.meta.hostId === uid); return { ok: true }; }
  // Sebelum waktu habis hanya host yang boleh mengakhiri. Sesudahnya siapa pun
  // boleh memicu penutupan, supaya room tidak macet ketika host terputus.
  const now = serverNow(), mazeDone = game === "maze" && everyoneOut(room.live, (id) => room.players[id] && offlineFor(room, id, serverNow()) < 15000);
  if (!mazeDone && !(room.race && (game === "maze" ? now >= room.race.endAt + MAZE.GRACE_MS : canFinish(room.race, now)))) hostOnly(room, uid);
  if (game === "face") await finishFace(code, room$);
  else await closeMatch(room$, room, game === "maze" ? mazeResults(room.players, room.live, room.options.mode) : computeResults(room.players, room.live), { state: null, mpos: null });
  return { ok: true };
}

export async function rematch(data, uid) {
  const { room$, room } = await loadRoom(roomCode(data));
  hostOnly(room, uid);
  if (room.meta.status !== "finished") fail("failed-precondition", "Permainan belum selesai.");
  await room$.update({
    race: null, live: null, results: null, state: null, mpos: null, face: null, ...(room.p3 ? { p3: null } : {}), mission: pickMission(room.mission),
    "meta/status": "waiting", "meta/expiresAt": serverNow() + ROOM.TTL_MS,
  });
  return { ok: true };
}

export async function newMission(data, uid) {
  const { room$, room } = await loadRoom(roomCode(data));
  hostOnly(room, uid);
  if (room.meta.status === "waiting") await room$.child("mission").set(pickMission(room.mission));
  return { ok: true };
}
