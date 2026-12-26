import { randomInt } from "node:crypto";
import { getDatabase, ServerValue } from "firebase-admin/database";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { ROOM, CHARACTERS } from "../shared/config.js";
import { GAMES, GAME_IDS, cleanOptions } from "../shared/games.js";
import { callable, fail, roomCode } from "./guard.js";
import { cleanName } from "./sanitize.js";
import { fallbackMission } from "./mission-logic.js";

const TS = ServerValue.TIMESTAMP;

function profile(data) {
  const name = cleanName(data.name, ROOM.NAME_MAX);
  if (!name) fail("invalid-argument", "Coba nama panggilan lain (2-14 huruf).");
  if (typeof data.char !== "string" || !Object.hasOwn(CHARACTERS, data.char)) fail("invalid-argument", "Karakter tidak dikenal.");
  return { name, char: data.char };
}
const newCode = () => Array.from({ length: ROOM.CODE_LENGTH }, () => ROOM.CODE_ALPHABET[randomInt(ROOM.CODE_ALPHABET.length)]).join("");
const isOnline = (room, uid) => room.presence?.[uid]?.online === true;
const offlineFor = (room, uid, now) => (isOnline(room, uid) ? 0 : now - (room.presence?.[uid]?.at ?? 0));

export const createRoom = callable({ name: "create", perMinute: 6 }, async (data, uid) => {
  const me = profile(data), db = getDatabase(), game = GAME_IDS.includes(data.game) ? data.game : "kart";
  for (let i = 0; i < 6; i++) {
    const code = newCode(), now = Date.now();
    const res = await db.ref(`rooms/${code}`).transaction((cur) => (cur ? undefined : {
      meta: { hostId: uid, status: "waiting", createdAt: now, expiresAt: now + ROOM.TTL_MS, round: 0, game },
      players: { [uid]: { ...me, joinedAt: now } },
      presence: { [uid]: { online: true, at: now } },
      mission: fallbackMission(),
      options: cleanOptions(game),
    }));
    if (res.committed) return { code };
  }
  return fail("unavailable", "Belum berhasil membuat room. Coba lagi.");
});

export const joinRoom = callable({ name: "join", perMinute: 15 }, async (data, uid) => {
  const code = roomCode(data), me = profile(data), db = getDatabase();
  const meta = (await db.ref(`rooms/${code}/meta`).get()).val();
  if (!meta || meta.expiresAt < Date.now()) fail("not-found", "Room tidak ditemukan. Cek lagi kodenya.");
  if ((await db.ref(`rooms/${code}/kicked/${uid}`).get()).exists()) fail("permission-denied", "Host mengeluarkanmu dari room ini.");
  const max = GAMES[meta.game ?? "kart"].max;
  let why = null;
  const res = await db.ref(`rooms/${code}/players`).transaction((cur) => {
    why = null;
    // null pertama bisa jadi hanya cache kosong; menulis memaksa server mengirim data asli.
    const players = cur ?? {};
    if (players[uid]) return players; // sudah terdaftar: masuk kembali
    if (meta.status !== "waiting") { why = "started"; return undefined; }
    if (Object.keys(players).length >= max) { why = "full"; return undefined; }
    return { ...players, [uid]: { ...me, joinedAt: Date.now() } };
  });
  if (!res.committed) {
    // `cur` awal null saat balapan berjalan: periksa sekali lagi dari server.
    const mine = await db.ref(`rooms/${code}/players/${uid}`).get();
    if (!mine.exists()) {
      fail("failed-precondition", why === "full" ? `Room sudah penuh (${max} pemain).` : "Permainan sedang berlangsung. Tunggu ronde berikutnya ya.");
    }
  }
  await db.ref(`rooms/${code}/presence/${uid}`).set({ online: true, at: TS });
  return { code };
});

const dropRoom = (code) => getDatabase().ref().update({ [`rooms/${code}`]: null, [`secret/${code}`]: null });

/** Pilih host pengganti: pemain online yang paling awal bergabung. */
export function pickNextHost(room, excludeUid) {
  return Object.entries(room.players ?? {})
    .filter(([id]) => id !== excludeUid && isOnline(room, id))
    .sort((a, b) => a[1].joinedAt - b[1].joinedAt)[0]?.[0] ?? null;
}

