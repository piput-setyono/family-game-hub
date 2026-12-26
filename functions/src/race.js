import { randomInt } from "node:crypto";
import { getDatabase, ServerValue } from "firebase-admin/database";
import { defineSecret, defineString } from "firebase-functions/params";
import { ROOM, RACE } from "../shared/config.js";
import { generateItems, spawnPoint } from "../shared/track.js";
import { callable, fail, roomCode } from "./guard.js";
import { applyEvents, canFinish, computeResults, initialScore, sanitizeEvents } from "./race-logic.js";
import { askGemini } from "./gemini.js";
import { THEMES, fallbackMission } from "./mission-logic.js";
import { offlineFor } from "./rooms.js";
import { GAMES, cleanOptions } from "../shared/games.js";
import { MAZE } from "../shared/maze.js";
import { closeMatch } from "./match.js";
import { setupFace, finishFace } from "./face.js";
import { setupMaze, submitMaze } from "./maze.js";
import { everyoneOut, mazeResults } from "./maze-logic.js";

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");
const GEMINI_MODELS = defineString("GEMINI_MODELS", { default: "gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.1-flash-lite" });

async function loadRoom(code) {
  const ref = getDatabase().ref(`rooms/${code}`), room = (await ref.get()).val();
  if (!room?.meta) fail("not-found", "Room tidak ditemukan.");
  return { ref, room };
}
const hostOnly = (room, uid) => { if (room.meta.hostId !== uid) fail("permission-denied", "Hanya host yang boleh melakukan ini."); };

function setupKart(active) {
  const startAt = Date.now() + RACE.COUNTDOWN_MS, scores = {}, state = {};
  active.forEach(([id], slot) => {
    const p = spawnPoint(slot);
    scores[id] = initialScore(p, startAt);
    state[id] = { x: Math.round(p.x), y: Math.round(p.y), a: +p.a.toFixed(3), v: 0, f: 0, t: ServerValue.TIMESTAMP };
  });
  return { race: { seed: randomInt(1, 2 ** 31), startAt, endAt: startAt + RACE.DURATION_MS }, live: { scores }, state };
}

/** Memulai game apa pun yang sedang dipilih di room. */
export const startRace = callable({ name: "start", perMinute: 10, timeoutSeconds: 60 }, async (data, uid) => {
  const code = roomCode(data), { ref, room } = await loadRoom(code), game = room.meta.game ?? "kart";
  hostOnly(room, uid);
  if (room.meta.status !== "waiting") fail("failed-precondition", "Permainan sudah dimulai.");
  const now = Date.now(), all = Object.entries(room.players ?? {});
  const active = all.filter(([id]) => id === uid || offlineFor(room, id, now) < ROOM.STALE_PLAYER_MS).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
  if (active.length < GAMES[game].min) fail("failed-precondition", `Butuh minimal ${GAMES[game].min} pemain.`);
  if (active.length > GAMES[game].max) fail("failed-precondition", `Maksimal ${GAMES[game].max} pemain.`);

  // Kunci status lebih dulu supaya dua ketukan tombol tidak membuat dua permainan.
  const lock = await ref.child("meta/status").transaction((s) => (s === null || s === "waiting" ? "racing" : undefined));
  if (!lock.committed) fail("failed-precondition", "Permainan sudah dimulai.");
  try {
    const options = cleanOptions(game, room.options);
    const setup = game === "maze" ? setupMaze(active, options) : game === "face" ? await setupFace(code, uid, active, options) : setupKart(active);
    const patch = { race: null, state: null, mpos: null, face: null, results: null, options, ...setup, "meta/round": (room.meta.round ?? 0) + 1, "meta/expiresAt": Date.now() + ROOM.TTL_MS };
    for (const [id] of all) if (setup.live.scores[id]) patch[`players/${id}/ready`] = null; else { patch[`players/${id}`] = null; patch[`presence/${id}`] = null; }
    await ref.update(patch);
  } catch (e) {
    await ref.child("meta/status").set("waiting"); // jangan tinggalkan room macet
    throw e;
  }
  return { ok: true };
});

