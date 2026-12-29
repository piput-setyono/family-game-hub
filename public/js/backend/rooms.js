// Room: membuat, bergabung, keluar, host, dan pengaturan lobby.
import { fb } from "../firebase/client.js";
import { ROOM, CHARACTERS } from "../shared/config.js";
import { GAMES, GAME_IDS, cleanOptions } from "../shared/games.js";
import { TIMESTAMP, fail, find, randomInt, ref, roomCode, serverNow } from "./db.js";
import { offlineFor, pickNextHost } from "./helpers.js";
import { cleanName } from "./sanitize.js";
import { pickMission } from "./missions.js";

function profile(data) {
  const name = cleanName(data.name, ROOM.NAME_MAX);
  if (!name) fail("invalid-argument", "Coba nama panggilan lain (2-14 huruf).");
  if (typeof data.char !== "string" || !Object.hasOwn(CHARACTERS, data.char)) fail("invalid-argument", "Karakter tidak dikenal.");
  return { name, char: data.char };
}
/** Gaya karakter 3D dikirim terpisah: bila aturan database belum diperbarui, game lama tetap bisa dimainkan. */
function sendLook(room$, uid, { look, pid }) {
  if (/^\d{8}$/.test(look ?? "")) room$.child(`players/${uid}/look`).set(look).catch(() => { /* aturan lama */ });
  if (pid) room$.child(`players/${uid}/pid`).set(pid).catch(() => { /* aturan lama */ });
}
const newCode = () => Array.from({ length: ROOM.CODE_LENGTH }, () => ROOM.CODE_ALPHABET[randomInt(ROOM.CODE_ALPHABET.length)]).join("");

export async function createRoom(data, uid) {
  const me = profile(data), game = GAME_IDS.includes(data.game) ? data.game : "kart";
  purge().catch(() => { /* pembersihan boleh gagal */ });
  for (let i = 0; i < 5; i++) {
    const code = newCode(), now = serverNow(), room$ = ref(`rooms/${code}`);
    if ((await room$.child("meta").get()).exists()) continue;
    await room$.set({ // aturan database menolak bila kodenya baru saja dipakai orang lain
      meta: { hostId: uid, status: "waiting", createdAt: now, expiresAt: now + ROOM.TTL_MS, round: 0, game, ...(data.tutup ? { tutup: true } : {}) },
      players: { [uid]: { ...me, joinedAt: now } }, presence: { [uid]: { online: true, at: TIMESTAMP } },
      mission: pickMission(), options: cleanOptions(game, data.options),
    });
    sendLook(room$, uid, data);
    return { code };
  }
  return fail("unavailable", "Belum berhasil membuat room. Coba lagi.");
}

