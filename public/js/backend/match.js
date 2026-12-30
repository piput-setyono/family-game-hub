// Penutupan permainan: hasil, klasemen room, dan profil pemain. Berlaku untuk semua game.
import { nameKey, savable } from "../shared/account.js";
import { fb } from "../firebase/client.js";
import { GAME_IDS, matchPoints } from "../shared/games.js";
import { TIMESTAMP, fail, find, ref, roomCode } from "./db.js";
import { mergeStats } from "./helpers.js";
import { isBot } from "../shared/bots.js";

export async function closeMatch(room$, room, rows, extra = {}, points = null) {
  const game = room.meta.game ?? "kart", round = room.meta.round;
  // Poin peringkat hanya dihitung antar orang: mengalahkan pemain komputer tidak menambah poin.
  const people = rows.filter((r) => !isBot(r.uid)), given = points ?? matchPoints(people.map((r) => ({ ...r, rank: 1 + people.filter((o) => o.rank < r.rank).length }))), pts = points ? rows.map((r, i) => points[i]) : rows.map((r) => (isBot(r.uid) ? 0 : given[people.indexOf(r)])), results = rows.map((r, i) => ({ ...r, pts: pts[i], win: people.length > 1 && !isBot(r.uid) && r.rank === 1 && r.score > 0 }));
  // Kunci per ronde: walau beberapa HP menutup bersamaan, hasil hanya dicatat sekali.
  const lock = await room$.child("meta/awarded").transaction((v) => (v === round ? undefined : round));
  if (!lock.committed) return;
  const session = { ...(room.session ?? {}) };
  for (const r of results) if (!isBot(r.uid)) session[r.uid] = mergeStats(session[r.uid], game, r);
  await room$.update({ results, session, ...extra, "meta/status": "finished" });
}

/** Tiap HP mencatat hasilnya sendiri ke profil; `last` mencegah pencatatan ganda setelah muat ulang. */
export async function recordResult(data, uid) {
  const code = roomCode(data), room$ = ref(`rooms/${code}`), [meta, results] = await Promise.all([room$.child("meta").val(), room$.child("results").val()]);
  const mine = Object.values(results ?? {}).find((r) => r.uid === uid), last = `${code}-${meta?.createdAt}-${meta?.round}`;
  if (!mine || meta.status !== "finished" || data.pid === null) return { ok: false };
  const pid = data.pid ?? uid, name = data.name ?? mine.name; // pemain tersimpan memakai pid akunnya, tamu memakai id perangkat
  await ref(`profiles/${pid}`).transaction((cur) => (cur?.last === last ? undefined : { ...mergeStats(cur, meta.game ?? "kart", { ...mine, name }), at: TIMESTAMP, last }));
  return { ok: true };
}

export async function getLeaderboard(data, uid) {
  const game = data.game === "all" || GAME_IDS.includes(data.game) ? data.game : fail("invalid-argument", "Game tidak dikenal.");
  const rows = [];
  (await find("profiles", fb.orderByChild(game === "all" ? "points" : `by/${game}/points`), fb.startAt(1), fb.limitToLast(50))).forEach((s) => {
    const p = s.val(), v = game === "all" ? p : p.by[game];
    rows.push({ pid: s.key, name: p.name, char: p.char, points: v.points, wins: v.wins, games: v.games, best: v.best ?? null, me: s.key === (data.pid ?? uid) });
  });
  // Bintang untuk nama yang benar-benar dimiliki pemain itu (akun tersimpan).
  await Promise.all(rows.map(async (r) => { r.saved = savable(r.name) && (await ref(`names/${nameKey(r.name)}`).val().catch(() => null)) === r.pid; delete r.pid; }));
  return { rows: rows.reverse() };
}