export const submitEvents = callable({ name: "events", perMinute: 200 }, async (data, uid) => {
  const base = getDatabase().ref(`rooms/${roomCode(data)}`);
  const [meta, race, mission, pos] = (await Promise.all(["meta", "race", "mission", `state/${uid}`].map((p) => base.child(p).get()))).map((s) => s.val());
  if (meta?.status !== "racing" || !race || data.round !== meta.round) fail("failed-precondition", "Permainan tidak sedang berlangsung.");
  if (meta.game === "maze") return submitMaze(base, uid, data.events, race);
  const events = sanitizeEvents(data.events);
  if (meta.game === "face" || !events.length) return { accepted: [], rejected: [] };
  const now = Date.now(), items = generateItems(race.seed);
  let out = { accepted: [], rejected: [] };
  await base.child("live").transaction((live) => {
    if (live === null) return null; // cache kosong: minta data asli dari server
    out = applyEvents(live, uid, events, { race, items, mission, pos, now });
    return out.live;
  });
  return { accepted: out.accepted, rejected: out.rejected };
});

export const finishRace = callable({ name: "finish", perMinute: 10 }, async (data, uid) => {
  const code = roomCode(data), { ref, room } = await loadRoom(code), game = room.meta.game ?? "kart";
  if (!room.players?.[uid]) fail("permission-denied", "Kamu bukan anggota room ini.");
  if (room.meta.status === "finished") return { ok: true };
  if (room.meta.status !== "racing" || !room.live) fail("failed-precondition", "Permainan tidak sedang berlangsung.");
  // Sebelum waktu habis hanya host yang boleh mengakhiri. Sesudahnya siapa pun
  // boleh memicu penutupan, supaya room tidak macet ketika host terputus.
  const now = Date.now(), mazeDone = game === "maze" && everyoneOut(room.live, (id) => room.players[id] && offlineFor(room, id, Date.now()) < 15000);
  if (!mazeDone && !(room.race && (game === "maze" ? now >= room.race.endAt + MAZE.GRACE_MS : canFinish(room.race, now)))) hostOnly(room, uid);
  if (game === "face") await finishFace(code, ref);
  else await closeMatch(ref, room, game === "maze" ? mazeResults(room.players, room.live, room.options.mode) : computeResults(room.players, room.live), { state: null, mpos: null });
  return { ok: true };
});

export const rematch = callable({ name: "rematch", perMinute: 10 }, async (data, uid) => {
  const { ref, room } = await loadRoom(roomCode(data));
  hostOnly(room, uid);
  if (room.meta.status !== "finished") fail("failed-precondition", "Permainan belum selesai.");
  await ref.update({
    race: null, live: null, results: null, state: null, mpos: null, face: null, mission: fallbackMission(),
    "meta/status": "waiting", "meta/expiresAt": Date.now() + ROOM.TTL_MS,
  });
  return { ok: true };
});

export const generateMission = callable({ name: "mission", perMinute: 5, secrets: [GEMINI_API_KEY] }, async (data, uid) => {
  const { ref, room } = await loadRoom(roomCode(data));
  hostOnly(room, uid);
  if (room.meta.status !== "waiting") fail("failed-precondition", "Misi hanya bisa diganti di lobby.");
  const theme = typeof data.theme === "string" && Object.hasOwn(THEMES, data.theme) ? data.theme : "pulau";
  const models = GEMINI_MODELS.value().split(",").map((m) => m.trim()).filter(Boolean);
  const mission = (await askGemini({ apiKey: GEMINI_API_KEY.value(), models, theme })) ?? fallbackMission();
  // Pemanggilan AI butuh beberapa detik; jangan ubah misi kalau balapan keburu mulai.
  if ((await ref.child("meta/status").get()).val() === "waiting") await ref.child("mission").set(mission);
  return { mission };
});