export const leaveRoom = callable({ name: "leave", perMinute: 20 }, async (data, uid) => {
  const code = roomCode(data), ref = getDatabase().ref(`rooms/${code}`);
  const room = (await ref.get()).val();
  if (!room?.players?.[uid]) return { ok: true };
  if (Object.keys(room.players).length <= 1) { await dropRoom(code); return { ok: true }; }
  const patch = { [`players/${uid}`]: null, [`presence/${uid}`]: null, [`state/${uid}`]: null, [`mpos/${uid}`]: null };
  if (room.meta.hostId === uid) {
    const others = Object.keys(room.players).filter((id) => id !== uid);
    patch["meta/hostId"] = pickNextHost(room, uid) ?? others[0];
  }
  await ref.update(patch);
  // Beberapa pemain bisa keluar pada saat yang sama; yang terakhir membersihkan room.
  const [players, hostId] = (await Promise.all([ref.child("players").get(), ref.child("meta/hostId").get()])).map((s) => s.val());
  if (!players) await dropRoom(code);
  else if (!players[hostId]) await ref.child("meta/hostId").set(pickNextHost({ ...room, players }, uid) ?? Object.keys(players)[0]);
  return { ok: true };
});

// Dipanggil pemain lain bila host terputus; server yang memeriksa dan memilih.
export const claimHost = callable({ name: "claimHost", perMinute: 10 }, async (data, uid) => {
  const code = roomCode(data), ref = getDatabase().ref(`rooms/${code}`);
  const room = (await ref.get()).val();
  if (!room?.players?.[uid]) fail("permission-denied", "Kamu bukan anggota room ini.");
  const old = room.meta.hostId;
  if (room.players[old] && offlineFor(room, old, Date.now()) < ROOM.HOST_OFFLINE_MS) return { hostId: old };
  const next = pickNextHost(room, old);
  if (!next) return { hostId: old };
  const res = await ref.child("meta/hostId").transaction((cur) => (cur === null || cur === old ? next : undefined));
  return { hostId: res.snapshot.val() };
});

/** Perubahan lobby yang hanya boleh dilakukan host. */
async function lobbyHost(data, uid) {
  const code = roomCode(data), ref = getDatabase().ref(`rooms/${code}`), room = (await ref.get()).val();
  if (!room?.meta) fail("not-found", "Room tidak ditemukan.");
  if (room.meta.hostId !== uid) fail("permission-denied", "Hanya host yang boleh melakukan ini.");
  return { ref, room };
}
export const setGame = callable({ name: "setGame", perMinute: 40 }, async (data, uid) => {
  const { ref, room } = await lobbyHost(data, uid), game = data.game;
  if (room.meta.status !== "waiting") fail("failed-precondition", "Ganti game hanya bisa di lobby.");
  if (!GAME_IDS.includes(game)) fail("invalid-argument", "Game tidak dikenal.");
  if (Object.keys(room.players).length > GAMES[game].max) fail("failed-precondition", `${GAMES[game].name} maksimal ${GAMES[game].max} pemain.`);
  await ref.update({ "meta/game": game, options: cleanOptions(game, data.options) });
  return { ok: true };
});
export const kickPlayer = callable({ name: "kick", perMinute: 20 }, async (data, uid) => {
  const { ref, room } = await lobbyHost(data, uid), id = String(data.player ?? "");
  if (id === uid || !Object.hasOwn(room.players, id)) fail("invalid-argument", "Pemain tidak ditemukan.");
  await ref.update({ [`players/${id}`]: null, [`presence/${id}`]: null, [`state/${id}`]: null, [`mpos/${id}`]: null, [`kicked/${id}`]: true });
  return { ok: true };
});

export async function purge(db, now) {
  const old = await db.ref("rooms").orderByChild("meta/expiresAt").endAt(now).limitToFirst(500).get();
  const patch = {};
  old.forEach((s) => { patch[`rooms/${s.key}`] = null; patch[`secret/${s.key}`] = null; });
  // Rate limit lama tidak berguna lagi; simpan hanya jendela satu jam terakhir.
  const limits = (await db.ref("rateLimits").limitToFirst(2000).get()).val() ?? {}, cutoff = Math.floor(now / 60000) - 60;
  for (const [id, acts] of Object.entries(limits)) if (Object.values(acts).every((a) => a.b < cutoff)) patch[`rateLimits/${id}`] = null;
  if (Object.keys(patch).length) await db.ref().update(patch);
  return { rooms: old.numChildren() };
}

export const cleanupRooms = onSchedule(
  { schedule: "every 60 minutes", region: "asia-southeast1", timeZone: "Asia/Jakarta", maxInstances: 1 },
  async () => { console.log("cleanup", await purge(getDatabase(), Date.now())); },
);

export { offlineFor };