export async function joinRoom(data, uid) {
  const code = roomCode(data), me = profile(data), room$ = ref(`rooms/${code}`), meta = await room$.child("meta").val();
  if (!meta || meta.expiresAt < serverNow()) fail("not-found", "Room tidak ditemukan. Cek lagi kodenya.");
  if ((await room$.child(`kicked/${uid}`).get()).exists()) fail("permission-denied", "Host mengeluarkanmu dari room ini.");
  if (!Object.hasOwn(GAMES, meta.game ?? "kart")) fail("not-found", "Itu pulau Monster Pals. Buka lewat game Monster Pals, ya.");
  const max = GAMES[meta.game ?? "kart"].max, full = () => fail("failed-precondition", `Room sudah penuh (${max} pemain).`);
  const players = (await room$.child("players").val()) ?? {};
  if (!players[uid]) {
    if (meta.status !== "waiting") fail("failed-precondition", "Permainan sedang berlangsung. Tunggu ronde berikutnya ya.");
    if (Object.keys(players).length >= max) full();
    await room$.child(`players/${uid}`).set({ ...me, joinedAt: TIMESTAMP });
    // Dua orang bisa masuk ke kursi terakhir bersamaan: yang tercatat belakangan mengalah.
    const now = Object.entries((await room$.child("players").val()) ?? {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt || (a[0] < b[0] ? -1 : 1));
    if (now.findIndex(([id]) => id === uid) >= max) { await room$.child(`players/${uid}`).remove(); full(); }
  }
  await room$.child(`presence/${uid}`).set({ online: true, at: TIMESTAMP });
  sendLook(room$, uid, data);
  return { code };
}

async function dropRoom(code) { await ref().update({ [`rooms/${code}`]: null, [`secret/${code}`]: null }); await ref(`open/${code}`).remove().catch(() => { /* aturan lama */ }); }

export async function leaveRoom(data, uid) {
  const code = roomCode(data), room$ = ref(`rooms/${code}`);
  const room = (await room$.get()).val();
  if (!room?.players?.[uid]) return { ok: true };
  if (Object.keys(room.players).length <= 1) { await dropRoom(code); return { ok: true }; }
  const patch = { [`players/${uid}`]: null, [`presence/${uid}`]: null, [`state/${uid}`]: null, [`mpos/${uid}`]: null, ...(room.p3 ? { [`p3/${uid}`]: null } : {}) };
  await room$.update(patch); // bila ia host, pemain berikutnya mengambil alih lewat claimHost
  // Beberapa pemain bisa keluar pada saat yang sama; yang terakhir membersihkan room.
  if (!(await room$.child("players").get()).exists()) await dropRoom(code);
  return { ok: true };
}

// Host selalu pemain yang paling awal masuk dan sedang online. Dipanggil bila host terputus,
// keluar, atau saat pemain yang lebih awal kembali tersambung.
export async function claimHost(data, uid) {
  const code = roomCode(data), room$ = ref(`rooms/${code}`);
  const room = (await room$.get()).val();
  if (!room?.players?.[uid]) fail("permission-denied", "Kamu bukan anggota room ini.");
  const old = room.meta.hostId;
  const earlier = room.players[old] && room.players[uid].joinedAt < room.players[old].joinedAt;
  if (!earlier && room.players[old] && offlineFor(room, old, serverNow()) < ROOM.HOST_OFFLINE_MS) return { hostId: old };
  const next = earlier ? uid : pickNextHost(room, old);
  if (!next) return { hostId: old };
  const res = await room$.child("meta/hostId").transaction((cur) => (cur === null || cur === old ? next : undefined));
  return { hostId: res.snapshot.val() };
}

/** Perubahan lobby yang hanya boleh dilakukan host. */
async function lobbyHost(data, uid) {
  const code = roomCode(data), room$ = ref(`rooms/${code}`), room = (await room$.get()).val();
  if (!room?.meta) fail("not-found", "Room tidak ditemukan.");
  if (room.meta.hostId !== uid) fail("permission-denied", "Hanya host yang boleh melakukan ini.");
  return { room$, room };
}
export async function setGame(data, uid) {
  const { room$, room } = await lobbyHost(data, uid), game = data.game;
  if (room.meta.status !== "waiting") fail("failed-precondition", "Ganti game hanya bisa di lobby.");
  if (!GAME_IDS.includes(game)) fail("invalid-argument", "Game tidak dikenal.");
  if (Object.keys(room.players).length > GAMES[game].max) fail("failed-precondition", `${GAMES[game].name} maksimal ${GAMES[game].max} pemain.`);
  await room$.update({ "meta/game": game, options: cleanOptions(game, data.options) });
  return { ok: true };
}
/** Room tertutup tidak muncul di daftar beranda; hanya bisa dimasuki dengan kode, QR, atau tautan. */
export async function setClosed(data, uid) { const { room$ } = await lobbyHost(data, uid); await room$.child("meta/tutup").set(data.tutup ? true : null); return { ok: true }; }
export async function kickPlayer(data, uid) {
  const { room$, room } = await lobbyHost(data, uid), id = String(data.player ?? "");
  if (id === uid || !Object.hasOwn(room.players, id)) fail("invalid-argument", "Pemain tidak ditemukan.");
  await room$.update({ [`players/${id}`]: null, [`presence/${id}`]: null, [`state/${id}`]: null, [`mpos/${id}`]: null, ...(room.p3 ? { [`p3/${id}`]: null } : {}), [`kicked/${id}`]: true });
  return { ok: true };
}

/** Tidak ada server terjadwal di paket gratis, jadi room kedaluwarsa dibersihkan saat ada yang membuat room. */
async function purge() {
  const old = await find("rooms", fb.orderByChild("meta/expiresAt"), fb.endAt(serverNow() - 60000), fb.limitToFirst(5));
  const codes = []; old.forEach((s) => { codes.push(s.key); });
  for (const code of codes) await dropRoom(code);
}
